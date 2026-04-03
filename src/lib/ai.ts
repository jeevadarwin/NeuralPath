import Groq from "groq-sdk";

// ─── API Key Rotation Pool ────────────────────────────────────────
const getKeysFromEnv = (): string[] => {
  const envKeys = import.meta.env.VITE_GROQ_API_KEYS || "";
  return envKeys
    .split(",")
    .map(k => k.trim())
    .filter(k => k.startsWith("gsk_")); // Only take valid Groq keys
};

const API_KEYS = getKeysFromEnv();

if (API_KEYS.length === 0) {
  console.error("NeuralPath: No Groq API keys found in .env.local! AI features will fail.");
}


let currentKeyIndex = 0;
const exhaustedKeys = new Set<number>(); // Track keys that hit rate limits

function getNextKey(): string {
  // If all keys are exhausted, reset and try again
  if (exhaustedKeys.size >= API_KEYS.length) {
    console.warn("All API keys exhausted. Resetting pool...");
    exhaustedKeys.clear();
  }

  // Find the next non-exhausted key
  let attempts = 0;
  while (attempts < API_KEYS.length) {
    currentKeyIndex = (currentKeyIndex + 1) % API_KEYS.length;
    if (!exhaustedKeys.has(currentKeyIndex)) {
      return API_KEYS[currentKeyIndex];
    }
    attempts++;
  }

  // Fallback: reset and use first key
  exhaustedKeys.clear();
  currentKeyIndex = 0;
  return API_KEYS[0];
}

function createGroqClient(apiKey: string): Groq {
  return new Groq({
    // @ts-ignore
    apiKey,
    dangerouslyAllowBrowser: true,
  });
}

function isRateLimitError(error: any): boolean {
  if (!error) return false;
  // Check HTTP status code for 429 (Too Many Requests)
  if (error?.status === 429) return true;
  if (error?.statusCode === 429) return true;
  // Check error message/code strings
  const msg = (error?.message || error?.error?.message || '').toLowerCase();
  const code = (error?.error?.code || error?.code || '').toLowerCase();
  return (
    msg.includes('rate limit') ||
    msg.includes('rate_limit') ||
    msg.includes('quota') ||
    msg.includes('too many requests') ||
    code.includes('rate_limit') ||
    code.includes('quota_exceeded')
  );
}

function shouldRotateKey(error: any): boolean {
  if (!error) return false;
  // Never rotate on JSON parse or logic errors — these won't be fixed by a new key
  if (error instanceof SyntaxError) return false;
  // Rotate on rate limits, auth errors, and server errors
  // 401 = bad key, 403 = forbidden, 429 = rate limited, 5xx = server issue
  const status = error?.status ?? error?.statusCode ?? 0;
  if (status === 401 || status === 403) {
    console.warn('NeuralPath: Auth error — rotating key.');
    return true;
  }
  if (isRateLimitError(error)) {
    console.warn('NeuralPath: Rate limit hit — rotating to next key.');
    return true;
  }
  // Rotate on network/server errors too
  if (status >= 500) return true;
  // For unknown errors, rotate to be safe
  return true;
}

/**
 * Resilient API call with automatic key rotation.
 * Detects rate-limit (429) and auth errors specifically, then rotates keys.
 * If ALL keys are exhausted in one pass, resets the pool and tries once more
 * before ultimately throwing.
 */
async function resilientGroqCall<T>(
  fn: (client: Groq) => Promise<T>
): Promise<T> {
  let lastError: any = null;

  // We do up to 2 full passes: first pass exhausts all keys, second pass
  // resets the pool and gives each key one more chance.
  for (let pass = 0; pass < 2; pass++) {
    if (pass === 1) {
      console.warn('NeuralPath: Starting second pass — resetting exhausted key pool...');
      exhaustedKeys.clear();
    }

    for (let attempt = 0; attempt < API_KEYS.length; attempt++) {
      const keyIndex = (currentKeyIndex + attempt) % API_KEYS.length;

      if (exhaustedKeys.has(keyIndex)) continue;

      const client = createGroqClient(API_KEYS[keyIndex]);

      try {
        console.log(`NeuralPath: [Pass ${pass + 1}] Trying key #${keyIndex + 1}/${API_KEYS.length}...`);
        const result = await fn(client);
        // Success — pin to this working key for future calls
        currentKeyIndex = keyIndex;
        console.log(`NeuralPath: Key #${keyIndex + 1} succeeded.`);
        return result;
      } catch (error: any) {
        lastError = error;
        const isRateLimit = isRateLimitError(error);
        console.error(
          `NeuralPath: Key #${keyIndex + 1} failed (${
            isRateLimit ? '429 rate-limit' : error?.status ?? 'unknown'
          }):`,
          error?.message || error
        );

        if (shouldRotateKey(error)) {
          exhaustedKeys.add(keyIndex);
          continue; // try next key immediately
        }

        // Non-rotatable error (SyntaxError, logic bug) — fail fast
        throw error;
      }
    }
  }

  console.error('NeuralPath: Critical — all API keys exhausted across 2 passes.');
  throw lastError || new Error('All API keys exhausted. Please check your network and API configuration.');
}

// ─── Interfaces ────────────────────────────────────────────────────

export interface GeneratedQuestion {
  id: string;
  text: string;
  options: string[];
  correctAnswer: number;
  topic: string;
  difficulty: "easy" | "medium" | "hard";
  tags: string[];
}

export interface AICoursePlanTopic {
  title: string;
  topic: string;
  type: string;
  provider: string;
  duration_hrs: number;
  start_time: string;
  end_time: string;
  description: string;
  resources: { name: string; url: string; is_free: boolean }[];
}

export interface ScheduleCommandResult {
  response: string;
  action: {
    type: 'ADD_LEAVE' | 'ADJUST_PLAN' | 'NONE';
    dates?: string[];
  };
}

// ─── Quiz Generation ───────────────────────────────────────────────

export async function generateQuizQuestions(topic: string, count: number = 20): Promise<GeneratedQuestion[]> {
  const prompt = `Generate exactly ${count} multiple-choice questions for a quiz about "${topic}". 
  Return ONLY a JSON object with a "questions" key containing an array of objects with this structure:
  {
    "questions": [
      {
        "id": "q1",
        "text": "Question text here?",
        "options": ["Option A", "Option B", "Option C", "Option D"],
        "correctAnswer": 0,
        "topic": "${topic}",
        "difficulty": "easy" or "medium" or "hard",
        "tags": ["relevant", "tags"]
      }
    ]
  }
  
  Rules:
  - Generate EXACTLY ${count} questions, no more, no less.
  - Mix difficulties: roughly 30% easy, 50% medium, 20% hard.
  - correctAnswer is the 0-based index of the correct option.
  - Make questions accurate, educational, and varied across subtopics of "${topic}".
  - Ensure all 4 options are plausible.`;

  return resilientGroqCall(async (client) => {
    const completion = await client.chat.completions.create({
      messages: [{ role: "user", content: prompt }],
      model: "llama-3.1-8b-instant",
      response_format: { type: "json_object" },
      max_tokens: 4000,
    });

    const content = completion.choices[0]?.message?.content;
    if (!content) throw new Error("No content returned from AI");
    
    const parsed = JSON.parse(content);
    return Array.isArray(parsed) ? parsed : (parsed.questions || []);
  });
}

// ─── Topic Mastery Quiz (15 questions, resource-aware) ─────────────

export async function generateTopicQuiz(topicTitle: string, resources: string[]): Promise<GeneratedQuestion[]> {
  const resourceContext = resources.length > 0 
    ? `The study resources for this topic include: ${resources.join(', ')}. Base your questions on what these resources would teach.` 
    : '';

  const prompt = `Generate exactly 15 multiple-choice questions to assess mastery of "${topicTitle}". ${resourceContext}
  Return ONLY a JSON object with a "questions" key containing an array of objects with this structure:
  {
    "questions": [
      {
        "id": "tq1",
        "text": "Question text?",
        "options": ["Option A", "Option B", "Option C", "Option D"],
        "correctAnswer": 0,
        "topic": "${topicTitle}",
        "difficulty": "easy" or "medium" or "hard",
        "tags": ["relevant", "tags"]
      }
    ]
  }
  
  Rules:
  - Generate EXACTLY 15 questions.
  - These questions should test deep understanding, not just surface knowledge.
  - Questions should be related to what these specific study resources would cover.
  - Mix difficulties: 20% easy, 50% medium, 30% hard.
  - correctAnswer is the 0-based index of the correct option.
  - Make questions practical and application-oriented.`;

  return resilientGroqCall(async (client) => {
    const completion = await client.chat.completions.create({
      messages: [{ role: "user", content: prompt }],
      model: "llama-3.1-8b-instant",
      response_format: { type: "json_object" },
      max_tokens: 4000,
    });

    const content = completion.choices[0]?.message?.content;
    if (!content) throw new Error("No content returned from AI");
    
    const parsed = JSON.parse(content);
    return Array.isArray(parsed) ? parsed : (parsed.questions || []);
  });
}

// ─── AI Course Plan Generation ─────────────────────────────────────

export async function generateAICoursePlan(
  goal: string,
  level: string,
  weaknesses: string[],
  strengths: string[],
  totalWeeks: number,
  dailyHours: number,
): Promise<AICoursePlanTopic[]> {
  const prompt = `You are an expert educational curriculum designer. Create a detailed, structured learning plan.

Student Profile:
- Goal: ${goal}
- Current Level: ${level}
- Weak Areas: ${weaknesses.length > 0 ? weaknesses.join(', ') : 'None identified'}
- Strong Areas: ${strengths.length > 0 ? strengths.join(', ') : 'None identified'}
- Available Time: ${totalWeeks} weeks, ${dailyHours} hours/day

Create a comprehensive course plan with individual topics/modules. For EACH topic, recommend real, specific study resources. If a resource is open source or freely available, provide the DIRECT URL to access it.

Return ONLY a JSON object with this structure:
{
  "topics": [
    {
      "title": "Topic Title - Specific Module Name",
      "topic": "Parent Subject Area",
      "type": "video" | "article" | "practice" | "project" | "book",
      "provider": "Platform/Author name",
      "duration_hrs": 3,
      "start_time": "09:00",
      "end_time": "12:00",
      "description": "Brief description of what this covers and why it matters",
      "resources": [
        {
          "name": "Resource Title",
          "url": "https://actual-direct-link-to-resource.com",
          "is_free": true
        }
      ]
    }
  ]
}

Rules:
- Create between 8 and 16 topics, ordered from foundational to advanced.
- Prioritize WEAK areas — dedicate more topics/hours to them.
- Assign an optimal, logical 24-hour format "start_time" and "end_time" (e.g., "09:00" to "12:00" OR "18:00" to "20:00") for each topic. The time difference should roughly match duration_hrs.
- Use REAL resources with REAL URLs. Examples of good free resources:
  - YouTube channels (freecodecamp, 3blue1brown, MIT OpenCourseWare, etc.)
  - Open textbooks (openstax.org, etc.)
  - Documentation sites (developer.mozilla.org, docs.python.org, etc.)
  - Practice platforms (leetcode.com, hackerrank.com, kaggle.com, etc.)
  - Free courses (ocw.mit.edu, cs50.harvard.edu, freecodecamp.org, etc.)
- Each topic should have 2-4 resources, mix of video/text/practice.
- Total hours should roughly equal ${totalWeeks * 7 * dailyHours} hours.
- Duration per topic should be realistic (3-30 hours depending on complexity).
- Order topics respecting prerequisites (fundamentals first).`;

  return resilientGroqCall(async (client) => {
    const completion = await client.chat.completions.create({
      messages: [{ role: "user", content: prompt }],
      model: "llama-3.1-8b-instant",
      response_format: { type: "json_object" },
      max_tokens: 4000,
    });

    const content = completion.choices[0]?.message?.content;
    if (!content) throw new Error("No content returned from AI");
    
    const parsed = JSON.parse(content);
    return Array.isArray(parsed) ? parsed : (parsed.topics || []);
  });
}

// ─── Schedule Command Processing ───────────────────────────────────

export async function processScheduleCommand(query: string, currentDateStr: string): Promise<ScheduleCommandResult> {
  const prompt = `You are an AI scheduling assistant for a student platform. 
The user is asking about their schedule or requesting changes. The current date context is ${currentDateStr}.

Analyze their query: "${query}"

Determine if they want to take a DATE OFF (a leave). If so, extract the date they mean in YYYY-MM-DD format.
If they just want to chat or ask about timing, respond helpfully.

Return ONLY a JSON object with this exact structure:
{
  "response": "Your conversational, helpful response to the user.",
  "action": {
    "type": "ADD_LEAVE" | "NONE",
    "dates": ["YYYY-MM-DD", "YYYY-MM-DD"] // Required if type is ADD_LEAVE. MUST be an array of all dates requested.
  }
}

Rules:
- Be encouraging and concise.
- If it's a leave, say you will mark the calendar and adjust the sessions automatically.`;

  return resilientGroqCall(async (client) => {
    const completion = await client.chat.completions.create({
      messages: [{ role: "user", content: prompt }],
      model: "llama-3.1-8b-instant",
      response_format: { type: "json_object" },
      max_tokens: 500,
    });

    const content = completion.choices[0]?.message?.content;
    if (!content) throw new Error("No content returned from AI");
    
    return JSON.parse(content) as ScheduleCommandResult;
  });
}

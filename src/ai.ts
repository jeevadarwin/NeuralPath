import { GoogleGenAI } from "@google/genai";
import Groq from "groq-sdk";
import { AIContent, AIQuiz, LearningPath, AssessmentResult, Course } from "./types";

// Note: @google/genai v1.x uses a new initialization and call pattern
const genAI = new GoogleGenAI({
  apiKey: import.meta.env.VITE_GEMINI_API_KEY,
  apiVersion: 'v1' // Explicitly use v1 to avoid v1beta 404s if they occur
});

const groq = new Groq({
  apiKey: import.meta.env.VITE_GROQ_API_KEY,
  dangerouslyAllowBrowser: true 
});

// --- Gemini: Strategic Architect ---

export async function generateAILearningPath(
  goal: string,
  timelineWeeks: number,
  dailyHours: number,
  assessment: AssessmentResult,
  dataset: Course[]
): Promise<LearningPath> {
  const prompt = `
    You are a Strategic Learning Architect. Your task is to generate a personalized learning path.
    
    GOAL: ${goal}
    TIMELINE: ${timelineWeeks} weeks
    DAILY COMMITMENT: ${dailyHours} hours
    
    USER ASSESSMENT:
    - Level: ${assessment.level}
    - Strengths: ${assessment.strengths.join(", ")}
    - Weaknesses: ${assessment.weaknesses.join(", ")}
    
    COURSE DATASET:
    ${JSON.stringify(dataset.map(c => ({ id: c.id, title: c.title, topic: c.topic, duration: c.duration_hrs, prerequisites: c.prerequisite_ids })))}
    
    INSTRUCTIONS:
    1. Select the most relevant courses from the dataset.
    2. Respect prerequisites.
    3. Organize them into weeks.
    4. Provide an explanation for each recommendation.
    5. Return ONLY a JSON object matching the LearningPath interface.
    
    JSON STRUCTURE matches LearningPath interface.
    Return format must be valid JSON.
  `;

  // @google/genai v1.x pattern: genAI.models.generateContent
  const result = await genAI.models.generateContent({
    model: "gemini-1.5-flash",
    contents: [{ role: "user", parts: [{ text: prompt }] }]
  });

  const text = result.candidates?.[0]?.content?.parts?.[0]?.text || "";
  const jsonMatch = text.match(/\{[\s\S]*\}/);
  return JSON.parse(jsonMatch ? jsonMatch[0] : text);
}

// --- Groq: Instant Tutor ---

export async function generateLessonContent(topic: string, courseTitle: string): Promise<AIContent> {
  const completion = await groq.chat.completions.create({
    messages: [
      {
        role: "system",
        content: "You are an expert tutor. Provide a concise, engaging 'Quick Start' lesson for the given topic. Return JSON."
      },
      {
        role: "user",
        content: `Topic: ${topic}, Course: ${courseTitle}. 
        Return format: { "topic": "", "summary": "", "key_concepts": [], "lesson_body": "", "external_resource_tip": "" }`
      }
    ],
    model: "llama-3.3-70b-versatile",
    response_format: { type: "json_object" }
  });

  return JSON.parse(completion.choices[0].message.content || "{}");
}

export async function generateTopicQuiz(topic: string): Promise<AIQuiz> {
  const completion = await groq.chat.completions.create({
    messages: [
      {
        role: "system",
        content: "Generate a 3-question quiz for the topic. Return JSON."
      },
      {
        role: "user",
        content: `Topic: ${topic}. 
        Return format: { "topic": "", "questions": [{ "question": "", "options": ["", "", "", ""], "correctIndex": 0, "explanation": "" }] }`
      }
    ],
    model: "llama-3.3-70b-versatile",
    response_format: { type: "json_object" }
  });

  return JSON.parse(completion.choices[0].message.content || "{}");
}

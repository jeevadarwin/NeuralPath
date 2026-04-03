import { COURSE_DATASET, GOAL_TOPIC_MAP } from './data';
import { AssessmentResult, LearningPath, PathTopic, PathWeek, Course } from './types';
import { generateAICoursePlan, AICoursePlanTopic } from './lib/ai';

// ─── Static Resource Fallback ──────────────────────────────────────
const TOPIC_RESOURCES: Record<string, string[]> = {
  "DSA": [
    "GeeksforGeeks: Data Structures - https://www.geeksforgeeks.org/data-structures",
    "NeetCode 150 Problems - https://neetcode.io",
    "MIT OCW: Introduction to Algorithms - https://ocw.mit.edu/courses/6-006-introduction-to-algorithms-spring-2020/",
    "Striver's A2Z DSA Sheet - https://takeuforward.org/strivers-a2z-dsa-course/strivers-a2z-dsa-course-sheet-2",
  ],
  "Mathematics": [
    "Khan Academy: Linear Algebra - https://www.khanacademy.org/math/linear-algebra",
    "3Blue1Brown: Essence of Linear Algebra - https://www.youtube.com/playlist?list=PLZHQObOWTQDPD3MizzM2xVFitgF8hE_ab",
    "MIT OCW: Mathematics for CS - https://ocw.mit.edu/courses/6-042j-mathematics-for-computer-science-fall-2010/",
  ],
  "Operating Systems": [
    "Neso Academy: OS Playlist - https://www.youtube.com/playlist?list=PLBlnK6fEyqRiVhbXDGLXDk_OQAdc0cPiT",
    "Operating Systems: Three Easy Pieces - https://pages.cs.wisc.edu/~remzi/OSTEP/",
    "Gate Smashers: OS - https://www.youtube.com/playlist?list=PLxCzCOWd7aiGz9donHRrE9I3Mwn6XdP8p",
  ],
  "Computer Networks": [
    "Computer Networking: A Top-Down Approach (Kurose & Ross) - https://gaia.cs.umass.edu/kurose_ross/online_lectures.htm",
    "Ben Eater: Networking Tutorial - https://www.youtube.com/playlist?list=PLowKtXNTBypH19whXTVoG3oKSuOcw_XeW",
    "Neso Academy: CN Playlist - https://www.youtube.com/playlist?list=PLBlnK6fEyqRgMCUAG0XRw78UA8qnv6jEx",
  ],
  "DBMS": [
    "Stanford Database Course - https://www.youtube.com/playlist?list=PLinTFx5fEj0OYriQG8oeq45ZxpU2FOzIt",
    "GeeksforGeeks: DBMS - https://www.geeksforgeeks.org/dbms/",
    "MySQL Official Documentation - https://dev.mysql.com/doc/",
  ],
  "Python": [
    "Python Official Tutorial - https://docs.python.org/3/tutorial/",
    "Automate the Boring Stuff - https://automatetheboringstuff.com/",
    "Real Python Tutorials - https://realpython.com/",
  ],
  "Machine Learning": [
    "Andrew Ng: ML Specialization - https://www.coursera.org/specializations/machine-learning-introduction",
    "Fast.ai: Practical Deep Learning - https://course.fast.ai/",
    "StatQuest with Josh Starmer - https://www.youtube.com/c/joshstarmer",
  ],
  "Web Development": [
    "MDN Web Docs - https://developer.mozilla.org/en-US/docs/Learn",
    "freeCodeCamp - https://www.freecodecamp.org/",
    "The Odin Project - https://www.theodinproject.com/",
  ],
  "Data Science": [
    "Kaggle Learn - https://www.kaggle.com/learn",
    "Harvard CS50: AI - https://cs50.harvard.edu/ai/",
    "Python for Data Analysis (Wes McKinney) - https://wesmckinney.com/book/",
  ],
};

function getResourcesForTopic(topic: string): string[] {
  return TOPIC_RESOURCES[topic] || [
    `Search: "${topic} tutorial" on YouTube`,
    `Documentation for ${topic}`,
    `Practice problems for ${topic} on LeetCode/HackerRank`,
  ];
}

// ─── AI-Powered Learning Path ──────────────────────────────────────

export async function generateAILearningPath(
  goals: string[],
  startDate: Date,
  endDate: Date,
  dailyHours: number,
  assessment: AssessmentResult,
  leaves: Date[] = []
): Promise<LearningPath> {
  // Calculate available timeline
  let currentIterationDate = new Date(startDate);
  let availableDays = 0;
  while (currentIterationDate <= endDate) {
    const isLeave = leaves.some(l => l.toDateString() === currentIterationDate.toDateString());
    if (!isLeave) availableDays++;
    currentIterationDate.setDate(currentIterationDate.getDate() + 1);
  }
  availableDays = availableDays || 1;
  const timelineWeeks = Math.ceil(availableDays / 7);
  const totalHoursAvail = availableDays * dailyHours;

  // Generate AI course plan for each goal
  const allAITopics: { aiTopic: AICoursePlanTopic; goal: string }[] = [];

  for (const goal of goals) {
    try {
      const aiTopics = await generateAICoursePlan(
        goal,
        assessment.level,
        assessment.weaknesses,
        assessment.strengths,
        timelineWeeks,
        dailyHours / goals.length, // Split time per goal
      );
      aiTopics.forEach(t => allAITopics.push({ aiTopic: t, goal }));
    } catch (error) {
      console.error(`AI plan generation failed for ${goal}, using static fallback`, error);
      // Fallback to static engine for this goal
      return generateLearningPath(goals, startDate, endDate, dailyHours, assessment, leaves);
    }
  }

  // Interleave: alternate between goals
  const topicsByGoal: Record<string, { aiTopic: AICoursePlanTopic; goal: string }[]> = {};
  goals.forEach(g => topicsByGoal[g] = []);
  allAITopics.forEach(t => topicsByGoal[t.goal].push(t));

  const interleaved: { aiTopic: AICoursePlanTopic; goal: string }[] = [];
  const maxLen = Math.max(...Object.values(topicsByGoal).map(l => l.length));
  for (let i = 0; i < maxLen; i++) {
    goals.forEach(g => {
      if (topicsByGoal[g][i]) interleaved.push(topicsByGoal[g][i]);
    });
  }

  // Build weeks
  const weeks: PathWeek[] = [];
  const hoursPerWeek = dailyHours * 7;
  let currentWeekNum = 1;
  let currentWeekHours = 0;
  let currentWeekTopics: PathTopic[] = [];
  let currentScheduleDate = new Date(startDate);
  const allowedHoursPerDayGoal = goals.length > 1 ? dailyHours / goals.length : dailyHours;

  for (const item of interleaved) {
    const ai = item.aiTopic;

    if (currentWeekHours + ai.duration_hrs > hoursPerWeek && currentWeekTopics.length > 0) {
      weeks.push({
        week_number: currentWeekNum,
        theme: currentWeekNum === 1 ? "Foundation" : "Balanced Focus",
        hours_planned: currentWeekHours,
        topics: currentWeekTopics,
      });
      currentWeekNum++;
      currentWeekHours = 0;
      currentWeekTopics = [];
    }

    // Skip leave dates
    while (leaves.some(l => l.toDateString() === currentScheduleDate.toDateString())) {
      currentScheduleDate.setDate(currentScheduleDate.getDate() + 1);
    }

    // Format resources as strings with links
    const resourceStrings = ai.resources.map(r =>
      r.is_free ? `${r.name} - ${r.url}` : `${r.name} (Paid)`
    );

    currentWeekTopics.push({
      day_range: `Day ${Math.ceil(currentWeekHours / dailyHours) + 1}`,
      date: currentScheduleDate.toISOString(),
      course_id: `ai-${currentWeekNum}-${currentWeekTopics.length}`,
      goal_id: item.goal,
      title: ai.title,
      topic: ai.topic,
      duration_hrs: ai.duration_hrs,
      start_time: ai.start_time,
      end_time: ai.end_time,
      type: ai.type,
      provider: ai.provider,
      url: ai.resources[0]?.url || '',
      resources: resourceStrings,
      explanation: {
        skill_gap: assessment.weaknesses.includes(ai.topic) ? "AI identified this as a weak area." : "Core curriculum topic.",
        goal_relevance: `AI-curated for goal: ${item.goal}`,
        prerequisite_fit: "AI-sequenced for optimal learning order.",
        timeline_fit: `${ai.duration_hrs}h allocated.`,
        ai_message: ai.description,
      },
      status: 'not_started',
      quiz_score: null,
      mastery_quiz_score: null,
      mastery_weaknesses: [],
    });

    currentWeekHours += ai.duration_hrs;
    const daysTaken = Math.ceil(ai.duration_hrs / allowedHoursPerDayGoal);
    currentScheduleDate.setDate(currentScheduleDate.getDate() + daysTaken);
  }

  if (currentWeekTopics.length > 0) {
    weeks.push({
      week_number: currentWeekNum,
      theme: "Final Polish",
      hours_planned: currentWeekHours,
      topics: currentWeekTopics,
    });
  }

  return {
    user_id: "user-1",
    goals,
    total_weeks: weeks.length,
    daily_hours: dailyHours,
    total_hours_avail: totalHoursAvail,
    start_date: startDate.toISOString(),
    end_date: endDate.toISOString(),
    leaves: leaves.map(d => d.toISOString()),
    generated_at: new Date().toISOString(),
    weeks,
    adaptation_log: [{ type: "AI_GENERATED", timestamp: new Date().toISOString() }],
  };
}

// ─── Static Fallback Engine ────────────────────────────────────────

export function generateLearningPath(
  goals: string[],
  startDate: Date,
  endDate: Date,
  dailyHours: number,
  assessment: AssessmentResult,
  leaves: Date[] = []
): LearningPath {
  let currentIterationDate = new Date(startDate);
  let availableDays = 0;
  while (currentIterationDate <= endDate) {
    const isLeave = leaves.some(l => l.toDateString() === currentIterationDate.toDateString());
    if (!isLeave) availableDays++;
    currentIterationDate.setDate(currentIterationDate.getDate() + 1);
  }
  availableDays = availableDays || 1;
  const timelineWeeks = Math.ceil(availableDays / 7);
  const totalHoursAvail = availableDays * dailyHours;

  const allSelectedCourses: Record<string, Course[]> = {};
  let totalHoursRequired = 0;

  goals.forEach(goal => {
    const goalConfig = GOAL_TOPIC_MAP[goal] || GOAL_TOPIC_MAP["GATE"];
    let filteredCourses = COURSE_DATASET.filter(c =>
      c.goal_relevance.includes(goal) || goalConfig.priority_topics.includes(c.topic)
    );
    filteredCourses = filteredCourses.filter(c => {
      if (assessment.level === "beginner") return c.level === "beginner";
      if (assessment.level === "intermediate") return c.level === "beginner" || c.level === "intermediate";
      if (assessment.level === "advanced") return c.level === "intermediate" || c.level === "advanced";
      return c.level === "advanced";
    });
    const scoredCourses = filteredCourses.map(c => {
      let weight = c.score_weight;
      if (assessment.weaknesses.includes(c.topic)) weight += 0.2;
      return { ...c, weight };
    });
    scoredCourses.sort((a, b) => b.weight - a.weight);

    const selected: Course[] = [];
    const addedIds = new Set<string>();
    const addCourse = (course: Course) => {
      if (addedIds.has(course.id)) return;
      for (const preId of course.prerequisite_ids) {
        const preCourse = COURSE_DATASET.find(c => c.id === preId);
        if (preCourse) addCourse(preCourse);
      }
      selected.push(course);
      addedIds.add(course.id);
      totalHoursRequired += course.duration_hrs;
    };
    for (const c of scoredCourses) addCourse(c);
    allSelectedCourses[goal] = selected;
  });

  if (totalHoursRequired > totalHoursAvail * 1.2) {
    throw new Error(`Insufficient time. Need ~${totalHoursRequired}h but only have ${totalHoursAvail}h.`);
  }

  const weeks: PathWeek[] = [];
  const hoursPerWeek = dailyHours * 7;
  let interleavedCourses: { course: Course; goal: string }[] = [];
  const maxLength = Math.max(...Object.values(allSelectedCourses).map(list => list.length));
  for (let i = 0; i < maxLength; i++) {
    goals.forEach(goal => {
      if (allSelectedCourses[goal][i]) {
        interleavedCourses.push({ course: allSelectedCourses[goal][i], goal });
      }
    });
  }

  let currentWeekNum = 1;
  let currentWeekHours = 0;
  let currentWeekTopics: PathTopic[] = [];
  let currentScheduleDate = new Date(startDate);
  const allowedHoursPerDayGoal = goals.length > 1 ? dailyHours / goals.length : dailyHours;

  for (const item of interleavedCourses) {
    const c = item.course;
    const goal = item.goal;

    if (currentWeekHours + c.duration_hrs > hoursPerWeek && currentWeekTopics.length > 0) {
      weeks.push({
        week_number: currentWeekNum,
        theme: "Balanced Focus",
        hours_planned: currentWeekHours,
        topics: currentWeekTopics,
      });
      currentWeekNum++;
      currentWeekHours = 0;
      currentWeekTopics = [];
    }

    while (leaves.some(l => l.toDateString() === currentScheduleDate.toDateString())) {
      currentScheduleDate.setDate(currentScheduleDate.getDate() + 1);
    }

    const fallbackStartHour = 9 + (currentWeekHours % 8); // Start around 9am, wrap.
    const startObj = new Date(currentScheduleDate); startObj.setHours(fallbackStartHour, 0, 0);
    const endObj = new Date(startObj); endObj.setHours(fallbackStartHour + Math.min(c.duration_hrs, 4));

    currentWeekTopics.push({
      day_range: `Day ${Math.ceil(currentWeekHours / dailyHours) + 1}`,
      date: currentScheduleDate.toISOString(),
      course_id: c.id,
      goal_id: goal,
      title: c.title,
      topic: c.topic,
      duration_hrs: c.duration_hrs,
      start_time: `${startObj.getHours().toString().padStart(2, '0')}:${startObj.getMinutes().toString().padStart(2, '0')}`,
      end_time: `${endObj.getHours().toString().padStart(2, '0')}:${endObj.getMinutes().toString().padStart(2, '0')}`,
      type: c.type,
      provider: c.provider,
      url: c.url,
      resources: getResourcesForTopic(c.topic),
      explanation: {
        skill_gap: assessment.weaknesses.includes(c.topic) ? "Addresses identified gap." : "Core topic.",
        goal_relevance: `Fits goal: ${goal}`,
        prerequisite_fit: "Standard path.",
        timeline_fit: "Optimized.",
        ai_message: "Keep at it!",
      },
      status: 'not_started',
      quiz_score: null,
      mastery_quiz_score: null,
      mastery_weaknesses: [],
    });

    currentWeekHours += c.duration_hrs;
    const daysTaken = Math.ceil(c.duration_hrs / allowedHoursPerDayGoal);
    currentScheduleDate.setDate(currentScheduleDate.getDate() + daysTaken);
  }

  if (currentWeekTopics.length > 0) {
    weeks.push({
      week_number: currentWeekNum,
      theme: "Final Polish",
      hours_planned: currentWeekHours,
      topics: currentWeekTopics,
    });
  }

  return {
    user_id: "user-1",
    goals,
    total_weeks: weeks.length,
    daily_hours: dailyHours,
    total_hours_avail: totalHoursAvail,
    start_date: startDate.toISOString(),
    end_date: endDate.toISOString(),
    leaves: leaves.map(d => d.toISOString()),
    generated_at: new Date().toISOString(),
    weeks,
    adaptation_log: [],
  };
}

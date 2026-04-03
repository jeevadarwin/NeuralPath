import { COURSE_DATASET, GOAL_TOPIC_MAP } from './data';
import { AssessmentResult, LearningPath, PathTopic, PathWeek, Course } from './types';
import { generateAILearningPath as aiGenerator } from './ai';

export async function generateLearningPathAI(
  goal: string,
  timelineWeeks: number,
  dailyHours: number,
  assessment: AssessmentResult
): Promise<LearningPath> {
  try {
    return await aiGenerator(goal, timelineWeeks, dailyHours, assessment, COURSE_DATASET);
  } catch (error) {
    console.error("AI Path Generation Failed, falling back to deterministic:", error);
    return generateLearningPath(goal, timelineWeeks, dailyHours, assessment);
  }
}

export async function replanPath(
  currentPath: LearningPath,
  failedTopic: PathTopic,
  assessment: AssessmentResult
): Promise<LearningPath> {
  // Simple logic for now: move failed topic to next week and re-run AI or deterministic logic
  // Real implementation would call Gemini for strategic re-paving
  console.log("Replanning path due to failure in:", failedTopic.title);
  
  // For the hackathon demo, we'll simulate a 'recovery' inject
  const updatedWeeks = [...currentPath.weeks];
  const currentWeekIdx = updatedWeeks.findIndex(w => w.topics.some(t => t.course_id === failedTopic.course_id));
  
  if (currentWeekIdx !== -1) {
    const recoveryTopic: PathTopic = {
       ...failedTopic,
       title: `RECOVERY: ${failedTopic.title} Foundations`,
       day_range: "Immediate",
       explanation: {
         ...failedTopic.explanation,
         ai_message: "We've added some foundational material to help you master this concept."
       }
    };
    
    updatedWeeks[currentWeekIdx].topics.unshift(recoveryTopic);
  }

  return {
    ...currentPath,
    generated_at: new Date().toISOString(),
    weeks: updatedWeeks,
    adaptation_log: [...currentPath.adaptation_log, { type: 'failure_recovery', topic: failedTopic.title, timestamp: new Date().toISOString() }]
  };
}

export function generateLearningPath(
  goal: string,
  timelineWeeks: number,
  dailyHours: number,
  assessment: AssessmentResult
): LearningPath {
  const goalConfig = GOAL_TOPIC_MAP[goal] || GOAL_TOPIC_MAP["GATE"];
  const totalHoursAvail = timelineWeeks * 7 * dailyHours;
  
  // 1. Filter by goal relevance
  let filteredCourses = COURSE_DATASET.filter(c => 
    c.goal_relevance.includes(goal) || goalConfig.priority_topics.includes(c.topic)
  );

  // 2. Filter by level fit
  filteredCourses = filteredCourses.filter(c => {
    if (assessment.level === "beginner") return c.level === "beginner";
    if (assessment.level === "intermediate") return c.level === "beginner" || c.level === "intermediate";
    if (assessment.level === "advanced") return c.level === "intermediate" || c.level === "advanced";
    return c.level === "advanced";
  });

  // 3. Boost weaknesses
  const scoredCourses = filteredCourses.map(c => {
    let weight = c.score_weight;
    if (assessment.weaknesses.includes(c.topic)) {
      weight += 0.2;
    }
    return { ...c, weight };
  });

  // Sort by weight descending
  scoredCourses.sort((a, b) => b.weight - a.weight);

  // 4. Respect prerequisites (simple topological sort / dependency resolution)
  const selectedCourses: Course[] = [];
  const addedIds = new Set<string>();

  const addCourse = (course: Course) => {
    if (addedIds.has(course.id)) return;
    
    // Add prerequisites first
    for (const preId of course.prerequisite_ids) {
      if (!addedIds.has(preId)) {
        const preCourse = COURSE_DATASET.find(c => c.id === preId);
        if (preCourse) addCourse(preCourse);
      }
    }
    
    selectedCourses.push(course);
    addedIds.add(course.id);
  };

  for (const c of scoredCourses) {
    addCourse(c);
  }

  // 5. Fit to timeline
  let currentHours = 0;
  const finalCourses: Course[] = [];
  for (const c of selectedCourses) {
    if (currentHours + c.duration_hrs <= totalHoursAvail * 0.8) { // 20% buffer
      finalCourses.push(c);
      currentHours += c.duration_hrs;
    }
  }

  // 6. Generate Explanation and structure into weeks
  const weeks: PathWeek[] = [];
  let currentWeekNum = 1;
  let currentWeekHours = 0;
  let currentWeekTopics: PathTopic[] = [];
  const hoursPerWeek = dailyHours * 7;

  for (const c of finalCourses) {
    if (currentWeekHours + c.duration_hrs > hoursPerWeek && currentWeekTopics.length > 0) {
      weeks.push({
        week_number: currentWeekNum,
        theme: currentWeekTopics[0].topic + " Focus",
        hours_planned: currentWeekHours,
        topics: currentWeekTopics
      });
      currentWeekNum++;
      currentWeekHours = 0;
      currentWeekTopics = [];
    }

    const explanation = {
      skill_gap: assessment.weaknesses.includes(c.topic) 
        ? `Your ${c.topic} score was low. This directly addresses that gap.` 
        : `Builds on your existing knowledge in ${c.topic}.`,
      goal_relevance: `Highly relevant for ${goal}.`,
      prerequisite_fit: c.prerequisite_ids.length > 0 
        ? `Follows naturally from your previous topics.` 
        : `Great starting point.`,
      timeline_fit: `Fits perfectly into your ${dailyHours}h/day schedule.`,
      ai_message: `You've got this! Tackling ${c.title} will unlock new capabilities.`
    };

    currentWeekTopics.push({
      day_range: `Day ${Math.floor(currentWeekHours / dailyHours) + 1}-${Math.floor((currentWeekHours + c.duration_hrs) / dailyHours) + 1}`,
      course_id: c.id,
      title: c.title,
      topic: c.topic,
      duration_hrs: c.duration_hrs,
      type: c.type,
      provider: c.provider,
      url: c.url,
      explanation,
      status: 'not_started',
      quiz_score: null
    });
    currentWeekHours += c.duration_hrs;
  }

  if (currentWeekTopics.length > 0) {
    weeks.push({
      week_number: currentWeekNum,
      theme: currentWeekTopics[0].topic + " Focus",
      hours_planned: currentWeekHours,
      topics: currentWeekTopics
    });
  }

  return {
    user_id: "user-1",
    goal,
    total_weeks: timelineWeeks,
    daily_hours: dailyHours,
    total_hours_avail: totalHoursAvail,
    generated_at: new Date().toISOString(),
    weeks,
    adaptation_log: []
  };
}

export interface Course {
  id: string;
  title: string;
  topic: string;
  subtopic: string;
  type: string;
  level: string;
  duration_hrs: number;
  url: string;
  provider: string;
  tags: string[];
  prerequisite_ids: string[];
  goal_relevance: string[];
  score_weight: number;
  description: string;
}

export interface Explanation {
  skill_gap: string;
  goal_relevance: string;
  prerequisite_fit: string;
  timeline_fit: string;
  ai_message: string;
}

export interface PathTopic {
  day_range: string;
  course_id: string;
  title: string;
  topic: string;
  duration_hrs: number;
  type: string;
  provider: string;
  url: string;
  explanation: Explanation;
  status: 'not_started' | 'in_progress' | 'completed';
  quiz_score: number | null;
}

export interface PathWeek {
  week_number: number;
  theme: string;
  hours_planned: number;
  topics: PathTopic[];
}

export interface LearningPath {
  user_id: string;
  goal: string;
  total_weeks: number;
  daily_hours: number;
  total_hours_avail: number;
  generated_at: string;
  weeks: PathWeek[];
  adaptation_log: any[];
}

export interface AssessmentResult {
  totalScore: number;
  level: string;
  topicScores: Record<string, number>;
  strengths: string[];
  weaknesses: string[];
  readyTopics: string[];
  needsFoundation: string[];
  recommendedLevel: string;
  completedAt: string;
}

export interface ProgressData {
  user_id: string;
  overall_completion: number;
  streak_days: number;
  total_hours_spent: number;
  total_topics_done: number;
  total_topics: number;
  current_week: number;
  current_topic_index: number;
  quiz_accuracy: number;
  projected_finish_date: string;
  ahead_behind_days: number;
  badges_earned: any[];
  topic_history: any[];
  percentile_rank: number;
}

export interface AIContent {
  topic: string;
  summary: string;
  key_concepts: string[];
  lesson_body: string;
  external_resource_tip: string;
}

export interface AIQuiz {
  topic: string;
  questions: {
    question: string;
    options: string[];
    correctIndex: number;
    explanation: string;
  }[];
}

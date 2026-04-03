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
  date?: string; // Specific date for this topic
  start_time?: string;
  end_time?: string;
  course_id: string;
  goal_id?: string; // To differentiate between multiple goals
  title: string;
  topic: string;
  duration_hrs: number;
  type: string;
  provider: string;
  url: string;
  resources: string[]; // Recommended study resources
  explanation: Explanation;
  status: 'not_started' | 'in_progress' | 'completed';
  quiz_score: number | null;
  mastery_quiz_score: number | null; // Score from mastery quiz on completion
  mastery_weaknesses: string[]; // Weak areas from mastery quiz
}

export interface PathWeek {
  week_number: number;
  theme: string;
  hours_planned: number;
  topics: PathTopic[];
}

export interface LearningPath {
  user_id: string;
  goals: string[]; // Support multiple goals
  total_weeks: number;
  daily_hours: number;
  total_hours_avail: number;
  start_date?: string;
  end_date?: string;
  leaves?: string[]; // Array of dates marked as leave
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
  daily_history: { date: string; hours: number }[];
}

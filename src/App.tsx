import React, { useState, useEffect, useRef, useCallback } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { Brain, Target, Activity, BookOpen, ChevronRight, Play, CheckCircle2, Clock, Award, Flame, X, ArrowRight, Star, AlertCircle, BarChart2, Shield, ShieldAlert, RotateCcw, ExternalLink, Timer } from 'lucide-react';
import { COURSE_DATASET, GOAL_TOPIC_MAP, QUESTION_BANK } from './data';
import { AssessmentResult, LearningPath, ProgressData, PathTopic, Explanation } from './types';
import { generateLearningPath, generateAILearningPath } from './engine';
import { BackgroundPaths } from './components/ui/background-paths';
import { BackgroundGradientAnimation } from './components/ui/background-gradient-animation';
import { generateQuizQuestions, generateTopicQuiz } from './lib/ai';
import { Calendar } from './components/ui/calendar';
import { auth } from './lib/firebase';
import { signOut } from 'firebase/auth';
import { format, addDays, differenceInWeeks, differenceInDays, isSameDay } from 'date-fns';
import { Plus, ArrowLeft, Calendar as CalendarIcon, Sparkles, Settings } from 'lucide-react';
import { useQuizSecurity } from './hooks/useQuizSecurity';
import { AnimatedAIChat } from './components/ui/animated-ai-chat';
import { processScheduleCommand } from './lib/ai';
import { AnimatedCharactersLoginPage } from './components/ui/animated-characters-login-page';
import { onAuthStateChanged } from 'firebase/auth';
import { DateRange } from 'react-day-picker';
import { AreaChart, Area, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer } from 'recharts';

type Screen = 'login' | 'landing' | 'goal' | 'quiz' | 'analysis' | 'path' | 'progress' | 'focus' | 'fullscreen-gate' | 'topic-quiz' | 'topic-result';

const FAST_TRANSITION = { duration: 0.2, ease: "easeOut" };

// ─── Fullscreen Gate ───────────────────────────────────────────────
function FullscreenGate({ onEnter }: { onEnter: () => void }) {
  const handleEnter = async () => {
    try {
      await document.documentElement.requestFullscreen();
      onEnter();
    } catch (err) {
      alert('Please allow fullscreen access to proceed with the assessment.');
    }
  };

  return (
    <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={FAST_TRANSITION} className="min-h-screen flex flex-col items-center justify-center p-6">
      <div className="max-w-lg w-full glass-card p-10 rounded-3xl text-center">
        <div className="w-20 h-20 rounded-full bg-accent-1/20 text-accent-1 flex items-center justify-center mx-auto mb-8">
          <Shield className="w-10 h-10" />
        </div>
        <h2 className="text-3xl font-bold mb-4">Secure Assessment Mode</h2>
        <p className="text-gray-400 mb-3 leading-relaxed">
          To ensure fairness and integrity, the quiz runs in <strong className="text-white">fullscreen mode</strong>.
        </p>
        <div className="bg-white/5 border border-white/10 rounded-xl p-4 mb-8 text-left space-y-2 text-sm text-gray-300">
          <div className="flex items-start gap-2"><ShieldAlert className="w-4 h-4 text-warning mt-0.5 shrink-0" /> Exiting fullscreen will require you to retake the quiz.</div>
          <div className="flex items-start gap-2"><ShieldAlert className="w-4 h-4 text-warning mt-0.5 shrink-0" /> Switching tabs or resizing the window will trigger a retake.</div>
          <div className="flex items-start gap-2"><Timer className="w-4 h-4 text-accent-1 mt-0.5 shrink-0" /> Your response time per question is tracked.</div>
        </div>
        <button
          onClick={handleEnter}
          className="w-full bg-white text-black px-6 py-4 rounded-xl font-bold text-lg flex items-center justify-center gap-2 hover:bg-gray-200 transition-colors"
        >
          <Shield className="w-5 h-5" /> Enter Fullscreen & Start Quiz
        </button>
      </div>
    </motion.div>
  );
}

// ─── Security Breach Modal ─────────────────────────────────────────
function SecurityBreachModal({ onRetake }: { onRetake: () => void }) {
  return (
    <motion.div
      initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={FAST_TRANSITION}
      className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-black/80 backdrop-blur-md"
    >
      <motion.div
        initial={{ scale: 0.9, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} transition={FAST_TRANSITION}
        className="bg-[#12121a] border-2 border-danger/50 p-10 rounded-3xl max-w-md w-full text-center shadow-2xl"
      >
        <div className="w-16 h-16 rounded-full bg-danger/20 text-danger flex items-center justify-center mx-auto mb-6">
          <ShieldAlert className="w-8 h-8" />
        </div>
        <h2 className="text-2xl font-bold mb-3 text-danger">Security Breach Detected</h2>
        <p className="text-gray-400 mb-6">
          You exited fullscreen, switched tabs, or resized the window during the assessment. For fairness, you must retake the quiz.
        </p>
        <button
          onClick={onRetake}
          className="w-full bg-danger text-white px-6 py-4 rounded-xl font-bold text-lg flex items-center justify-center gap-2 hover:bg-red-500 transition-colors"
        >
          <RotateCcw className="w-5 h-5" /> Retake Quiz
        </button>
      </motion.div>
    </motion.div>
  );
}

// ─── Quiz Screen with Timing ───────────────────────────────────────
function QuizScreen({ questions = QUESTION_BANK, setAssessment, setCurrentScreen, onSecurityBreach, securityBreached }: {
  questions?: any[],
  setAssessment: (a: AssessmentResult & { avgTimePerQuestion: number }) => void,
  setCurrentScreen: (s: Screen) => void,
  onSecurityBreach: boolean,
  securityBreached: boolean,
}) {
  const [currentQ, setCurrentQ] = useState(0);
  const [score, setScore] = useState(0);
  const [topicScores, setTopicScores] = useState<Record<string, { total: number, correct: number }>>({});
  const [questionTimes, setQuestionTimes] = useState<number[]>([]);
  const questionStartTime = useRef<number>(Date.now());

  useEffect(() => {
    questionStartTime.current = Date.now();
  }, [currentQ]);

  const handleAnswer = (selectedIndex: number) => {
    const elapsed = (Date.now() - questionStartTime.current) / 1000;
    setQuestionTimes(prev => [...prev, elapsed]);

    const q = questions[currentQ];
    const isCorrect = selectedIndex === q.correctAnswer;

    if (isCorrect) setScore(s => s + 1);

    setTopicScores(prev => {
      const current = prev[q.topic] || { total: 0, correct: 0 };
      return {
        ...prev,
        [q.topic]: { total: current.total + 1, correct: current.correct + (isCorrect ? 1 : 0) }
      };
    });

    if (currentQ < questions.length - 1) {
      setCurrentQ(c => c + 1);
    } else {
      const finalCorrect = score + (isCorrect ? 1 : 0);
      const pct = Math.round((finalCorrect / questions.length) * 100);
      const level = pct < 30 ? 'beginner' : pct < 60 ? 'intermediate' : pct < 80 ? 'advanced' : 'expert';

      const finalTopicScores: Record<string, number> = {};
      const strengths: string[] = [];
      const weaknesses: string[] = [];

      Object.entries(topicScores).forEach(([topic, stats]) => {
        const s = stats as { total: number, correct: number };
        const topicPct = Math.round((s.correct / s.total) * 100);
        finalTopicScores[topic] = topicPct;
        if (topicPct >= 65) strengths.push(topic);
        if (topicPct < 50) weaknesses.push(topic);
      });

      const allTimes = [...questionTimes, elapsed];
      const avgTime = Math.round((allTimes.reduce((a, b) => a + b, 0) / allTimes.length) * 10) / 10;

      // Exit fullscreen
      if (document.fullscreenElement) document.exitFullscreen().catch(() => { });

      const assessmentData = {
        totalScore: pct,
        level,
        topicScores: finalTopicScores,
        strengths,
        weaknesses,
        readyTopics: strengths,
        needsFoundation: weaknesses,
        recommendedLevel: level,
        completedAt: new Date().toISOString(),
        avgTimePerQuestion: avgTime,
      };
      setAssessment(assessmentData);
      setCurrentScreen('analysis');
    }
  };

  const q = questions[currentQ];
  if (!q) return null;

  return (
    <motion.div
      initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
      className="min-h-screen flex flex-col items-center justify-center p-6"
    >
      <div className="max-w-2xl w-full">
        <div className="flex justify-between items-center mb-8">
          <span className="text-gray-400 font-medium">Question {currentQ + 1} of {questions.length}</span>
          <div className="flex items-center gap-4">
            <span className="text-xs text-gray-500 flex items-center gap-1"><Shield className="w-3 h-3 text-success" /> Secure</span>
            <span className="text-accent-1 font-bold">Score: {score}/{questions.length}</span>
          </div>
        </div>

        <div className="w-full bg-white/10 h-2 rounded-full mb-12 overflow-hidden">
          <div className="bg-accent-1 h-full transition-all duration-300" style={{ width: `${((currentQ) / questions.length) * 100}%` }} />
        </div>

        <div className="glass-card p-8 rounded-3xl">
          <div className="inline-block px-3 py-1 rounded-full bg-white/10 text-xs font-semibold text-gray-300 mb-4">
            {q.topic} • {q.difficulty}
          </div>
          <h2 className="text-2xl font-medium mb-8 leading-relaxed">{q.text}</h2>

          <div className="space-y-3">
            {q.options.map((opt: string, i: number) => (
              <button
                key={i}
                onClick={() => handleAnswer(i)}
                className="w-full text-left p-4 rounded-xl bg-white/5 border border-white/10 hover:bg-white/10 hover:border-accent-1/50 transition-all"
              >
                {opt}
              </button>
            ))}
          </div>
        </div>
      </div>
    </motion.div>
  );
}

// ─── Topic Mastery Quiz ────────────────────────────────────────────
function TopicQuizScreen({ questions, topicTitle, onComplete }: {
  questions: any[],
  topicTitle: string,
  onComplete: (score: number, weaknesses: string[]) => void,
}) {
  const [currentQ, setCurrentQ] = useState(0);
  const [score, setScore] = useState(0);
  const [topicScores, setTopicScores] = useState<Record<string, { total: number, correct: number }>>({});

  const handleAnswer = (selectedIndex: number) => {
    const q = questions[currentQ];
    const isCorrect = selectedIndex === q.correctAnswer;
    if (isCorrect) setScore(s => s + 1);

    setTopicScores(prev => {
      const current = prev[q.topic] || { total: 0, correct: 0 };
      return { ...prev, [q.topic]: { total: current.total + 1, correct: current.correct + (isCorrect ? 1 : 0) } };
    });

    if (currentQ < questions.length - 1) {
      setCurrentQ(c => c + 1);
    } else {
      const finalCorrect = score + (isCorrect ? 1 : 0);
      const pct = Math.round((finalCorrect / questions.length) * 100);
      const weaknesses: string[] = [];
      Object.entries(topicScores).forEach(([topic, stats]: [string, any]) => {
        if ((stats.correct / stats.total) * 100 < 50) weaknesses.push(topic);
      });
      onComplete(pct, weaknesses);
    }
  };

  const q = questions[currentQ];
  if (!q) return null;

  return (
    <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="min-h-screen flex flex-col items-center justify-center p-6">
      <div className="max-w-2xl w-full">
        <div className="text-center mb-6">
          <span className="text-xs font-bold text-accent-2 bg-accent-2/10 px-3 py-1 rounded-full">Mastery Quiz: {topicTitle}</span>
        </div>
        <div className="flex justify-between items-center mb-8">
          <span className="text-gray-400 font-medium">Question {currentQ + 1} of {questions.length}</span>
          <span className="text-accent-1 font-bold">Score: {score}/{questions.length}</span>
        </div>
        <div className="w-full bg-white/10 h-2 rounded-full mb-12 overflow-hidden">
          <div className="bg-accent-2 h-full transition-all duration-300" style={{ width: `${((currentQ) / questions.length) * 100}%` }} />
        </div>
        <div className="glass-card p-8 rounded-3xl">
          <div className="inline-block px-3 py-1 rounded-full bg-white/10 text-xs font-semibold text-gray-300 mb-4">
            {q.topic} • {q.difficulty}
          </div>
          <h2 className="text-2xl font-medium mb-8 leading-relaxed">{q.text}</h2>
          <div className="space-y-3">
            {q.options.map((opt: string, i: number) => (
              <button key={i} onClick={() => handleAnswer(i)}
                className="w-full text-left p-4 rounded-xl bg-white/5 border border-white/10 hover:bg-white/10 hover:border-accent-2/50 transition-all"
              >{opt}</button>
            ))}
          </div>
        </div>
      </div>
    </motion.div>
  );
}

// ─── Focus Screen ──────────────────────────────────────────────────
function FocusScreen({ activeTopic, setActiveTopic, setProgress, setCurrentScreen, onMarkCompleted, savedTime, onTimeUpdate }: {
  activeTopic: PathTopic,
  setActiveTopic: (t: PathTopic | null) => void,
  setProgress: React.Dispatch<React.SetStateAction<ProgressData>>,
  setCurrentScreen: (s: Screen) => void,
  onMarkCompleted: (topic: PathTopic) => void,
  savedTime?: number;
  onTimeUpdate: (id: string, time: number) => void;
}) {
  const totalSeconds = activeTopic.duration_hrs * 3600;
  const [timeLeft, setTimeLeft] = useState(savedTime !== undefined ? savedTime : totalSeconds);
  const [isActive, setIsActive] = useState(false);

  useEffect(() => {
    onTimeUpdate(activeTopic.course_id, timeLeft);
  }, [timeLeft, activeTopic.course_id, onTimeUpdate]);

  useEffect(() => {
    let interval: any = null;
    if (isActive && timeLeft > 0) {
      interval = setInterval(() => setTimeLeft(t => t - 1), 1000);
    } else if (timeLeft === 0) {
      setIsActive(false);
    }
    return () => clearInterval(interval);
  }, [isActive, timeLeft]);

  const mins = Math.floor(timeLeft / 60);
  const secs = timeLeft % 60;

  const handleComplete = () => {
    onMarkCompleted(activeTopic);
  };

  return (
    <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="min-h-screen flex flex-col items-center justify-center p-6">
      <div className="max-w-2xl w-full glass-card p-10 rounded-3xl text-center relative overflow-hidden">
        <div className="absolute top-0 left-0 w-full h-1 bg-white/10">
          <div className="h-full bg-accent-1" style={{ width: `${100 - (timeLeft / totalSeconds) * 100}%` }} />
        </div>

        <span className="inline-block px-3 py-1 rounded-full bg-white/10 text-xs font-semibold text-gray-300 mb-6">Focus Mode</span>
        <h2 className="text-3xl font-bold mb-2">{activeTopic.title}</h2>
        <p className="text-gray-400 mb-6">{activeTopic.provider}</p>

        {/* Resources */}
        {activeTopic.resources && activeTopic.resources.length > 0 && (
          <div className="bg-white/5 border border-white/10 rounded-xl p-4 mb-8 text-left">
            <h4 className="text-sm font-bold text-accent-2 mb-3 flex items-center gap-2"><BookOpen className="w-4 h-4" /> Study Resources</h4>
            <div className="space-y-2">
              {activeTopic.resources.map((r, i) => (
                <div key={i} className="text-sm text-gray-300 flex items-start gap-2">
                  <ExternalLink className="w-3 h-3 mt-1 shrink-0 text-accent-1" />
                  {r}
                </div>
              ))}
            </div>
          </div>
        )}

        <div className="text-8xl font-display font-bold mb-12 tracking-tighter tabular-nums">
          {mins.toString().padStart(2, '0')}:{secs.toString().padStart(2, '0')}
        </div>

        <div className="flex justify-center gap-4">
          <button onClick={() => setIsActive(!isActive)}
            className="px-8 py-4 rounded-full bg-white/10 hover:bg-white/20 font-bold transition-colors"
          >{isActive ? 'Pause' : 'Start Timer'}</button>
          <button onClick={handleComplete}
            className="px-8 py-4 rounded-full bg-success text-black font-bold hover:bg-green-400 transition-colors flex items-center gap-2"
          ><CheckCircle2 className="w-5 h-5" /> Mark Completed</button>
        </div>

        <button onClick={() => setCurrentScreen('path')} className="mt-8 text-sm text-gray-500 hover:text-white transition-colors">
          Exit Focus Mode
        </button>
      </div>
    </motion.div>
  );
}

// ─── Main App ──────────────────────────────────────────────────────
export default function App() {
  const [currentScreen, _setCurrentScreen] = useState<Screen>('landing');
  const [historyStack, setHistoryStack] = useState<Screen[]>(['landing']);
  const [forwardStack, setForwardStack] = useState<Screen[]>([]);
  const [isInitializing, setIsInitializing] = useState(true);

  const setCurrentScreen = (screen: Screen | ((prev: Screen) => Screen)) => {
    _setCurrentScreen(prev => {
      const next = typeof screen === 'function' ? screen(prev) : screen;
      if (next !== prev) {
        setHistoryStack(h => [...h, next]);
        setForwardStack([]);
      }
      return next;
    });
  };

  const goBack = () => {
    if (historyStack.length > 1) {
      const newHist = [...historyStack];
      const current = newHist.pop();
      if (current) setForwardStack(f => [current, ...f]);
      setHistoryStack(newHist);
      _setCurrentScreen(newHist[newHist.length - 1]);
    }
  };

  const goForward = () => {
    if (forwardStack.length > 0) {
      const newForward = [...forwardStack];
      const next = newForward.shift();
      if (next) {
        setHistoryStack(h => [...h, next]);
        _setCurrentScreen(next);
        setForwardStack(newForward);
      }
    }
  };
  const [currentUser, setCurrentUser] = useState<any>(null);

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, (user) => {
      setCurrentUser(user);
      setIsInitializing(false);
    });
    return () => unsubscribe();
  }, []);

  // State
  const [goals, setGoals] = useState<string[]>(['GATE']);
  const [dateRange, setDateRange] = useState<DateRange | undefined>({
    from: new Date(),
    to: addDays(new Date(), 84)
  });
  const [dailyHours, setDailyHours] = useState(3);

  const [assessment, setAssessment] = useState<(AssessmentResult & { avgTimePerQuestion?: number }) | null>(null);
  const [path, setPath] = useState<LearningPath | null>(null);
  const [progress, setProgress] = useState<ProgressData>({
    user_id: "user-1",
    overall_completion: 0,
    streak_days: 0,
    total_hours_spent: 0,
    total_topics_done: 0,
    total_topics: 0,
    current_week: 1,
    current_topic_index: 0,
    quiz_accuracy: 0,
    projected_finish_date: "",
    ahead_behind_days: 0,
    badges_earned: [],
    topic_history: [],
    percentile_rank: 0,
    daily_history: [
      { date: 'Mon', hours: 0 }, { date: 'Tue', hours: 0 }, { date: 'Wed', hours: 0 },
      { date: 'Thu', hours: 0 }, { date: 'Fri', hours: 0 }, { date: 'Sat', hours: 0 }, { date: 'Sun', hours: 0 }
    ]
  });

  const [activeTopic, setActiveTopic] = useState<PathTopic | null>(null);
  const [focusedTopicTimes, setFocusedTopicTimes] = useState<Record<string, number>>({});
  const [explainModal, setExplainModal] = useState<Explanation | null>(null);

  // Advanced States
  const [isColorful, setIsColorful] = useState(false);
  const [showSettings, setShowSettings] = useState(false);
  const [showAbout, setShowAbout] = useState(false);
  const [showGuide, setShowGuide] = useState(false);
  const [showFeatures, setShowFeatures] = useState(false);
  const [showContact, setShowContact] = useState(false);
  const [customGoalInput, setCustomGoalInput] = useState('');
  const [isGeneratingQuiz, setIsGeneratingQuiz] = useState(false);
  const [isGeneratingPath, setIsGeneratingPath] = useState(false);
  const [activeQuestions, setActiveQuestions] = useState<any[]>(QUESTION_BANK);

  // Security States
  const [securityBreached, setSecurityBreached] = useState(false);
  const [quizSecurityEnabled, setQuizSecurityEnabled] = useState(false);

  // Date Selection States
  const [activePicker, setActivePicker] = useState<'start' | 'end' | null>(null);

  // Topic Mastery States
  const [topicQuizQuestions, setTopicQuizQuestions] = useState<any[]>([]);
  const [topicBeingTested, setTopicBeingTested] = useState<PathTopic | null>(null);
  const [topicResult, setTopicResult] = useState<{ score: number, weaknesses: string[] } | null>(null);
  const [isGeneratingTopicQuiz, setIsGeneratingTopicQuiz] = useState(false);

  const [showAIChat, setShowAIChat] = useState(false);
  const [isAddingSecondary, setIsAddingSecondary] = useState(false);
  const [quizHistory, setQuizHistory] = useState<{ topic: string; score: number; total: number; avgTime: number; date: string; type: 'assessment' | 'mastery' }[]>([]);

  const { isFullscreen, enterFullscreen, exitFullscreen } = useQuizSecurity({
    onSecurityBreach: () => {
      if (quizSecurityEnabled) {
        setSecurityBreached(true);
      }
    },
    enabled: quizSecurityEnabled,
  });

  const handleRetakeQuiz = async () => {
    // Cleanly exit fullscreen if still in it
    if (document.fullscreenElement) {
      try { await document.exitFullscreen(); } catch { }
    }
    // Disable security so hook doesn't re-fire while navigating
    setQuizSecurityEnabled(false);
    setSecurityBreached(false);
    // Send user back to the fullscreen gate to re-enter and restart
    setCurrentScreen('fullscreen-gate');
  };

  const startAssessment = async () => {
    const primaryGoal = goals[0];
    if (primaryGoal === 'Others' && !customGoalInput.trim()) {
      return alert("Please enter your course name");
    }

    const topic = primaryGoal === 'Others' ? customGoalInput : primaryGoal;

    setIsGeneratingQuiz(true);
    try {
      const questions = await generateQuizQuestions(topic, 20);
      setActiveQuestions(questions);
      setCurrentScreen('fullscreen-gate');
    } catch (error: any) {
      console.error("Groq Quiz generation failed:", error);
      alert("Failed to generate quiz questions using Groq AI. " + (error?.message || "Please check your network and API keys."));
    } finally {
      setIsGeneratingQuiz(false);
    }
  };

  const generateMultiCoursePlan = async () => {
    if (assessment && dateRange?.from && dateRange?.to) {
      setIsGeneratingPath(true);
      try {
        const newPath = await generateAILearningPath(goals, dateRange.from, dateRange.to, dailyHours, assessment, path?.leaves ? path.leaves.map(l => new Date(l)) : []);
        setPath(newPath);
        setCurrentScreen('progress');
      } catch (err: any) {
        console.error("AI multi-course plan failed:", err);
        try {
          const fallback = generateLearningPath(goals, dateRange.from, dateRange.to, dailyHours, assessment, path?.leaves ? path.leaves.map(l => new Date(l)) : []);
          setPath(fallback);
          setCurrentScreen('progress');
        } catch (e2: any) {
          alert(e2.message || "Failed to generate plan");
        }
      } finally {
        setIsGeneratingPath(false);
      }
    }
    setIsAddingSecondary(false);
  };

  const handleFullscreenEntered = () => {
    setQuizSecurityEnabled(true);
    setSecurityBreached(false);
    setCurrentScreen('quiz');
  };

  const handleMarkCompleted = async (topic: PathTopic) => {
    // Start generating topic mastery quiz
    setIsGeneratingTopicQuiz(true);
    setTopicBeingTested(topic);
    try {
      const questions = await generateTopicQuiz(topic.title, topic.resources || []);
      setTopicQuizQuestions(questions);
      setCurrentScreen('topic-quiz');
    } catch (error: any) {
      console.error("Topic quiz generation failed:", error);
      alert("Failed to generate topic mastery quiz using Groq AI. " + (error?.message || "Please check your network and try again."));
    } finally {
      setIsGeneratingTopicQuiz(false);
    }
  };

  const handleTopicQuizComplete = (score: number, weaknesses: string[]) => {
    setTopicResult({ score, weaknesses });

    if (topicBeingTested) {
      setQuizHistory(prev => [...prev, {
        topic: topicBeingTested.title,
        score: Math.round(score * 15 / 100),
        total: 15,
        avgTime: 0,
        date: new Date().toISOString(),
        type: 'mastery' as const,
      }]);
    }

    if (topicBeingTested && path) {
      // Update the topic in the path
      const updatedWeeks = path.weeks.map(w => ({
        ...w,
        topics: w.topics.map(t =>
          t.course_id === topicBeingTested.course_id
            ? { ...t, mastery_quiz_score: score, mastery_weaknesses: weaknesses, status: score >= 70 ? 'completed' as const : t.status }
            : t
        )
      }));
      setPath({ ...path, weeks: updatedWeeks });

      if (score >= 70) {
        setProgress(p => ({
          ...p,
          total_topics_done: p.total_topics_done + 1,
          total_hours_spent: p.total_hours_spent + topicBeingTested.duration_hrs,
          overall_completion: Math.round(((p.total_topics_done + 1) / p.total_topics) * 100),
          streak_days: Math.max(p.streak_days, 1)
        }));
      }
    }
    setCurrentScreen('topic-result');
  };


  // --- Screens ---

  const renderLanding = () => (
    <BackgroundPaths
      isColorful={isColorful}
      onButtonClick={() => currentUser ? setCurrentScreen('goal') : setCurrentScreen('login')}
    />
  );

  const renderGoalSetting = () => (
    <motion.div
      initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -10 }}
      transition={FAST_TRANSITION}
      className="min-h-screen flex flex-col items-center justify-center p-6"
    >
      <div className="max-w-2xl w-full glass-card p-10 rounded-3xl relative">
        {/* Back Arrow */}
        <button
          onClick={() => {
            if (isAddingSecondary) {
              setIsAddingSecondary(false);
              setGoals([goals[0]]); // Revert to only primary goal if canceled
              setCurrentScreen('progress');
            } else {
              setCurrentScreen('landing');
            }
          }}
          className="absolute top-8 left-8 p-2 rounded-full hover:bg-white/10 transition-colors text-gray-400 hover:text-white"
        >
          <ArrowLeft className="w-5 h-5" />
        </button>

        <h2 className="text-4xl font-bold mb-10 text-center">{isAddingSecondary ? "Add Secondary Course" : "Set Your Goal"}</h2>

        <div className="space-y-8">
          <div>
            <label className="block text-sm font-medium text-gray-400 mb-4">What are you preparing for?</label>
            <div className="flex flex-wrap gap-2">
              {[...Object.keys(GOAL_TOPIC_MAP), 'Others'].map(g => (
                <button
                  key={g}
                  onClick={() => {
                    if (isAddingSecondary) {
                      setGoals([goals[0], g]);
                    } else {
                      setGoals([g]);
                    }
                  }}
                  className={`px-5 py-2.5 rounded-full text-sm font-medium transition-all duration-200 ${goals.includes(g) ? 'bg-accent-2 text-white scale-105 shadow-lg shadow-accent-2/20' : 'bg-white/5 text-gray-300 hover:bg-white/10'}`}
                >{g}</button>
              ))}
            </div>
          </div>

          <AnimatePresence>
            {goals.includes('Others') && (
              <motion.div initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: 'auto' }} exit={{ opacity: 0, height: 0 }} transition={FAST_TRANSITION} className="overflow-hidden">
                <label className="block text-sm font-medium text-gray-400 mb-2">Type your custom course name</label>
                <input
                  type="text" value={customGoalInput} onChange={e => setCustomGoalInput(e.target.value)} autoFocus
                  placeholder="e.g. Quantum Computing" className="w-full bg-white/5 border border-white/10 rounded-2xl px-5 py-4 text-white focus:border-accent-1 outline-none transition-colors" />
              </motion.div>
            )}
          </AnimatePresence>

          {/* Date Picker Grid */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6 relative">
            <div className="relative">
              <label className="block text-sm font-medium text-gray-400 mb-2">Start Date</label>
              <button
                onClick={() => setActivePicker(activePicker === 'start' ? null : 'start')}
                className="w-full bg-white/5 border border-white/10 rounded-2xl px-5 py-4 text-left flex justify-between items-center hover:bg-white/10 transition-colors group"
              >
                <span className="font-medium">{dateRange?.from ? format(dateRange.from, 'dd-MM-yyyy') : 'Select Date'}</span>
                <CalendarIcon className="w-5 h-5 text-gray-500 group-hover:text-accent-1 transition-colors" />
              </button>

              <AnimatePresence>
                {activePicker === 'start' && (
                  <motion.div
                    initial={{ opacity: 0, y: -10, scale: 0.95 }}
                    animate={{ opacity: 1, y: 0, scale: 1 }}
                    exit={{ opacity: 0, y: -10, scale: 0.95 }}
                    transition={FAST_TRANSITION}
                    className="absolute z-50 top-full mt-4 left-0 bg-white p-4 rounded-2xl shadow-[0_20px_50px_rgba(0,0,0,0.3)] overflow-hidden border border-gray-100"
                  >
                    <Calendar
                      mode="single"
                      selected={dateRange?.from}
                      onSelect={(date) => {
                        if (!date) return;
                        const newRange = { ...dateRange };
                        newRange.from = date;
                        if (newRange.to && date > newRange.to) newRange.to = addDays(date, 7);
                        // @ts-ignore
                        setDateRange(newRange);
                        setActivePicker(null);
                      }}
                      className="rounded-xl border-none"
                      classNames={{
                        months: "flex flex-col sm:flex-row space-y-4 sm:space-x-4 sm:space-y-0",
                        month: "space-y-4",
                        month_caption: "flex justify-center pt-1 relative items-center text-black font-bold mb-4",
                        caption_label: "text-sm font-bold text-black",
                        nav: "space-x-1 flex items-center",
                        button_previous: "absolute left-1 h-7 w-7 bg-transparent hover:bg-gray-100 rounded-lg transition-colors p-0 text-black",
                        button_next: "absolute right-1 h-7 w-7 bg-transparent hover:bg-gray-100 rounded-lg transition-colors p-0 text-black",
                        head_cell: "text-gray-400 rounded-md w-9 font-medium text-[0.75rem] uppercase mb-2",
                        day: "h-9 w-9 text-center text-sm p-0 relative focus-within:relative focus-within:z-20",
                        day_button: "h-9 w-9 p-0 font-medium hover:bg-black/5 rounded-lg transition-all text-gray-700",
                        today: "text-accent-1 font-bold bg-accent-1/5",
                        selected: "bg-black text-white hover:bg-black hover:text-white focus:bg-black focus:text-white rounded-lg",
                        outside: "text-gray-200 opacity-50",
                        disabled: "text-gray-200 opacity-50",
                        hidden: "invisible",
                      }}
                      footer={
                        <div className="flex justify-between p-2 border-t border-gray-50 mt-4 h-8 items-center">
                          <button onClick={() => { setDateRange(prev => ({ ...prev, from: new Date() })); setActivePicker(null); }} className="text-[10px] font-bold text-gray-400 hover:text-black uppercase tracking-wider">Today</button>
                          <button onClick={() => setActivePicker(null)} className="text-[10px] font-bold text-accent-1 uppercase tracking-wider">Close</button>
                        </div>
                      }
                    />
                  </motion.div>
                )}
              </AnimatePresence>
            </div>

            <div className="relative">
              <label className="block text-sm font-medium text-gray-400 mb-2">End Date</label>
              <button
                onClick={() => setActivePicker(activePicker === 'end' ? null : 'end')}
                className="w-full bg-white/5 border border-white/10 rounded-2xl px-5 py-4 text-left flex justify-between items-center hover:bg-white/10 transition-colors group"
              >
                <span className="font-medium">{dateRange?.to ? format(dateRange.to, 'dd-MM-yyyy') : 'Select Date'}</span>
                <CalendarIcon className="w-5 h-5 text-gray-500 group-hover:text-accent-2 transition-colors" />
              </button>

              <AnimatePresence>
                {activePicker === 'end' && (
                  <motion.div
                    initial={{ opacity: 0, y: -10, scale: 0.95 }}
                    animate={{ opacity: 1, y: 0, scale: 1 }}
                    exit={{ opacity: 0, y: -10, scale: 0.95 }}
                    transition={FAST_TRANSITION}
                    className="absolute z-50 top-full mt-4 right-0 lg:left-0 bg-white p-4 rounded-2xl shadow-[0_20px_50px_rgba(0,0,0,0.3)] overflow-hidden border border-gray-100"
                  >
                    <Calendar
                      mode="single"
                      selected={dateRange?.to}
                      onSelect={(date) => {
                        if (!date) return;
                        const newRange = { ...dateRange };
                        newRange.to = date;
                        if (newRange.from && date < newRange.from) newRange.from = date;
                        // @ts-ignore
                        setDateRange(newRange);
                        setActivePicker(null);
                      }}
                      className="rounded-xl border-none"
                      classNames={{
                        months: "flex flex-col sm:flex-row space-y-4 sm:space-x-4 sm:space-y-0",
                        month: "space-y-4",
                        month_caption: "flex justify-center pt-1 relative items-center text-black font-bold mb-4",
                        caption_label: "text-sm font-bold text-black",
                        nav: "space-x-1 flex items-center",
                        button_previous: "absolute left-1 h-7 w-7 bg-transparent hover:bg-gray-100 rounded-lg transition-colors p-0 text-black",
                        button_next: "absolute right-1 h-7 w-7 bg-transparent hover:bg-gray-100 rounded-lg transition-colors p-0 text-black",
                        head_cell: "text-gray-400 rounded-md w-9 font-medium text-[0.75rem] uppercase mb-2",
                        day: "h-9 w-9 text-center text-sm p-0 relative focus-within:relative focus-within:z-20",
                        day_button: "h-9 w-9 p-0 font-medium hover:bg-black/5 rounded-lg transition-all text-gray-700",
                        today: "text-accent-1 font-bold bg-accent-1/5",
                        selected: "bg-black text-white hover:bg-black hover:text-white focus:bg-black focus:text-white rounded-lg",
                        outside: "text-gray-200 opacity-50",
                        disabled: "text-gray-200 opacity-50",
                        hidden: "invisible",
                      }}
                      footer={
                        <div className="flex justify-between p-2 border-t border-gray-50 mt-4 h-8 items-center">
                          <button onClick={() => { setDateRange(prev => ({ ...prev, to: new Date() })); setActivePicker(null); }} className="text-[10px] font-bold text-gray-400 hover:text-black uppercase tracking-wider">Today</button>
                          <button onClick={() => setActivePicker(null)} className="text-[10px] font-bold text-accent-1 uppercase tracking-wider">Close</button>
                        </div>
                      }
                    />
                  </motion.div>
                )}
              </AnimatePresence>
            </div>
          </div>

          <div className="pt-4">
            <label className="block text-sm font-medium text-gray-400 mb-4">Daily Study Hours: {dailyHours}h</label>
            <input type="range" min="1" max="8" step="0.5" value={dailyHours} onChange={e => setDailyHours(parseFloat(e.target.value))} className="w-full accent-accent-1 cursor-pointer" />
          </div>

          <button
            onClick={isAddingSecondary ? generateMultiCoursePlan : startAssessment}
            disabled={isGeneratingQuiz || !dateRange?.from || !dateRange?.to}
            className="w-full bg-white text-black px-6 py-5 rounded-2xl font-bold text-lg flex items-center justify-center gap-2 hover:bg-gray-200 transition-all hover:scale-[1.02] active:scale-[0.98] disabled:opacity-50 mt-4 shadow-xl pointer-events-auto"
          >
            {isGeneratingQuiz ? (
              <><div className="w-5 h-5 border-2 border-black/30 border-t-black rounded-full animate-spin" /> {isAddingSecondary ? 'Updating...' : 'AI Generating 20 Questions...'}</>
            ) : (
              <>{isAddingSecondary ? 'Generate Multi-Course Plan' : 'Take Skill Assessment'} <ArrowRight className="w-5 h-5" /></>
            )}
          </button>

          {dateRange?.from && dateRange?.to && (
            <div className="text-center text-xs font-bold text-gray-500 tracking-wider uppercase">
              Duration: {differenceInDays(dateRange.to, dateRange.from)} days ({differenceInWeeks(dateRange.to, dateRange.from)} weeks)
            </div>
          )}
        </div>
      </div>
    </motion.div>
  );

  const renderAnalysis = () => {
    if (!assessment) return null;

    const generatePathAction = async () => {
      if (!dateRange?.from || !dateRange?.to) return;
      setIsGeneratingPath(true);
      try {
        const newPath = await generateAILearningPath(goals, dateRange.from, dateRange.to, dailyHours, assessment);
        setPath(newPath);
        setProgress(p => ({ ...p, total_topics: newPath.weeks.reduce((acc, w) => acc + w.topics.length, 0) }));
      } catch (err: any) {
        console.warn('Groq path generation failed. Using static generator.', err);
        const fallback = generateLearningPath(goals, dateRange.from, dateRange.to, dailyHours, assessment);
        setPath(fallback);
        setProgress(p => ({ ...p, total_topics: fallback.weeks.reduce((acc, w) => acc + w.topics.length, 0) }));
      } finally {
        setCurrentScreen('path');
        setIsGeneratingPath(false);
      }
    };

    return (
      <motion.div initial={{ opacity: 0, scale: 0.95 }} animate={{ opacity: 1, scale: 1 }} className="min-h-screen p-6 max-w-5xl mx-auto pt-20">
        <div className="text-center mb-12">
          <div className="inline-flex items-center justify-center w-16 h-16 rounded-full bg-success/20 text-success mb-6">
            <CheckCircle2 className="w-8 h-8" />
          </div>
          <h2 className="text-4xl font-bold mb-4">Analysis Complete</h2>
          <p className="text-xl text-gray-400">We've mapped your knowledge profile.</p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mb-12">
          <div className="glass-card p-6 rounded-2xl md:col-span-1 flex flex-col justify-center items-center text-center">
            <div className="text-5xl font-bold text-accent-1 mb-2">{assessment.totalScore.toFixed(1)}%</div>
            <div className="text-gray-400 uppercase tracking-wider text-sm font-semibold mb-4">Overall Score</div>
            <div className="px-4 py-2 rounded-full bg-white/10 text-white font-medium capitalize mb-3">
              Level: {assessment.level}
            </div>
            {assessment.avgTimePerQuestion && (
              <div className="px-4 py-2 rounded-full bg-accent-1/10 text-accent-1 font-medium text-sm flex items-center gap-2">
                <Timer className="w-4 h-4" /> Avg: {assessment.avgTimePerQuestion}s/question
              </div>
            )}
          </div>

          <div className="glass-card p-6 rounded-2xl md:col-span-2">
            <h3 className="text-lg font-bold mb-6 flex items-center gap-2"><BarChart2 className="w-5 h-5 text-accent-2" /> Topic Breakdown</h3>
            <div className="space-y-4">
              {Object.entries(assessment.topicScores).map(([topic, topicScore]: [string, number]) => (
                <div key={topic}>
                  <div className="flex justify-between text-sm mb-1">
                    <span>{topic}</span>
                    <span className="text-gray-400">{topicScore}%</span>
                  </div>
                  <div className="w-full bg-white/5 h-2 rounded-full overflow-hidden">
                    <motion.div initial={{ width: 0 }} animate={{ width: `${topicScore}%` }} transition={{ duration: 1, delay: 0.2 }}
                      className={`h-full ${topicScore >= 65 ? 'bg-success' : topicScore < 50 ? 'bg-danger' : 'bg-warning'}`} />
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>

        <div className="glass-card p-6 rounded-2xl mb-12 border-l-4 border-l-accent-2">
          <p className="text-lg italic text-gray-300">
            "Your foundation in {assessment.strengths.join(' and ') || 'the basics'} is solid.
            We'll focus heavily on {assessment.weaknesses.join(' and ') || 'advanced topics'} to ensure you're fully prepared for {goals.join(' and ')}."
          </p>
        </div>

        <div className="text-center">
          <button onClick={generatePathAction}
            disabled={isGeneratingPath}
            className="bg-white text-black px-8 py-4 rounded-full font-bold text-lg inline-flex items-center gap-2 hover:scale-105 transition-transform disabled:opacity-50"
          >
            {isGeneratingPath ? (
              <><div className="w-5 h-5 border-2 border-black/30 border-t-black rounded-full animate-spin" /> AI Generating Plan...</>
            ) : (
              <>Generate AI Path <ArrowRight className="w-5 h-5" /></>
            )}
          </button>
        </div>
      </motion.div>
    );
  };

  const renderPath = () => {
    if (!path) return null;

    return (
      <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="min-h-screen p-6 max-w-5xl mx-auto pt-12 pb-24">
        <div className="flex justify-between items-end mb-12">
          <div>
            <h2 className="text-4xl font-bold mb-2">Your Learning Path</h2>
            <p className="text-gray-400">Target: {path.goals.join(', ')} • {path.total_weeks} Weeks</p>
          </div>
          <button onClick={() => setCurrentScreen('progress')} className="px-4 py-2 bg-white/10 rounded-lg hover:bg-white/20 transition flex items-center gap-2">
            <Activity className="w-4 h-4" /> Dashboard
          </button>
        </div>

        <div className="space-y-12">
          {path.weeks.map((week, wIdx) => (
            <div key={wIdx} className="relative">
              <div className="flex items-center gap-4 mb-6">
                <div className="w-10 h-10 rounded-full bg-accent-1/20 text-accent-1 flex items-center justify-center font-bold">{week.week_number}</div>
                <h3 className="text-2xl font-bold">{week.theme}</h3>
                <div className="h-px bg-white/10 flex-1 ml-4" />
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pl-14">
                {week.topics.map((topic, tIdx) => (
                  <div key={tIdx} className={`glass-card p-5 rounded-xl hover:bg-white/5 transition-colors group ${topic.status === 'completed' ? 'border border-success/30' : ''}`}>
                    <div className="flex justify-between items-start mb-3">
                      <div className="flex items-center gap-2">
                        <span className={`text-xs font-semibold px-2 py-1 rounded ${topic.goal_id === goals[0] ? 'text-accent-1 bg-accent-1/10' : 'text-accent-2 bg-accent-2/10'}`}>{topic.day_range}</span>
                        {topic.status === 'completed' && <CheckCircle2 className="w-4 h-4 text-success" />}
                      </div>
                      <span className="text-xs text-gray-400 flex items-center gap-1"><Clock className="w-3 h-3" /> {topic.duration_hrs}h</span>
                    </div>
                    <h4 className="text-lg font-bold mb-1 leading-tight">{topic.title}</h4>
                    <p className="text-sm text-gray-400 mb-2">{topic.provider} • {topic.type}</p>

                    {/* Resources */}
                    {topic.resources && topic.resources.length > 0 && (
                      <div className="mb-3">
                        <div className="text-xs text-accent-2 font-semibold mb-1 flex items-center gap-1"><BookOpen className="w-3 h-3" /> Resources:</div>
                        <div className="space-y-1">
                          {topic.resources.slice(0, 2).map((r, rIdx) => (
                            <div key={rIdx} className="text-xs text-gray-400 truncate flex items-center gap-1">
                              <ExternalLink className="w-2.5 h-2.5 shrink-0" /> {r}
                            </div>
                          ))}
                          {topic.resources.length > 2 && <div className="text-xs text-gray-500">+{topic.resources.length - 2} more</div>}
                        </div>
                      </div>
                    )}

                    {/* Mastery badge */}
                    {topic.mastery_quiz_score !== null && (
                      <div className={`text-xs px-2 py-1 rounded-full mb-3 inline-block ${topic.mastery_quiz_score >= 70 ? 'bg-success/20 text-success' : 'bg-danger/20 text-danger'}`}>
                        Mastery: {topic.mastery_quiz_score}%
                      </div>
                    )}

                    <div className="flex gap-2 mt-auto">
                      <button onClick={() => { setActiveTopic(topic); setCurrentScreen('focus'); }}
                        className="flex-1 bg-white text-black py-2 rounded-lg text-sm font-bold flex items-center justify-center gap-1 hover:bg-gray-200"
                      ><Play className="w-4 h-4" /> Start</button>
                      <button onClick={() => setExplainModal(topic.explanation)}
                        className="px-3 py-2 bg-white/10 rounded-lg text-sm hover:bg-white/20 transition" title="Why?"
                      ><Brain className="w-4 h-4 text-accent-1" /></button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          ))}
        </div>

        {/* Explainability Modal */}
        <AnimatePresence>
          {explainModal && (
            <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
              className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm"
              onClick={() => setExplainModal(null)}>
              <motion.div initial={{ scale: 0.95, y: 20 }} animate={{ scale: 1, y: 0 }} exit={{ scale: 0.95, y: 20 }}
                className="bg-[#12121a] border border-white/10 p-8 rounded-3xl max-w-lg w-full shadow-2xl"
                onClick={e => e.stopPropagation()}>
                <div className="flex justify-between items-center mb-6">
                  <h3 className="text-2xl font-bold flex items-center gap-2"><Brain className="text-accent-1" /> Why this course?</h3>
                  <button onClick={() => setExplainModal(null)} className="text-gray-400 hover:text-white"><X className="w-6 h-6" /></button>
                </div>
                <div className="space-y-4 mb-8">
                  <div className="bg-white/5 p-4 rounded-xl border border-white/5"><h4 className="text-sm font-bold text-accent-2 mb-1">Skill Gap</h4><p className="text-sm text-gray-300">{explainModal.skill_gap}</p></div>
                  <div className="bg-white/5 p-4 rounded-xl border border-white/5"><h4 className="text-sm font-bold text-accent-1 mb-1">Goal Relevance</h4><p className="text-sm text-gray-300">{explainModal.goal_relevance}</p></div>
                  <div className="bg-white/5 p-4 rounded-xl border border-white/5"><h4 className="text-sm font-bold text-success mb-1">Path Fit</h4><p className="text-sm text-gray-300">{explainModal.prerequisite_fit} {explainModal.timeline_fit}</p></div>
                </div>
                <div className="border-t border-white/10 pt-6">
                  <p className="italic text-gray-400 text-sm flex items-start gap-3"><span className="text-2xl leading-none text-white/20">"</span>{explainModal.ai_message}</p>
                </div>
              </motion.div>
            </motion.div>
          )}
        </AnimatePresence>
      </motion.div>
    );
  };

  // ─── Topic Result Screen ───────────────────────────────────────────
  const renderTopicResult = () => {
    if (!topicResult || !topicBeingTested) return null;
    const passed = topicResult.score >= 70;

    return (
      <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="min-h-screen flex flex-col items-center justify-center p-6">
        <div className="max-w-lg w-full glass-card p-10 rounded-3xl text-center">
          <div className={`w-20 h-20 rounded-full ${passed ? 'bg-success/20 text-success' : 'bg-danger/20 text-danger'} flex items-center justify-center mx-auto mb-8`}>
            {passed ? <CheckCircle2 className="w-10 h-10" /> : <AlertCircle className="w-10 h-10" />}
          </div>
          <h2 className="text-3xl font-bold mb-2">{passed ? 'Topic Mastered!' : 'Needs More Study'}</h2>
          <div className={`text-5xl font-bold mb-4 ${passed ? 'text-success' : 'text-danger'}`}>{Number(topicResult.score).toFixed(1)}%</div>
          <p className="text-gray-400 mb-6">{topicBeingTested.title}</p>

          {!passed && (
            <div className="bg-danger/10 border border-danger/20 rounded-xl p-4 mb-6 text-left">
              <h4 className="text-sm font-bold text-danger mb-2">Weak Areas Identified:</h4>
              {topicResult.weaknesses.length > 0 ? (
                <ul className="space-y-1">
                  {topicResult.weaknesses.map((w, i) => (
                    <li key={i} className="text-sm text-gray-300 flex items-center gap-2"><AlertCircle className="w-3 h-3 text-danger" /> {w}</li>
                  ))}
                </ul>
              ) : (
                <p className="text-sm text-gray-300">Your overall score is below 70%. Review the study resources and try again.</p>
              )}
            </div>
          )}

          {passed ? (
            <button onClick={() => { setActiveTopic(null); setCurrentScreen('path'); }}
              className="w-full bg-success text-black px-6 py-4 rounded-xl font-bold text-lg hover:bg-green-400 transition-colors"
            >Continue to Path</button>
          ) : (
            <div className="space-y-3">
              <button onClick={async () => {
                // Redo the topic quiz
                setIsGeneratingTopicQuiz(true);
                try {
                  const questions = await generateTopicQuiz(topicBeingTested.title, topicBeingTested.resources || []);
                  setTopicQuizQuestions(questions);
                  setTopicResult(null);
                  setCurrentScreen('topic-quiz');
                } catch {
                  setCurrentScreen('path');
                } finally {
                  setIsGeneratingTopicQuiz(false);
                }
              }}
                className="w-full bg-danger text-white px-6 py-4 rounded-xl font-bold text-lg flex items-center justify-center gap-2 hover:bg-red-500 transition-colors"
              ><RotateCcw className="w-5 h-5" /> Redo Quiz</button>
              <button onClick={() => { setActiveTopic(null); setCurrentScreen('path'); }}
                className="w-full text-gray-400 text-sm hover:text-white transition-colors py-2"
              >Back to Path (not marked as completed)</button>
            </div>
          )}
        </div>
      </motion.div>
    );
  };

  const handleAIChatAction = async (msg: string) => {
    if (!path) return "Please generate a schedule first.";
    try {
      const result = await processScheduleCommand(msg, new Date().toDateString());
      if (result.action.type === 'ADD_LEAVE' && result.action.dates && result.action.dates.length > 0) {
        const leaveDatesToAdd = result.action.dates.map((d: string) => new Date(d));
        const newLeaves = [...(path.leaves ? path.leaves.map(l => new Date(l)) : []), ...leaveDatesToAdd];
        if (assessment && dateRange?.from && dateRange?.to) {
          try {
            const newPath = await generateAILearningPath(goals, dateRange.from, dateRange.to, dailyHours, assessment, newLeaves);
            setPath(newPath);
            return `${result.response} (Schedule Re-padded dynamically via Groq)`;
          } catch (aiErr) {
            const fallback = generateLearningPath(goals, dateRange.from, dateRange.to, dailyHours, assessment, newLeaves);
            setPath(fallback);
            return `${result.response} (Schedule Re-padded via fallback)`;
          }
        }
      }
      return result.response;
    } catch (e) {
      return "I encountered an error trying to process your request.";
    }
  };

  const renderProgress = () => {
    const bookedDates1 = path?.weeks.flatMap(w => w.topics.filter(t => t.goal_id === goals[0]).map(t => new Date(t.date!))) || [];
    const bookedDates2 = path?.weeks.flatMap(w => w.topics.filter(t => t.goal_id === (goals[1] || 'none')).map(t => new Date(t.date!))) || [];
    const leaveDates = path?.leaves ? path.leaves.map(l => new Date(l)) : [];

    const stagger = { hidden: { opacity: 0 }, show: { opacity: 1, transition: { staggerChildren: 0.1 } } };
    const fadeUp = { hidden: { opacity: 0, y: 20 }, show: { opacity: 1, y: 0, transition: { duration: 0.45, ease: 'easeOut' } } };

    return (
      <motion.div initial="hidden" animate="show" variants={stagger} className="min-h-screen p-6 max-w-5xl mx-auto pt-12">
        {/* Header Content */}
        <motion.div variants={fadeUp} className="flex justify-between items-center mb-12">
          <div className="flex items-center gap-3">
            <img src="/logo.png" alt="Neural Path" className="w-12 h-12 rounded-xl object-contain bg-white shadow-lg" />
            <div>
              <h2 className="text-2xl font-bold">Neural Dashboard</h2>
              <p className="text-xs text-gray-400">Your AI-Driven Companion</p>
            </div>
          </div>
          <button onClick={() => setCurrentScreen('path')} className="px-4 py-2 bg-white/10 rounded-lg hover:bg-white/20 transition hover:scale-105 active:scale-95">Back to Path</button>
        </motion.div>

        <motion.div variants={fadeUp} className="grid grid-cols-1 md:grid-cols-3 gap-6 mb-8">
          {[
            { icon: <Target className="w-6 h-6" />, bg: 'bg-accent-1/20', color: 'text-accent-1', val: `${Number(progress.overall_completion).toFixed(1)}%`, label: 'Completion' },
            { icon: <Clock className="w-6 h-6" />, bg: 'bg-accent-2/20', color: 'text-accent-2', val: `${progress.total_hours_spent}h`, label: 'Hours Spent' },
            { icon: <CheckCircle2 className="w-6 h-6" />, bg: 'bg-success/20', color: 'text-success', val: `${progress.total_topics_done}/${progress.total_topics}`, label: 'Topics Done' },
          ].map((card, i) => (
            <motion.div key={i} whileHover={{ scale: 1.03, y: -4 }} transition={{ type: 'spring', stiffness: 300, damping: 20 }} className="glass-card p-6 rounded-2xl flex items-center gap-4 cursor-default">
              <div className={`w-12 h-12 rounded-full ${card.bg} flex items-center justify-center ${card.color}`}>{card.icon}</div>
              <div><div className="text-2xl font-bold">{card.val}</div><div className="text-xs text-gray-400 uppercase tracking-wider">{card.label}</div></div>
            </motion.div>
          ))}
        </motion.div>

        <motion.div variants={fadeUp} className="grid grid-cols-1 md:grid-cols-3 gap-6 mb-8">
          <div className="md:col-span-2 glass-card p-8 rounded-3xl">
            <div className="flex justify-between items-center mb-6">
              <h3 className="text-xl font-bold flex items-center gap-2"><CalendarIcon className="w-5 h-5 text-accent-1" /> Schedule</h3>
              <div className="flex items-center gap-4">
                <div className="flex gap-4 text-xs bg-white/5 px-4 py-2 rounded-lg">
                  <div className="flex items-center gap-2"><div className="w-3 h-3 rounded bg-accent-1"></div> {goals[0]}</div>
                  {goals[1] && <div className="flex items-center gap-2"><div className="w-3 h-3 rounded bg-accent-2"></div> {goals[1]}</div>}
                </div>
                <button
                  onClick={() => setShowAIChat(true)}
                  className="flex items-center gap-2 px-4 py-2 bg-white/10 hover:bg-white/20 rounded-full text-sm font-bold transition-all hover:scale-105"
                >
                  <Sparkles className="w-4 h-4 text-accent-1" /> AI
                </button>
              </div>
            </div>

            <div className="flex justify-center p-6 bg-[#18181b] rounded-2xl border border-white/5">
              <Calendar mode="single"
                modifiers={{ booked1: bookedDates1, booked2: bookedDates2, leaves: leaveDates }}
                modifiersClassNames={{
                  booked1: "text-accent-1 font-bold",
                  booked2: "text-accent-2 font-bold",
                  leaves: "calendar-leave"
                }}
                className="text-white"
                classNames={{
                  months: "flex flex-col sm:flex-row space-y-4 sm:space-x-4 sm:space-y-0",
                  month: "space-y-4",
                  month_caption: "flex justify-center pt-1 relative items-center text-white font-bold mb-4",
                  caption_label: "text-sm font-bold text-white",
                  nav: "space-x-1 flex items-center",
                  button_previous: "absolute left-2 h-7 w-7 bg-transparent hover:bg-white/10 rounded-lg transition-colors p-0 text-white",
                  button_next: "absolute right-2 h-7 w-7 bg-transparent hover:bg-white/10 rounded-lg transition-colors p-0 text-white",
                  head_cell: "text-gray-400 rounded-md w-12 font-medium text-[0.8rem] mb-2",
                  day: "h-10 w-12 text-center text-sm p-0 relative focus-within:relative focus-within:z-20",
                  day_button: "h-10 w-12 p-0 font-medium hover:bg-white/10 rounded-lg transition-all text-gray-300",
                  today: "text-accent-1 font-bold bg-accent-1/10",
                  selected: "bg-white text-black font-bold hover:bg-gray-200 rounded-lg",
                  outside: "text-gray-600 opacity-50",
                  disabled: "text-gray-600 opacity-50",
                  hidden: "invisible",
                }} />
            </div>
            <p className="mt-6 text-center text-sm text-gray-500">Plan leaves. The smart calendar adjusts remaining sessions by their difficulty padding dynamically.</p>
          </div>

          <div className="glass-card p-8 rounded-3xl flex flex-col justify-center items-center text-center">
            <div className="w-16 h-16 rounded-full bg-white/5 flex items-center justify-center mb-4"><Plus className="w-8 h-8 text-gray-400" /></div>
            <h3 className="text-xl font-bold mb-2">Multi-Goal Learning</h3>
            <p className="text-sm text-gray-400 mb-6">Interleave another subject into your schedule.</p>
            {goals.length < 2 ? (
              <button onClick={() => {
                setIsAddingSecondary(true);
                setCurrentScreen('goal');
              }} className="px-6 py-3 bg-white/10 hover:bg-white/20 rounded-xl font-bold text-sm transition-all hover:scale-105 active:scale-95 flex items-center gap-2">
                <Plus className="w-4 h-4" /> Add Second Course
              </button>
            ) : (
              <div className="text-success font-medium text-sm flex items-center gap-2 bg-success/10 px-4 py-2 rounded-lg border border-success/20"><CheckCircle2 className="w-4 h-4" /> 2 Goals Interleaved</div>
            )}
          </div>
        </motion.div>

        <motion.div variants={fadeUp} className="grid grid-cols-1 lg:grid-cols-2 gap-6 mb-8">
          <div className="glass-card p-8 rounded-3xl">
            <h3 className="text-xl font-bold mb-6">Today's Timetable</h3>
            <div className="space-y-4">
              {(() => {
                const today = new Date().toDateString();
                const todaysTopics = path?.weeks.flatMap(w => w.topics).filter(t => new Date(t.date!).toDateString() === today) || [];

                if (todaysTopics.length === 0) return <p className="text-gray-400 italic">Nothing scheduled for today.</p>;

                return todaysTopics.map((t, idx) => (
                  <div key={idx} className="flex gap-4 p-4 bg-white/5 rounded-xl border border-white/5">
                    <div className="flex flex-col items-center justify-center shrink-0 w-24 border-r border-white/10 pr-4">
                      <span className="text-accent-1 font-bold text-lg">{t.start_time || 'TBD'}</span>
                      <span className="text-gray-500 text-xs text-center w-full block border-t border-white/5 mt-1 pt-1 opacity-50">TO</span>
                      <span className="text-accent-2 font-bold text-lg">{t.end_time || 'TBD'}</span>
                    </div>
                    <div>
                      <div className="text-xs text-gray-400 mb-1">{t.type.toUpperCase()} • {t.duration_hrs}h</div>
                      <div className="font-bold text-white text-lg leading-tight mb-1">{t.title}</div>
                      <div className="text-sm text-gray-400 flex items-center gap-1"><BookOpen className="w-3 h-3" /> {t.provider}</div>
                    </div>
                  </div>
                ));
              })()}
            </div>
          </div>

          <div className="flex flex-col gap-6">
            <div className="glass-card p-8 rounded-3xl shrink-0">
              <h3 className="text-xl font-bold mb-2 flex items-center gap-2"><Activity className="w-5 h-5 text-accent-1" /> Consistency Rating</h3>
              <div className="flex items-center gap-6 mt-4">
                {(() => {
                  const s = progress.streak_days;
                  const grade = s >= 7 ? "A+" : s >= 3 ? "B" : "C";
                  const color = s >= 7 ? "text-success" : s >= 3 ? "text-accent-1" : "text-warning";
                  const label = s >= 7 ? "Outstanding! Unstoppable momentum." : s >= 3 ? "Solid. You are building the habit." : "Needs Polish. Don't lose the rhythm!";
                  return (
                    <>
                      <div className={`w-16 h-16 rounded-2xl bg-white/5 flex items-center justify-center text-3xl font-display font-bold ${color}`}>
                        {grade}
                      </div>
                      <div>
                        <p className={`font-bold ${color}`}>{s} Day Streak</p>
                        <p className="text-sm text-gray-400">{label}</p>
                      </div>
                    </>
                  );
                })()}
              </div>
            </div>

            <div className="glass-card p-6 rounded-3xl flex-1 flex flex-col">
              <h3 className="text-lg font-bold mb-4">Study Time (Last 7 Days)</h3>
              <div className="flex-1 w-full min-h-[200px]">
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart data={progress.daily_history}>
                    <defs>
                      <linearGradient id="colorHours" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="5%" stopColor="#4f8eff" stopOpacity={0.8} />
                        <stop offset="95%" stopColor="#4f8eff" stopOpacity={0} />
                      </linearGradient>
                    </defs>
                    <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.1)" vertical={false} />
                    <XAxis dataKey="date" stroke="rgba(255,255,255,0.5)" fontSize={12} tickLine={false} axisLine={false} />
                    <YAxis stroke="rgba(255,255,255,0.5)" fontSize={12} tickLine={false} axisLine={false} />
                    <Tooltip
                      contentStyle={{ backgroundColor: '#18181b', borderColor: 'rgba(255,255,255,0.1)', borderRadius: '12px' }}
                      itemStyle={{ color: '#fff' }}
                    />
                    <Area type="monotone" dataKey="hours" stroke="#4f8eff" strokeWidth={3} fillOpacity={1} fill="url(#colorHours)" />
                  </AreaChart>
                </ResponsiveContainer>
              </div>
            </div>
          </div>
        </motion.div>

        {/* Test Attempt History */}
        <motion.div variants={fadeUp} className="glass-card p-8 rounded-3xl mb-8">
          <h3 className="text-xl font-bold mb-6 flex items-center gap-2"><BarChart2 className="w-5 h-5 text-accent-2" /> Test Attempts</h3>
          {quizHistory.length === 0 ? (
            <p className="text-gray-400 italic">No tests taken yet. Complete a topic to see your history.</p>
          ) : (
            <div className="space-y-3">
              {quizHistory.slice().reverse().map((q, i) => {
                const pct = Math.round((q.score / q.total) * 100);
                const barColor = pct >= 70 ? 'bg-success' : pct >= 40 ? 'bg-accent-1' : 'bg-danger';
                return (
                  <motion.div
                    key={i}
                    initial={{ opacity: 0, x: -20 }}
                    animate={{ opacity: 1, x: 0 }}
                    transition={{ delay: i * 0.06, duration: 0.3 }}
                    className="flex items-center gap-4 p-4 bg-white/5 rounded-xl border border-white/5 hover:bg-white/10 transition-colors"
                  >
                    <div className={`w-10 h-10 rounded-xl flex items-center justify-center text-sm font-bold shrink-0 ${q.type === 'assessment' ? 'bg-accent-1/20 text-accent-1' : 'bg-accent-2/20 text-accent-2'
                      }`}>
                      {q.type === 'assessment' ? <Shield className="w-5 h-5" /> : <Award className="w-5 h-5" />}
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="font-bold text-white truncate">{q.topic}</div>
                      <div className="flex items-center gap-3 mt-1">
                        <span className="text-xs text-gray-400">{format(new Date(q.date), 'dd MMM yyyy, hh:mm a')}</span>
                        {q.avgTime > 0 && <span className="text-xs text-gray-500 flex items-center gap-1"><Timer className="w-3 h-3" />{q.avgTime}s/q</span>}
                      </div>
                    </div>
                    <div className="flex items-center gap-3 shrink-0">
                      <div className="text-right">
                        <div className="font-bold text-lg">{q.score}/{q.total}</div>
                        <div className={`text-xs font-medium ${pct >= 70 ? 'text-success' : pct >= 40 ? 'text-accent-1' : 'text-danger'}`}>{pct}%</div>
                      </div>
                      <div className="w-20 h-2 bg-white/10 rounded-full overflow-hidden">
                        <motion.div
                          initial={{ width: 0 }}
                          animate={{ width: `${pct}%` }}
                          transition={{ duration: 0.8, ease: 'easeOut', delay: i * 0.06 + 0.2 }}
                          className={`h-full rounded-full ${barColor}`}
                        />
                      </div>
                    </div>
                  </motion.div>
                );
              })}
            </div>
          )}
        </motion.div>

        <motion.div variants={fadeUp} className="glass-card p-8 rounded-3xl bg-gradient-to-br from-white/5 to-accent-1/10 border-accent-1/20">
          <h3 className="text-xl font-bold mb-2 flex items-center gap-2"><Award className="text-accent-1" /> Pace Indicator</h3>
          <p className="text-gray-300 mb-6">Based on your current velocity, you are on track.</p>
          <div className="w-full bg-black/50 h-4 rounded-full overflow-hidden mb-2">
            <div className="bg-gradient-to-r from-accent-1 to-accent-2 h-full" style={{ width: `${Math.min(progress.overall_completion, 100)}%` }} />
          </div>
          <div className="flex justify-between text-xs text-gray-400 font-medium">
            <span>Start</span>
            <span>Target: {differenceInWeeks(dateRange?.to || new Date(), dateRange?.from || new Date())} Weeks</span>
          </div>
        </motion.div>
      </motion.div>
    );
  };

  // Loading overlay for topic quiz generation
  const renderLoadingOverlay = () => (
    <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }}
      className="fixed inset-0 z-[90] flex items-center justify-center bg-black/70 backdrop-blur-sm">
      <div className="glass-card p-10 rounded-3xl text-center">
        <div className="w-16 h-16 border-4 border-accent-2/30 border-t-accent-2 rounded-full animate-spin mx-auto mb-6" />
        <h3 className="text-xl font-bold mb-2">Generating Mastery Quiz</h3>
        <p className="text-gray-400 text-sm">AI is creating 15 questions to test your understanding...</p>
      </div>
    </motion.div>
  );

  return (
    <div className={`min-h-screen text-white selection:bg-accent-1/30 relative ${isColorful ? 'colorful-active' : ''}`}>
      <BackgroundGradientAnimation isColorful={isColorful}>
        <style dangerouslySetInnerHTML={{
          __html: `
          .colorful-active .glass-card {
            background: rgba(255, 255, 255, 0.1) !important;
            border-color: rgba(255, 255, 255, 0.2) !important;
            backdrop-filter: blur(20px) !important;
            box-shadow: 0 8px 32px 0 rgba(0, 0, 0, 0.2) !important;
          }
          .colorful-active .text-gray-400, .colorful-active .text-gray-500, .colorful-active .text-gray-300 {
            color: rgba(255, 255, 255, 0.8) !important;
            font-weight: 500 !important;
          }
          .colorful-active button:not(.bg-white) {
             background: rgba(255, 255, 255, 0.1) !important;
             border: 1px solid rgba(255, 255, 255, 0.2) !important;
             color: #ffffff !important;
          }
          .colorful-active button:not(.bg-white):hover {
             background: rgba(255, 255, 255, 0.2) !important;
          }
          .colorful-active h1, .colorful-active h2, .colorful-active h3, .colorful-active h4 {
             color: #ffffff !important;
             text-shadow: 0 2px 10px rgba(0,0,0,0.3);
          }
          .colorful-active .bg-white\\/10, .colorful-active .bg-white\\/5 {
             background: rgba(255, 255, 255, 0.15) !important;
          }
          .colorful-active {
             background: transparent;
          }
        `}} />

        {/* Unified Top Header: Floating Edition */}
        <motion.header
          initial={{ y: -100, opacity: 0 }}
          animate={{ y: 0, opacity: 1 }}
          transition={{ duration: 0.8, ease: [0.16, 1, 0.3, 1] }}
          className="fixed top-6 inset-x-6 z-[60] px-6 py-4 flex items-center justify-between glass-card border border-white/10 rounded-3xl bg-[#09090b]/40 backdrop-blur-xl max-w-7xl mx-auto shadow-[0_20px_50px_rgba(0,0,0,0.5)]"
        >
          {/* Left: Brand with Back/Forward */}
          <div className="flex items-center gap-2">
            <div className="flex items-center mr-2">
              <button onClick={goBack} disabled={historyStack.length <= 1} className={`p-1.5 rounded-full transition-colors ${historyStack.length > 1 ? 'hover:bg-white/10 text-white' : 'text-gray-600 cursor-not-allowed'}`}>
                <ArrowLeft className="w-5 h-5 pointer-events-none" />
              </button>
              <button onClick={goForward} disabled={forwardStack.length === 0} className={`p-1.5 rounded-full transition-colors ${forwardStack.length > 0 ? 'hover:bg-white/10 text-white' : 'text-gray-600 cursor-not-allowed'}`}>
                <ArrowRight className="w-5 h-5 pointer-events-none" />
              </button>
            </div>
            <div
              className="flex items-center gap-3 cursor-pointer group"
              onClick={() => setCurrentScreen('landing')}
            >
              <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-accent-1 to-accent-2 flex items-center justify-center shadow-[0_0_15px_rgba(79,142,255,0.4)] group-hover:scale-105 transition-transform">
                <Brain className="w-6 h-6 text-white" />
              </div>
              <span className="font-bold text-xl tracking-tight hidden sm:block">Neural<span className="text-accent-1">Path</span></span>
            </div>
          </div>

          {/* Center: Navigation */}
          <nav className="hidden md:flex items-center gap-8 absolute left-1/2 -translate-x-1/2">
            <button onClick={() => setShowAbout(true)} className="text-gray-300 hover:text-white transition-colors text-sm font-medium relative group">
              About
              <span className="absolute -bottom-1 left-0 w-0 h-0.5 bg-accent-1 transition-all group-hover:w-full"></span>
            </button>
            <button onClick={() => setShowGuide(true)} className="text-gray-300 hover:text-white transition-colors text-sm font-medium relative group">
              Guide
              <span className="absolute -bottom-1 left-0 w-0 h-0.5 bg-accent-1 transition-all group-hover:w-full"></span>
            </button>
            <button onClick={() => setShowFeatures(true)} className="text-gray-300 hover:text-white transition-colors text-sm font-medium relative group">
              Features
              <span className="absolute -bottom-1 left-0 w-0 h-0.5 bg-accent-1 transition-all group-hover:w-full"></span>
            </button>
            <button onClick={() => setShowContact(true)} className="text-gray-300 hover:text-white transition-colors text-sm font-medium relative group">
              Contact
              <span className="absolute -bottom-1 left-0 w-0 h-0.5 bg-accent-1 transition-all group-hover:w-full"></span>
            </button>
          </nav>

          {/* Right: CTA & Settings */}
          <div className="flex items-center gap-4">
            <button onClick={() => { setIsColorful(!isColorful); }} className="p-2 rounded-full bg-white/5 hover:bg-white/10 transition-all text-white border border-white/10" title="Toggle Theme">
              <Star className={`w-5 h-5 ${isColorful ? 'text-yellow-400 fill-yellow-400' : 'text-gray-400'}`} />
            </button>

            {!currentUser ? (
              <button onClick={() => setCurrentScreen('login')} className="px-6 py-2.5 rounded-full bg-accent-1 text-black font-bold text-sm hover:scale-105 hover:bg-white transition-all shadow-[0_0_20px_rgba(79,142,255,0.3)]">
                Get Started
              </button>
            ) : (
              <div className="relative">
                <button
                  onClick={() => setShowSettings(!showSettings)}
                  className="flex items-center gap-2 p-1.5 pr-4 rounded-full bg-white/5 hover:bg-white/10 transition-all text-white border border-white/10"
                >
                  <div className="w-8 h-8 rounded-full bg-accent-2 flex items-center justify-center text-xs font-bold text-black">
                    {currentUser.email ? currentUser.email[0].toUpperCase() : 'U'}
                  </div>
                  <span className="text-sm font-bold hidden sm:block">Profile</span>
                </button>

                <AnimatePresence>
                  {showSettings && (
                    <motion.div
                      initial={{ opacity: 0, y: 10, scale: 0.95 }}
                      animate={{ opacity: 1, y: 0, scale: 1 }}
                      exit={{ opacity: 0, y: 10, scale: 0.95 }}
                      className="absolute right-0 top-full mt-2 w-48 flex flex-col gap-1 p-2 bg-[#18181b] backdrop-blur-xl border border-white/10 rounded-2xl shadow-2xl"
                    >
                      <div className="px-3 py-2 text-xs text-gray-400 border-b border-white/5 mb-1 truncate">
                        {currentUser.email}
                      </div>
                      <button onClick={() => { setShowSettings(false); setCurrentScreen('landing'); }} className="px-3 py-2 rounded-lg hover:bg-white/5 transition-all text-sm font-medium text-left">
                        Dashboard
                      </button>
                      <button onClick={() => { signOut(auth); setCurrentScreen('landing'); setShowSettings(false); }} className="px-3 py-2 rounded-lg hover:bg-danger/10 hover:text-danger text-gray-300 transition-all text-sm font-medium w-full text-left">
                        Sign Out
                      </button>
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>
            )}
          </div>
        </motion.header>

        <div className="pt-24 relative z-10 min-h-[calc(100vh-6rem)]">
          <AnimatePresence mode="wait">
            {currentScreen === 'login' && <motion.div key="login"><AnimatedCharactersLoginPage onLoginSuccess={() => setCurrentScreen('goal')} /></motion.div>}
            {currentScreen === 'landing' && <motion.div key="landing">{renderLanding()}</motion.div>}
            {currentScreen === 'goal' && <motion.div key="goal">{renderGoalSetting()}</motion.div>}
            {currentScreen === 'fullscreen-gate' && <motion.div key="fs-gate"><FullscreenGate onEnter={handleFullscreenEntered} /></motion.div>}
            {currentScreen === 'quiz' && (
              <motion.div key="quiz">
                <QuizScreen
                  questions={activeQuestions}
                  setAssessment={(a) => {
                    setQuizSecurityEnabled(false);
                    setAssessment(a);
                    setQuizHistory(prev => [...prev, {
                      topic: 'Skill Assessment',
                      score: Math.round(a.totalScore * activeQuestions.length / 100),
                      total: activeQuestions.length,
                      avgTime: a.avgTimePerQuestion || 0,
                      date: new Date().toISOString(),
                      type: 'assessment' as const,
                    }]);
                  }}
                  setCurrentScreen={setCurrentScreen}
                  onSecurityBreach={securityBreached}
                  securityBreached={securityBreached}
                />
              </motion.div>
            )}
            {currentScreen === 'analysis' && <motion.div key="analysis">{renderAnalysis()}</motion.div>}
            {currentScreen === 'path' && <motion.div key="path">{renderPath()}</motion.div>}
            {currentScreen === 'focus' && activeTopic && (
              <motion.div key="focus">
                <FocusScreen
                  activeTopic={activeTopic}
                  setActiveTopic={setActiveTopic}
                  setProgress={setProgress}
                  setCurrentScreen={setCurrentScreen}
                  onMarkCompleted={handleMarkCompleted}
                  savedTime={focusedTopicTimes[activeTopic.course_id]}
                  onTimeUpdate={(id, time) => setFocusedTopicTimes(prev => ({ ...prev, [id]: time }))}
                />
              </motion.div>
            )}
            {currentScreen === 'topic-quiz' && topicBeingTested && (
              <motion.div key="topic-quiz">
                <TopicQuizScreen questions={topicQuizQuestions} topicTitle={topicBeingTested.title} onComplete={handleTopicQuizComplete} />
              </motion.div>
            )}
            {currentScreen === 'topic-result' && <motion.div key="topic-result">{renderTopicResult()}</motion.div>}
            {currentScreen === 'progress' && <motion.div key="progress">{renderProgress()}</motion.div>}
          </AnimatePresence>
        </div>

        {/* Security Breach Modal — shown on any quiz screen when breach is detected */}
        {securityBreached && (currentScreen === 'quiz' || currentScreen === 'topic-quiz') && (
          <SecurityBreachModal onRetake={handleRetakeQuiz} />
        )}

        {/* Loading Overlay */}
        {isGeneratingTopicQuiz && renderLoadingOverlay()}

        {/* About Modal */}
        <AnimatePresence>
          {showAbout && (
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm"
            >
              <motion.div
                initial={{ scale: 0.9, opacity: 0, y: 20 }}
                animate={{ scale: 1, opacity: 1, y: 0 }}
                exit={{ scale: 0.9, opacity: 0, y: 20 }}
                className="bg-[#12121a] glass-card p-10 rounded-3xl max-w-lg w-full relative shadow-2xl overflow-hidden border border-white/10"
              >
                <button
                  onClick={() => setShowAbout(false)}
                  className="absolute top-6 right-6 p-2 rounded-full bg-white/5 hover:bg-white/10 transition-colors"
                >
                  <X className="w-5 h-5 text-gray-400 hover:text-white" />
                </button>
                <div className="w-16 h-16 rounded-2xl bg-gradient-to-br from-accent-1 to-accent-2 flex items-center justify-center mx-auto mb-6 shadow-lg">
                  <Brain className="w-8 h-8 text-white" />
                </div>
                <h2 className="text-3xl font-bold mb-2 text-center">NeuralPath</h2>
                <div className="text-center text-sm font-bold text-accent-1 mb-8 uppercase tracking-widest">Version 1.0</div>
                <p className="text-gray-300 mb-6 text-center leading-relaxed">
                  An AI-powered learning path generator designed to create personalized, adaptive study schedules for competitive exams. Built to help you master your goals.
                </p>
                <div className="flex gap-4 justify-center">
                  <button onClick={() => setShowAbout(false)} className="px-6 py-3 rounded-full bg-white text-black font-bold hover:bg-gray-200 transition-colors w-full">
                    Close
                  </button>
                </div>
              </motion.div>
            </motion.div>
          )}
        </AnimatePresence>

        {/* Guide Modal */}
        <AnimatePresence>
          {showGuide && (
            <motion.div
              initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
              className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm"
            >
              <motion.div
                initial={{ scale: 0.9, opacity: 0, y: 20 }} animate={{ scale: 1, opacity: 1, y: 0 }} exit={{ scale: 0.9, opacity: 0, y: 20 }}
                className="bg-[#12121a] glass-card p-10 rounded-3xl max-w-lg w-full relative shadow-2xl overflow-hidden border border-white/10"
              >
                <button onClick={() => setShowGuide(false)} className="absolute top-6 right-6 p-2 rounded-full bg-white/5 hover:bg-white/10 transition-colors">
                  <X className="w-5 h-5 text-gray-400 hover:text-white" />
                </button>
                <div className="w-16 h-16 rounded-2xl bg-gradient-to-br from-accent-1 to-accent-2 flex items-center justify-center mx-auto mb-6 shadow-lg">
                  <BookOpen className="w-8 h-8 text-white" />
                </div>
                <h2 className="text-3xl font-bold mb-6 text-center">Quick Guide</h2>
                <ul className="text-gray-300 space-y-4 mb-8 text-sm">
                  <li className="flex gap-3"><span className="text-accent-1 font-bold">1.</span> Set your goal to generate a personalized timeline.</li>
                  <li className="flex gap-3"><span className="text-accent-1 font-bold">2.</span> Take the skill assessment to determine your starting knowledge level.</li>
                  <li className="flex gap-3"><span className="text-accent-1 font-bold">3.</span> Follow the dynamic AI-generated path week by week.</li>
                  <li className="flex gap-3"><span className="text-accent-1 font-bold">4.</span> Pass Topic Mastery quizzes to build your streak and stay on track!</li>
                </ul>
                <button onClick={() => setShowGuide(false)} className="px-6 py-3 rounded-full bg-white text-black font-bold hover:bg-gray-200 transition-colors w-full">Got It</button>
              </motion.div>
            </motion.div>
          )}
        </AnimatePresence>

        {/* Features Modal */}
        <AnimatePresence>
          {showFeatures && (
            <motion.div
              initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
              className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm"
            >
              <motion.div
                initial={{ scale: 0.9, opacity: 0, y: 20 }} animate={{ scale: 1, opacity: 1, y: 0 }} exit={{ scale: 0.9, opacity: 0, y: 20 }}
                className="bg-[#12121a] glass-card p-10 rounded-3xl max-w-lg w-full relative shadow-2xl overflow-hidden border border-white/10"
              >
                <button onClick={() => setShowFeatures(false)} className="absolute top-6 right-6 p-2 rounded-full bg-white/5 hover:bg-white/10 transition-colors">
                  <X className="w-5 h-5 text-gray-400 hover:text-white" />
                </button>
                <div className="w-16 h-16 rounded-2xl bg-gradient-to-br from-accent-1 to-accent-2 flex items-center justify-center mx-auto mb-6 shadow-lg">
                  <Sparkles className="w-8 h-8 text-white" />
                </div>
                <h2 className="text-3xl font-bold mb-6 text-center">Platform Features</h2>
                <div className="space-y-4 mb-8">
                  <div className="p-4 bg-white/5 rounded-xl border border-white/5"><div className="font-bold text-accent-1 mb-1">AI Interactive Tutor</div><div className="text-sm text-gray-400">Ask the AI questions anywhere to deeply understand complex topics.</div></div>
                  <div className="p-4 bg-white/5 rounded-xl border border-white/5"><div className="font-bold text-accent-2 mb-1">Focus Mode</div><div className="text-sm text-gray-400">Stay concentrated with built-in topic timers directly in paths.</div></div>
                  <div className="p-4 bg-white/5 rounded-xl border border-white/5"><div className="font-bold text-success mb-1">Secure Assessments</div><div className="text-sm text-gray-400">Fullscreen enforcement and real-time security tracking during quizzes.</div></div>
                </div>
                <button onClick={() => setShowFeatures(false)} className="px-6 py-3 rounded-full bg-white text-black font-bold hover:bg-gray-200 transition-colors w-full">Awesome</button>
              </motion.div>
            </motion.div>
          )}
        </AnimatePresence>

        {/* Contact Modal */}
        <AnimatePresence>
          {showContact && (
            <motion.div
              initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
              className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm"
            >
              <motion.div
                initial={{ scale: 0.9, opacity: 0, y: 20 }} animate={{ scale: 1, opacity: 1, y: 0 }} exit={{ scale: 0.9, opacity: 0, y: 20 }}
                className="bg-[#12121a] glass-card p-10 rounded-3xl max-w-lg w-full relative shadow-2xl overflow-hidden border border-white/10"
              >
                <button onClick={() => setShowContact(false)} className="absolute top-6 right-6 p-2 rounded-full bg-white/5 hover:bg-white/10 transition-colors">
                  <X className="w-5 h-5 text-gray-400 hover:text-white" />
                </button>
                <h2 className="text-3xl font-bold mb-2">Get in Touch</h2>
                <p className="text-gray-400 mb-4 text-sm">Have a question? Email us at <span className="text-accent-1 font-bold">123@gmail.com</span></p>
                <form className="space-y-4" onSubmit={(e) => { e.preventDefault(); setShowContact(false); }}>
                  <input type="text" placeholder="Your Name" defaultValue="demo" className="w-full bg-white/5 border border-white/10 rounded-xl px-4 py-3 outline-none focus:border-accent-1 transition-colors" required />
                  <input type="email" placeholder="Your Email" defaultValue="demo@example.com" className="w-full bg-white/5 border border-white/10 rounded-xl px-4 py-3 outline-none focus:border-accent-1 transition-colors" required />
                  <textarea placeholder="Your Message" defaultValue="This is a demo message" rows={4} className="w-full bg-white/5 border border-white/10 rounded-xl px-4 py-3 outline-none focus:border-accent-1 transition-colors resize-none" required></textarea>
                  <button type="submit" className="w-full py-3 rounded-xl bg-accent-1 text-black font-bold hover:bg-white transition-colors">Send Message</button>
                </form>
              </motion.div>
            </motion.div>
          )}
        </AnimatePresence>

        {/* AI Chat Modal */}
        <AnimatePresence>
          {showAIChat && (
            <AnimatedAIChat
              onClose={() => setShowAIChat(false)}
              onSendMessage={handleAIChatAction}
            />
          )}
        </AnimatePresence>
      </BackgroundGradientAnimation>
    </div>
  );
}

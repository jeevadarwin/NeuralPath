import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { Brain, Target, Activity, BookOpen, ChevronRight, Play, CheckCircle2, Clock, Award, Flame, X, ArrowRight, Star, AlertCircle, BarChart2 } from 'lucide-react';
import { COURSE_DATASET, GOAL_TOPIC_MAP, QUESTION_BANK } from './data';
import { AssessmentResult, LearningPath, ProgressData, PathTopic, Explanation, AIContent, AIQuiz } from './types';
import { generateLearningPath, generateLearningPathAI, replanPath } from './engine';
import { generateLessonContent, generateTopicQuiz } from './ai';

type Screen = 'landing' | 'goal' | 'quiz' | 'analysis' | 'path' | 'progress' | 'focus';

function QuizScreen({ setAssessment, setCurrentScreen }: { setAssessment: (a: AssessmentResult) => void, setCurrentScreen: (s: Screen) => void }) {
  const [currentQ, setCurrentQ] = useState(0);
  const [score, setScore] = useState(0);
  const [topicScores, setTopicScores] = useState<Record<string, { total: number, correct: number }>>({});

  const handleAnswer = (selectedIndex: number) => {
    const q = QUESTION_BANK[currentQ];
    const isCorrect = selectedIndex === q.correctAnswer;
    
    if (isCorrect) setScore(s => s + 10);
    
    setTopicScores(prev => {
      const current = prev[q.topic] || { total: 0, correct: 0 };
      return {
        ...prev,
        [q.topic]: { total: current.total + 1, correct: current.correct + (isCorrect ? 1 : 0) }
      };
    });

    if (currentQ < QUESTION_BANK.length - 1) {
      setCurrentQ(c => c + 1);
    } else {
      const finalScore = score + (isCorrect ? 10 : 0);
      const level = finalScore < 30 ? 'beginner' : finalScore < 60 ? 'intermediate' : finalScore < 80 ? 'advanced' : 'expert';
      
      const finalTopicScores: Record<string, number> = {};
      const strengths: string[] = [];
      const weaknesses: string[] = [];
      
      Object.entries(topicScores).forEach(([topic, stats]: [string, any]) => {
        const pct = (stats.correct / stats.total) * 100;
        finalTopicScores[topic] = pct;
        if (pct >= 65) strengths.push(topic);
        if (pct < 50) weaknesses.push(topic);
      });

      const result: AssessmentResult = {
        totalScore: finalScore,
        level,
        topicScores: finalTopicScores,
        strengths,
        weaknesses,
        readyTopics: strengths,
        needsFoundation: weaknesses,
        recommendedLevel: level,
        completedAt: new Date().toISOString()
      };
      
      setAssessment(result);
      setCurrentScreen('analysis');
    }
  };

  const q = QUESTION_BANK[currentQ];

  return (
    <motion.div 
      initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
      className="min-h-screen flex flex-col items-center justify-center p-6"
    >
      <div className="max-w-2xl w-full">
        <div className="flex justify-between items-center mb-8">
          <span className="text-gray-400 font-medium">Question {currentQ + 1} of {QUESTION_BANK.length}</span>
          <span className="text-accent-1 font-bold">Score: {score}</span>
        </div>
        
        <div className="w-full bg-white/10 h-2 rounded-full mb-12 overflow-hidden">
          <div className="bg-accent-1 h-full transition-all duration-300" style={{ width: `${((currentQ) / QUESTION_BANK.length) * 100}%` }} />
        </div>

        <div className="glass-card p-8 rounded-3xl">
          <div className="inline-block px-3 py-1 rounded-full bg-white/10 text-xs font-semibold text-gray-300 mb-4">
            {q.topic} • {q.difficulty}
          </div>
          <h2 className="text-2xl font-medium mb-8 leading-relaxed">{q.text}</h2>
          
          <div className="space-y-3">
            {q.options.map((opt, i) => (
              <button
                key={i}
                onClick={() => handleAnswer(i)}
                className="w-full text-left p-4 rounded-xl bg-white/5 border border-white/10 hover:bg-white/10 hover:border-accent-1/50 transition-all font-medium"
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

function FocusScreen({ 
  activeTopic, 
  setActiveTopic, 
  setProgress, 
  setCurrentScreen,
  path,
  setPath,
  assessment
}: { 
  activeTopic: PathTopic, 
  setActiveTopic: (t: PathTopic | null) => void, 
  setProgress: React.Dispatch<React.SetStateAction<ProgressData>>, 
  setCurrentScreen: (s: Screen) => void,
  path: LearningPath,
  setPath: (p: LearningPath) => void,
  assessment: AssessmentResult
}) {
  const [timeLeft, setTimeLeft] = useState(25 * 60);
  const [isActive, setIsActive] = useState(false);
  const [lesson, setLesson] = useState<AIContent | null>(null);
  const [quiz, setQuiz] = useState<AIQuiz | null>(null);
  const [quizState, setQuizState] = useState<{ active: boolean, currentQ: number, score: number, finished: boolean }>({
    active: false,
    currentQ: 0,
    score: 0,
    finished: false
  });

  useEffect(() => {
    async function loadLesson() {
      try {
        const content = await generateLessonContent(activeTopic.topic, activeTopic.title);
        setLesson(content);
      } catch (e) {
        console.error("Lesson generation failed", e);
      }
    }
    loadLesson();
  }, [activeTopic]);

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

  const startQuiz = async () => {
    setQuizState(s => ({ ...s, active: true }));
    try {
      const q = await generateTopicQuiz(activeTopic.topic);
      setQuiz(q);
    } catch (e) {
      console.error("Quiz generation failed", e);
    }
  };

  const handleQuizAnswer = async (index: number) => {
    if (!quiz) return;
    const isCorrect = index === quiz.questions[quizState.currentQ].correctIndex;
    const newScore = quizState.score + (isCorrect ? 1 : 0);

    if (quizState.currentQ < quiz.questions.length - 1) {
      setQuizState(s => ({ ...s, currentQ: s.currentQ + 1, score: newScore }));
    } else {
      const finalScorePct = (newScore / quiz.questions.length) * 100;
      setQuizState(s => ({ ...s, score: newScore, finished: true }));

      if (finalScorePct < 70) {
        const newPath = await replanPath(path, activeTopic, assessment);
        setPath(newPath);
      } else {
        setProgress(p => ({
          ...p,
          total_topics_done: p.total_topics_done + 1,
          total_hours_spent: p.total_hours_spent + activeTopic.duration_hrs,
          overall_completion: Math.round(((p.total_topics_done + 1) / p.total_topics) * 100),
          streak_days: Math.max(p.streak_days, 1)
        }));
      }
    }
  };

  return (
    <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="min-h-screen flex flex-col items-center justify-center p-6 bg-[#0a0a0f]">
      {!quizState.active ? (
        <div className="max-w-4xl w-full grid grid-cols-1 lg:grid-cols-2 gap-8">
          <div className="glass-card p-10 rounded-3xl text-center relative overflow-hidden flex flex-col justify-center">
            <div className="absolute top-0 left-0 w-full h-1 bg-white/10">
              <div className="h-full bg-accent-1" style={{ width: `${100 - (timeLeft / (25 * 60)) * 100}%` }} />
            </div>
            
            <span className="inline-block px-3 py-1 rounded-full bg-white/10 text-xs font-semibold text-gray-300 mb-6">Focus Timer</span>
            <h2 className="text-3xl font-bold mb-2">{activeTopic.title}</h2>
            <p className="text-gray-400 mb-12">{activeTopic.provider}</p>

            <div className="text-8xl font-display font-bold mb-12 tracking-tighter tabular-nums text-white">
              {mins.toString().padStart(2, '0')}:{secs.toString().padStart(2, '0')}
            </div>

            <div className="flex justify-center gap-4">
              <button 
                onClick={() => setIsActive(!isActive)}
                className="px-8 py-4 rounded-full bg-white/10 hover:bg-white/20 font-bold transition-colors border border-white/10"
              >
                {isActive ? 'Pause' : 'Start Timer'}
              </button>
              <button 
                onClick={startQuiz}
                className="px-8 py-4 rounded-full bg-accent-1 text-white font-bold hover:bg-blue-500 transition-colors flex items-center gap-2 shadow-lg shadow-blue-500/20"
              >
                <ChevronRight className="w-5 h-5"/> Finished? Take Quiz
              </button>
            </div>
            
            <button onClick={() => setCurrentScreen('path')} className="mt-8 text-sm text-gray-500 hover:text-white transition-colors">
              Exit Focus Mode
            </button>
          </div>

          <div className="glass-card p-10 rounded-3xl border-l-4 border-l-accent-1 overflow-y-auto max-h-[80vh]">
            <h3 className="text-xl font-bold mb-6 flex items-center gap-3"><Brain className="text-accent-1"/> AI Tutor Lesson</h3>
            {!lesson ? (
              <div className="space-y-4 animate-pulse">
                <div className="h-4 bg-white/5 rounded w-3/4"></div>
                <div className="h-20 bg-white/5 rounded w-full"></div>
                <div className="h-4 bg-white/5 rounded w-1/2"></div>
              </div>
            ) : (
              <div className="prose prose-invert">
                <p className="text-gray-300 leading-relaxed mb-6 italic">"{lesson.summary}"</p>
                <div className="mb-8">
                  <h4 className="text-sm font-bold text-accent-1 uppercase tracking-wider mb-3">Key Concepts</h4>
                  <div className="flex flex-wrap gap-2">
                    {lesson.key_concepts.map((c, i) => (
                      <span key={i} className="px-3 py-1 bg-white/5 rounded-lg text-xs border border-white/5">{c}</span>
                    ))}
                  </div>
                </div>
                <div className="text-gray-400 text-sm leading-relaxed whitespace-pre-wrap mb-8">
                  {lesson.lesson_body}
                </div>
                <div className="p-4 bg-accent-1/10 rounded-xl border border-accent-1/20 flex items-start gap-3">
                  <Star className="w-5 h-5 text-accent-1 shrink-0 mt-1"/>
                  <p className="text-xs text-accent-1 font-medium italic">{lesson.external_resource_tip}</p>
                </div>
              </div>
            )}
          </div>
        </div>
      ) : (
        <div className="max-w-2xl w-full glass-card p-10 rounded-3xl">
           {!quiz ? (
             <div className="text-center py-20">
               <div className="animate-spin w-10 h-10 border-4 border-accent-1 border-t-transparent rounded-full mx-auto mb-6"></div>
               <p className="text-gray-400">Groq is generating your adaptive quiz...</p>
             </div>
           ) : quizState.finished ? (
             <div className="text-center">
                <div className={`w-20 h-20 rounded-full mx-auto flex items-center justify-center mb-6 ${((quizState.score / quiz.questions.length) * 100) >= 70 ? 'bg-success/20 text-success' : 'bg-danger/20 text-danger'}`}>
                  {((quizState.score / quiz.questions.length) * 100) >= 70 ? <CheckCircle2 className="w-10 h-10"/> : <AlertCircle className="w-10 h-10"/>}
                </div>
                <h3 className="text-3xl font-bold mb-2">Quiz Results</h3>
                <p className="text-5xl font-bold mb-6">{Math.round((quizState.score / quiz.questions.length) * 100)}%</p>
                
                {((quizState.score / quiz.questions.length) * 100) < 70 ? (
                  <div className="bg-danger/10 border border-danger/20 p-6 rounded-2xl mb-8">
                    <p className="text-danger font-medium mb-2">Adaptive Re-planning Triggered</p>
                    <p className="text-sm text-gray-400">You scored below 70%. Gemini is recalculating your path and has added foundational material to ensure mastery.</p>
                  </div>
                ) : (
                  <p className="text-gray-400 mb-8">Great job! You've mastered this topic and are on track.</p>
                )}
                
                <button 
                  onClick={() => setCurrentScreen('path')}
                  className="px-8 py-4 rounded-full bg-white text-black font-bold hover:bg-gray-200 transition-colors"
                >
                  Return to Path
                </button>
             </div>
           ) : (
             <div>
                <div className="flex justify-between items-center mb-8">
                  <span className="text-sm font-medium text-gray-500">Question {quizState.currentQ + 1} of {quiz.questions.length}</span>
                  <div className="h-1 bg-white/10 flex-1 mx-4 rounded-full overflow-hidden">
                    <div className="h-full bg-accent-1" style={{ width: `${((quizState.currentQ + 1) / quiz.questions.length) * 100}%` }} />
                  </div>
                </div>
                <h3 className="text-2xl font-bold mb-8">{quiz.questions[quizState.currentQ].question}</h3>
                <div className="space-y-3">
                  {quiz.questions[quizState.currentQ].options.map((opt, i) => (
                    <button 
                      key={i}
                      onClick={() => handleQuizAnswer(i)}
                      className="w-full text-left p-5 rounded-2xl bg-white/5 border border-white/10 hover:border-accent-1/50 hover:bg-white/10 transition-all font-medium"
                    >
                      {opt}
                    </button>
                  ))}
                </div>
             </div>
           )}
        </div>
      )}
    </motion.div>
  );
}

function LandingScreen({ setCurrentScreen }: { setCurrentScreen: (s: Screen) => void }) {
  return (
    <motion.div 
      initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -20 }}
      className="min-h-screen flex flex-col items-center justify-center p-6 text-center"
    >
      <div className="w-24 h-24 rounded-full bg-accent-1/20 flex items-center justify-center mb-8 shadow-[0_0_50px_rgba(79,142,255,0.3)]">
        <Brain className="w-12 h-12 text-accent-1" />
      </div>
      <h1 className="text-5xl md:text-7xl font-bold mb-6 tracking-tight">
        Neural<span className="text-accent-1">Path</span>
      </h1>
      <p className="text-xl text-gray-400 max-w-2xl mb-12">
        AI-personalized learning paths that adapt to your skills, goals, and pace. Stop guessing what to learn next.
      </p>
      <button 
        onClick={() => setCurrentScreen('goal')}
        className="bg-accent-1 hover:bg-blue-500 text-white px-8 py-4 rounded-full font-semibold text-lg flex items-center gap-2 transition-all hover:scale-105"
      >
        Start Journey <ArrowRight className="w-5 h-5" />
      </button>
      
      <div className="mt-24 grid grid-cols-1 md:grid-cols-3 gap-6 max-w-4xl w-full">
        {[
          { icon: Target, title: "Goal-Driven", desc: "Paths tailored to your specific objective" },
          { icon: Activity, title: "Adaptive", desc: "Adjusts dynamically as you learn" },
          { icon: BookOpen, title: "Curated", desc: "Only the highest quality resources" }
        ].map((f, i) => (
          <div key={i} className="glass-card p-6 rounded-2xl flex flex-col items-center text-center">
            <f.icon className="w-8 h-8 text-accent-2 mb-4" />
            <h3 className="text-lg font-bold mb-2">{f.title}</h3>
            <p className="text-sm text-gray-400">{f.desc}</p>
          </div>
        ))}
      </div>
    </motion.div>
  );
}

function GoalScreen({ goal, setGoal, timeline, setTimeline, dailyHours, setDailyHours, setCurrentScreen }: { goal: string, setGoal: (g: string) => void, timeline: number, setTimeline: (t: number) => void, dailyHours: number, setDailyHours: (h: number) => void, setCurrentScreen: (s: Screen) => void }) {
  return (
    <motion.div 
      initial={{ opacity: 0, x: 20 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -20 }}
      className="min-h-screen flex flex-col items-center justify-center p-6"
    >
      <div className="max-w-xl w-full glass-card p-8 rounded-3xl">
        <h2 className="text-3xl font-bold mb-8 text-center">Set Your Goal</h2>
        
        <div className="mb-6">
          <label className="block text-sm font-medium text-gray-400 mb-2">What are you preparing for?</label>
          <div className="flex flex-wrap gap-3">
            {Object.keys(GOAL_TOPIC_MAP).map(g => (
              <button 
                key={g}
                onClick={() => setGoal(g)}
                className={`px-4 py-2 rounded-full text-sm font-medium transition-colors ${goal === g ? 'bg-accent-2 text-white' : 'bg-white/5 text-gray-300 hover:bg-white/10'}`}
              >
                {g}
              </button>
            ))}
          </div>
        </div>

        <div className="mb-6">
          <label className="block text-sm font-medium text-gray-400 mb-2">Timeline (Weeks): {timeline}</label>
          <input 
            type="range" min="4" max="24" value={timeline} onChange={e => setTimeline(parseInt(e.target.value))}
            className="w-full accent-accent-1"
          />
        </div>

        <div className="mb-10">
          <label className="block text-sm font-medium text-gray-400 mb-2">Daily Study Hours: {dailyHours}h</label>
          <input 
            type="range" min="1" max="8" step="0.5" value={dailyHours} onChange={e => setDailyHours(parseFloat(e.target.value))}
            className="w-full accent-accent-1"
          />
        </div>

        <button 
          onClick={() => setCurrentScreen('quiz')}
          className="w-full bg-white text-black px-6 py-4 rounded-xl font-bold text-lg flex items-center justify-center gap-2 hover:bg-gray-200 transition-colors"
        >
          Take Skill Assessment <ChevronRight className="w-5 h-5" />
        </button>
      </div>
    </motion.div>
  );
}

function AnalysisScreen({ assessment, goal, timeline, dailyHours, setPath, setProgress, setCurrentScreen, isGeneratingPath, setIsGeneratingPath }: { assessment: AssessmentResult, goal: string, timeline: number, dailyHours: number, setPath: (p: LearningPath) => void, setProgress: React.Dispatch<React.SetStateAction<ProgressData>>, setCurrentScreen: (s: Screen) => void, isGeneratingPath: boolean, setIsGeneratingPath: (b: boolean) => void }) {
  const generatePath = async () => {
    setIsGeneratingPath(true);
    try {
      const newPath = await generateLearningPathAI(goal, timeline, dailyHours, assessment);
      setPath(newPath);
      setProgress(p => ({ ...p, total_topics: newPath.weeks.reduce((acc, w) => acc + w.topics.length, 0) }));
      setCurrentScreen('path');
    } catch (e) {
      console.error("AI Generation failed, falling back", e);
      const fbPath = generateLearningPath(goal, timeline, dailyHours, assessment);
      setPath(fbPath);
      setCurrentScreen('path');
    } finally {
      setIsGeneratingPath(false);
    }
  };

  return (
    <motion.div 
      initial={{ opacity: 0, scale: 0.95 }} animate={{ opacity: 1, scale: 1 }}
      className="min-h-screen p-6 max-w-5xl mx-auto pt-20"
    >
      <div className="text-center mb-12">
        <div className="inline-flex items-center justify-center w-16 h-16 rounded-full bg-success/20 text-success mb-6">
          <CheckCircle2 className="w-8 h-8" />
        </div>
        <h2 className="text-4xl font-bold mb-4">Analysis Complete</h2>
        <p className="text-xl text-gray-400">We've mapped your knowledge profile.</p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mb-12">
        <div className="glass-card p-6 rounded-2xl md:col-span-1 flex flex-col justify-center items-center text-center">
          <div className="text-5xl font-bold text-accent-1 mb-2">{assessment.totalScore}%</div>
          <div className="text-gray-400 uppercase tracking-wider text-sm font-semibold mb-4">Overall Score</div>
          <div className="px-4 py-2 rounded-full bg-white/10 text-white font-medium capitalize">
            Level: {assessment.level}
          </div>
        </div>

        <div className="glass-card p-6 rounded-2xl md:col-span-2">
          <h3 className="text-lg font-bold mb-6 flex items-center gap-2"><BarChart2 className="w-5 h-5 text-accent-2"/> Topic Breakdown</h3>
          <div className="space-y-4">
            {Object.entries(assessment.topicScores).map(([topic, score]: [string, number]) => (
              <div key={topic}>
                <div className="flex justify-between text-sm mb-1">
                  <span>{topic}</span>
                  <span className="text-gray-400">{score}%</span>
                </div>
                <div className="w-full bg-white/5 h-2 rounded-full overflow-hidden">
                  <motion.div 
                    initial={{ width: 0 }} animate={{ width: `${score}%` }} transition={{ duration: 1, delay: 0.2 }}
                    className={`h-full ${score >= 65 ? 'bg-success' : score < 50 ? 'bg-danger' : 'bg-warning'}`}
                  />
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>

      <div className="glass-card p-6 rounded-2xl mb-12 border-l-4 border-l-accent-2">
        <p className="text-lg italic text-gray-300">
          "Your foundation in {assessment.strengths.join(' and ') || 'the basics'} is solid. 
          We'll focus heavily on {assessment.weaknesses.join(' and ') || 'advanced topics'} to ensure you're fully prepared for {goal}."
        </p>
      </div>

      <div className="text-center">
        <button 
          disabled={isGeneratingPath}
          onClick={generatePath}
          className="bg-white text-black px-8 py-4 rounded-full font-bold text-lg inline-flex items-center gap-2 hover:scale-105 transition-transform disabled:opacity-50"
        >
          {isGeneratingPath ? (
            <>
              <div className="animate-spin w-5 h-5 border-2 border-black border-t-transparent rounded-full"></div>
              Gemini is Thinking...
            </>
          ) : (
            <>
              Generate My Path <ArrowRight className="w-5 h-5" />
            </>
          )}
        </button>
      </div>
    </motion.div>
  );
}

function PathScreen({ path, setCurrentScreen, setActiveTopic, setExplainModal, explainModal }: { path: LearningPath, setCurrentScreen: (s: Screen) => void, setActiveTopic: (t: PathTopic) => void, setExplainModal: (e: Explanation | null) => void, explainModal: Explanation | null }) {
  return (
    <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="min-h-screen p-6 max-w-5xl mx-auto pt-12 pb-24">
      <div className="flex justify-between items-end mb-12">
        <div>
          <h2 className="text-4xl font-bold mb-2">Your Learning Path</h2>
          <p className="text-gray-400">Target: {path.goal} • {path.total_weeks} Weeks</p>
        </div>
        <button onClick={() => setCurrentScreen('progress')} className="px-4 py-2 bg-white/10 rounded-lg hover:bg-white/20 transition flex items-center gap-2">
          <Activity className="w-4 h-4"/> Dashboard
        </button>
      </div>

      <div className="space-y-12">
        {path.weeks.map((week, wIdx) => (
          <div key={wIdx} className="relative">
            <div className="flex items-center gap-4 mb-6">
              <div className="w-10 h-10 rounded-full bg-accent-1/20 text-accent-1 flex items-center justify-center font-bold">
                {week.week_number}
              </div>
              <h3 className="text-2xl font-bold">{week.theme}</h3>
              <div className="h-px bg-white/10 flex-1 ml-4" />
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pl-14">
              {week.topics.map((topic, tIdx) => (
                <div key={tIdx} className="glass-card p-5 rounded-xl hover:bg-white/5 transition-colors group">
                  <div className="flex justify-between items-start mb-3">
                    <span className="text-xs font-semibold text-accent-2 bg-accent-2/10 px-2 py-1 rounded">{topic.day_range}</span>
                    <span className="text-xs text-gray-400 flex items-center gap-1"><Clock className="w-3 h-3"/> {topic.duration_hrs}h</span>
                  </div>
                  <h4 className="text-lg font-bold mb-1 leading-tight">{topic.title}</h4>
                  <p className="text-sm text-gray-400 mb-4">{topic.provider} • {topic.type}</p>
                  
                  <div className="flex gap-2 mt-auto">
                    <button 
                      onClick={() => { setActiveTopic(topic); setCurrentScreen('focus'); }}
                      className="flex-1 bg-white text-black py-2 rounded-lg text-sm font-bold flex items-center justify-center gap-1 hover:bg-gray-200"
                    >
                      <Play className="w-4 h-4"/> Start
                    </button>
                    <button 
                      onClick={() => setExplainModal(topic.explanation)}
                      className="px-3 py-2 bg-white/10 rounded-lg text-sm hover:bg-white/20 transition tooltip-trigger"
                      title="Why was this recommended?"
                    >
                      <Brain className="w-4 h-4 text-accent-1"/>
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        ))}
      </div>

      <AnimatePresence>
        {explainModal && (
          <motion.div 
            initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm"
            onClick={() => setExplainModal(null)}
          >
            <motion.div 
              initial={{ scale: 0.95, y: 20 }} animate={{ scale: 1, y: 0 }} exit={{ scale: 0.95, y: 20 }}
              className="bg-[#12121a] border border-white/10 p-8 rounded-3xl max-w-lg w-full shadow-2xl"
              onClick={e => e.stopPropagation()}
            >
              <div className="flex justify-between items-center mb-6">
                <h3 className="text-2xl font-bold flex items-center gap-2"><Brain className="text-accent-1"/> Why this course?</h3>
                <button onClick={() => setExplainModal(null)} className="text-gray-400 hover:text-white"><X className="w-6 h-6"/></button>
              </div>
              
              <div className="space-y-4 mb-8">
                <div className="bg-white/5 p-4 rounded-xl border border-white/5">
                  <h4 className="text-sm font-bold text-accent-2 mb-1">Skill Gap</h4>
                  <p className="text-sm text-gray-300">{explainModal.skill_gap}</p>
                </div>
                <div className="bg-white/5 p-4 rounded-xl border border-white/5">
                  <h4 className="text-sm font-bold text-accent-1 mb-1">Goal Relevance</h4>
                  <p className="text-sm text-gray-300">{explainModal.goal_relevance}</p>
                </div>
                <div className="bg-white/5 p-4 rounded-xl border border-white/5">
                  <h4 className="text-sm font-bold text-success mb-1">Path Fit</h4>
                  <p className="text-sm text-gray-300">{explainModal.prerequisite_fit} {explainModal.timeline_fit}</p>
                </div>
              </div>

              <div className="border-t border-white/10 pt-6">
                <p className="italic text-gray-400 text-sm flex items-start gap-3">
                  <span className="text-2xl leading-none text-white/20">"</span>
                  {explainModal.ai_message}
                </p>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </motion.div>
  );
}

function ProgressScreen({ progress, timeline, setCurrentScreen }: { progress: ProgressData, timeline: number, setCurrentScreen: (s: Screen) => void }) {
  return (
    <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="min-h-screen p-6 max-w-5xl mx-auto pt-12">
      <div className="flex justify-between items-center mb-12">
        <h2 className="text-4xl font-bold">Dashboard</h2>
        <button onClick={() => setCurrentScreen('path')} className="px-4 py-2 bg-white/10 rounded-lg hover:bg-white/20 transition">
          Back to Path
        </button>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-4 gap-6 mb-8">
        <div className="glass-card p-6 rounded-2xl flex items-center gap-4">
          <div className="w-12 h-12 rounded-full bg-accent-1/20 flex items-center justify-center text-accent-1"><Target className="w-6 h-6"/></div>
          <div>
            <div className="text-2xl font-bold">{progress.overall_completion}%</div>
            <div className="text-xs text-gray-400 uppercase tracking-wider">Completion</div>
          </div>
        </div>
        <div className="glass-card p-6 rounded-2xl flex items-center gap-4">
          <div className="w-12 h-12 rounded-full bg-orange-500/20 flex items-center justify-center text-orange-500"><Flame className="w-6 h-6"/></div>
          <div>
            <div className="text-2xl font-bold">{progress.streak_days} Days</div>
            <div className="text-xs text-gray-400 uppercase tracking-wider">Current Streak</div>
          </div>
        </div>
        <div className="glass-card p-6 rounded-2xl flex items-center gap-4">
          <div className="w-12 h-12 rounded-full bg-accent-2/20 flex items-center justify-center text-accent-2"><Clock className="w-6 h-6"/></div>
          <div>
            <div className="text-2xl font-bold">{progress.total_hours_spent}h</div>
            <div className="text-xs text-gray-400 uppercase tracking-wider">Hours Spent</div>
          </div>
        </div>
        <div className="glass-card p-6 rounded-2xl flex items-center gap-4">
          <div className="w-12 h-12 rounded-full bg-success/20 flex items-center justify-center text-success"><CheckCircle2 className="w-6 h-6"/></div>
          <div>
            <div className="text-2xl font-bold">{progress.total_topics_done}/{progress.total_topics}</div>
            <div className="text-xs text-gray-400 uppercase tracking-wider">Topics Done</div>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        <div className="glass-card p-8 rounded-3xl">
          <h3 className="text-xl font-bold mb-6">Recent Activity</h3>
          {progress.total_topics_done === 0 ? (
            <p className="text-gray-400 italic">No topics completed yet. Start your first session!</p>
          ) : (
            <div className="space-y-4">
              <div className="flex items-center gap-4 p-4 bg-white/5 rounded-xl">
                <div className="w-2 h-2 rounded-full bg-success" />
                <div>
                  <div className="font-bold">Completed a topic</div>
                  <div className="text-sm text-gray-400">Just now</div>
                </div>
              </div>
            </div>
          )}
        </div>

        <div className="glass-card p-8 rounded-3xl bg-gradient-to-br from-white/5 to-accent-1/10 border-accent-1/20">
          <h3 className="text-xl font-bold mb-2 flex items-center gap-2"><Award className="text-accent-1"/> Pace Indicator</h3>
          <p className="text-gray-300 mb-6">Based on your current velocity, you are on track to hit your goal.</p>
          
          <div className="w-full bg-black/50 h-4 rounded-full overflow-hidden mb-2">
            <div className="bg-gradient-to-r from-accent-1 to-accent-2 h-full w-1/3" />
          </div>
          <div className="flex justify-between text-xs text-gray-400 font-medium">
            <span>Start</span>
            <span>Target: {timeline} Weeks</span>
          </div>
        </div>
      </div>
    </motion.div>
  );
}

export default function App() {
  const [currentScreen, setCurrentScreen] = useState<Screen>('landing');
  
  const [goal, setGoal] = useState('GATE');
  const [timeline, setTimeline] = useState(12);
  const [dailyHours, setDailyHours] = useState(3);
  
  const [assessment, setAssessment] = useState<AssessmentResult | null>(null);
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
    percentile_rank: 0
  });

  const [activeTopic, setActiveTopic] = useState<PathTopic | null>(null);
  const [explainModal, setExplainModal] = useState<Explanation | null>(null);
  const [isGeneratingPath, setIsGeneratingPath] = useState(false);

  return (
    <div className="min-h-screen text-white selection:bg-accent-1/30">
      <AnimatePresence mode="wait">
        {currentScreen === 'landing' && (
          <motion.div key="landing">
            <LandingScreen setCurrentScreen={setCurrentScreen} />
          </motion.div>
        )}
        {currentScreen === 'goal' && (
          <motion.div key="goal">
            <GoalScreen 
              goal={goal} setGoal={setGoal} 
              timeline={timeline} setTimeline={setTimeline} 
              dailyHours={dailyHours} setDailyHours={setDailyHours} 
              setCurrentScreen={setCurrentScreen} 
            />
          </motion.div>
        )}
        {currentScreen === 'quiz' && (
          <motion.div key="quiz">
            <QuizScreen setAssessment={setAssessment} setCurrentScreen={setCurrentScreen} />
          </motion.div>
        )}
        {currentScreen === 'analysis' && assessment && (
          <motion.div key="analysis">
            <AnalysisScreen 
              assessment={assessment} goal={goal} 
              timeline={timeline} dailyHours={dailyHours} 
              setPath={setPath} setProgress={setProgress} 
              setCurrentScreen={setCurrentScreen} 
              isGeneratingPath={isGeneratingPath} setIsGeneratingPath={setIsGeneratingPath}
            />
          </motion.div>
        )}
        {currentScreen === 'path' && path && (
          <motion.div key="path">
            <PathScreen 
              path={path} setCurrentScreen={setCurrentScreen} 
              setActiveTopic={setActiveTopic} setExplainModal={setExplainModal} 
              explainModal={explainModal}
            />
          </motion.div>
        )}
        {currentScreen === 'focus' && activeTopic && assessment && path && (
          <motion.div key="focus">
            <FocusScreen 
              activeTopic={activeTopic} 
              setActiveTopic={setActiveTopic} 
              setProgress={setProgress} 
              setCurrentScreen={setCurrentScreen}
              path={path}
              setPath={setPath}
              assessment={assessment}
            />
          </motion.div>
        )}
        {currentScreen === 'progress' && (
          <motion.div key="progress">
            <ProgressScreen progress={progress} timeline={timeline} setCurrentScreen={setCurrentScreen} />
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

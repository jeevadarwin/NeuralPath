export const COURSE_DATASET = [
  // ── MATHEMATICS / GATE PREP ──────────────────────────────────────────────────────
  {
    id: "math-001", title: "Linear Algebra — Full Course",
    topic: "Mathematics", subtopic: "Linear Algebra",
    type: "video", level: "beginner", duration_hrs: 8,
    url: "https://youtube.com/watch?v=JnTa9XtvmfI",
    provider: "3Blue1Brown", tags: ["matrices", "vectors", "eigenvectors", "GATE"],
    prerequisite_ids: [], goal_relevance: ["GATE", "Machine Learning", "Data Science"],
    score_weight: 0.9, description: "Visual, intuitive introduction to linear algebra"
  },
  {
    id: "math-002", title: "Discrete Mathematics for CS",
    topic: "Mathematics", subtopic: "Discrete Math",
    type: "video", level: "intermediate", duration_hrs: 12,
    url: "https://youtube.com/watch?v=rdXw7Ps9vxc",
    provider: "MIT OpenCourseWare", tags: ["logic", "sets", "graphs", "GATE"],
    prerequisite_ids: [], goal_relevance: ["GATE", "Placement Preparation"],
    score_weight: 0.95, description: "Complete discrete math for GATE preparation"
  },
  {
    id: "math-003", title: "Calculus for ML — Khan Academy",
    topic: "Mathematics", subtopic: "Calculus",
    type: "article", level: "beginner", duration_hrs: 6,
    url: "https://khanacademy.org/math/calculus-1",
    provider: "Khan Academy", tags: ["derivatives", "gradients", "optimization"],
    prerequisite_ids: [], goal_relevance: ["Machine Learning", "Data Science"],
    score_weight: 0.85, description: "Calculus fundamentals needed for machine learning"
  },

  // ── DATA STRUCTURES & ALGORITHMS ─────────────────────────────────────────────────
  {
    id: "dsa-001", title: "DSA — Complete Course",
    topic: "DSA", subtopic: "Fundamentals",
    type: "video", level: "beginner", duration_hrs: 20,
    url: "https://youtube.com/watch?v=8hly31xKli0",
    provider: "freeCodeCamp", tags: ["arrays", "linked-list", "trees", "GATE", "placement"],
    prerequisite_ids: [], goal_relevance: ["GATE", "Placement Preparation", "Web Development"],
    score_weight: 1.0, description: "Full DSA course from basics to advanced"
  },
  {
    id: "dsa-002", title: "Graph Algorithms Masterclass",
    topic: "DSA", subtopic: "Graphs",
    type: "video", level: "intermediate", duration_hrs: 8,
    url: "https://youtube.com/watch?v=tWVWeAqZ0WU",
    provider: "Abdul Bari", tags: ["BFS", "DFS", "shortest-path", "GATE"],
    prerequisite_ids: ["dsa-001"], goal_relevance: ["GATE", "Placement Preparation"],
    score_weight: 0.9, description: "BFS, DFS, Dijkstra, Floyd-Warshall in depth"
  },
  {
    id: "dsa-003", title: "Dynamic Programming — NeetCode",
    topic: "DSA", subtopic: "Dynamic Programming",
    type: "video", level: "advanced", duration_hrs: 10,
    url: "https://youtube.com/watch?v=oBt53YbR9Kk",
    provider: "NeetCode", tags: ["DP", "memoization", "tabulation", "placement"],
    prerequisite_ids: ["dsa-001"], goal_relevance: ["GATE", "Placement Preparation"],
    score_weight: 0.95, description: "Master DP patterns for competitive coding"
  },
  {
    id: "dsa-004", title: "LeetCode 75 Study Plan",
    topic: "DSA", subtopic: "Problem Solving",
    type: "project", level: "intermediate", duration_hrs: 30,
    url: "https://leetcode.com/studyplan/leetcode-75/",
    provider: "LeetCode", tags: ["practice", "placement", "coding-interview"],
    prerequisite_ids: ["dsa-001"], goal_relevance: ["Placement Preparation"],
    score_weight: 1.0, description: "75 curated problems for placement prep"
  },

  // ── PYTHON ────────────────────────────────────────────────────────────────────────
  {
    id: "py-001", title: "Python for Beginners — Complete",
    topic: "Python", subtopic: "Basics",
    type: "video", level: "beginner", duration_hrs: 6,
    url: "https://youtube.com/watch?v=_uQrJ0TkZlc",
    provider: "Programming with Mosh", tags: ["python", "basics", "syntax"],
    prerequisite_ids: [], goal_relevance: ["Machine Learning", "Data Science", "Web Development"],
    score_weight: 0.8, description: "Python programming from scratch"
  },
  {
    id: "py-002", title: "NumPy for Data Science",
    topic: "Python", subtopic: "NumPy",
    type: "article", level: "intermediate", duration_hrs: 4,
    url: "https://numpy.org/doc/stable/user/absolute_beginners.html",
    provider: "NumPy Docs", tags: ["numpy", "arrays", "matrix"],
    prerequisite_ids: ["py-001"], goal_relevance: ["Machine Learning", "Data Science"],
    score_weight: 0.85, description: "Numerical computing with NumPy"
  },
  {
    id: "py-003", title: "Pandas Data Manipulation",
    topic: "Python", subtopic: "Pandas",
    type: "video", level: "intermediate", duration_hrs: 5,
    url: "https://youtube.com/watch?v=vmEHCJofslg",
    provider: "Keith Galli", tags: ["pandas", "dataframe", "EDA"],
    prerequisite_ids: ["py-001"], goal_relevance: ["Machine Learning", "Data Science"],
    score_weight: 0.85, description: "Data manipulation and analysis with Pandas"
  },

  // ── MACHINE LEARNING ─────────────────────────────────────────────────────────────
  {
    id: "ml-001", title: "ML Crash Course — Google",
    topic: "Machine Learning", subtopic: "Fundamentals",
    type: "article", level: "beginner", duration_hrs: 15,
    url: "https://developers.google.com/machine-learning/crash-course",
    provider: "Google", tags: ["ml", "supervised", "regression", "classification"],
    prerequisite_ids: ["py-001", "math-001"], goal_relevance: ["Machine Learning"],
    score_weight: 1.0, description: "Google's official ML crash course with TF"
  },
  {
    id: "ml-002", title: "Scikit-Learn — Hands-On ML",
    topic: "Machine Learning", subtopic: "Applied ML",
    type: "book", level: "intermediate", duration_hrs: 20,
    url: "https://github.com/ageron/handson-ml3",
    provider: "O'Reilly / GitHub", tags: ["scikit-learn", "pipelines", "model-eval"],
    prerequisite_ids: ["ml-001", "py-002"], goal_relevance: ["Machine Learning", "Data Science"],
    score_weight: 0.95, description: "Practical ML with Scikit-Learn & TensorFlow"
  },
  {
    id: "ml-003", title: "Neural Networks — 3Blue1Brown",
    topic: "Machine Learning", subtopic: "Neural Networks",
    type: "video", level: "intermediate", duration_hrs: 3,
    url: "https://youtube.com/playlist?list=PLZHQObOWTQDNU6R1_67000Dx_ZCJB-3pi",
    provider: "3Blue1Brown", tags: ["neural-networks", "backpropagation", "deep-learning"],
    prerequisite_ids: ["ml-001", "math-001"], goal_relevance: ["Machine Learning"],
    score_weight: 0.9, description: "Visual explanation of neural networks"
  },
  {
    id: "ml-004", title: "Deep Learning Specialization — Coursera",
    topic: "Machine Learning", subtopic: "Deep Learning",
    type: "video", level: "advanced", duration_hrs: 80,
    url: "https://coursera.org/specializations/deep-learning",
    provider: "DeepLearning.AI", tags: ["deep-learning", "CNN", "RNN", "Andrew-Ng"],
    prerequisite_ids: ["ml-003", "math-001"], goal_relevance: ["Machine Learning"],
    score_weight: 0.95, description: "Andrew Ng's complete deep learning series"
  },

  // ── WEB DEVELOPMENT ──────────────────────────────────────────────────────────────
  {
    id: "web-001", title: "HTML & CSS — Full Course",
    topic: "Web Development", subtopic: "HTML/CSS",
    type: "video", level: "beginner", duration_hrs: 7,
    url: "https://youtube.com/watch?v=mU6anWqZJcc",
    provider: "freeCodeCamp", tags: ["html", "css", "flexbox", "grid"],
    prerequisite_ids: [], goal_relevance: ["Web Development"],
    score_weight: 1.0, description: "Complete HTML5 and CSS3 fundamentals"
  },
  {
    id: "web-002", title: "JavaScript — The Complete Guide",
    topic: "Web Development", subtopic: "JavaScript",
    type: "video", level: "beginner", duration_hrs: 12,
    url: "https://youtube.com/watch?v=PkZNo7MFNFg",
    provider: "freeCodeCamp", tags: ["javascript", "ES6", "DOM", "async"],
    prerequisite_ids: ["web-001"], goal_relevance: ["Web Development"],
    score_weight: 1.0, description: "JavaScript from zero to proficiency"
  },
  {
    id: "web-003", title: "React.js — Full Course 2024",
    topic: "Web Development", subtopic: "React",
    type: "video", level: "intermediate", duration_hrs: 10,
    url: "https://youtube.com/watch?v=CgkZ7MvWUAA",
    provider: "freeCodeCamp", tags: ["react", "hooks", "components", "state"],
    prerequisite_ids: ["web-002"], goal_relevance: ["Web Development"],
    score_weight: 0.9, description: "Modern React with hooks and context"
  },
  {
    id: "web-004", title: "Node.js & Express — Backend",
    topic: "Web Development", subtopic: "Backend",
    type: "video", level: "intermediate", duration_hrs: 8,
    url: "https://youtube.com/watch?v=Oe421EPjeBE",
    provider: "freeCodeCamp", tags: ["nodejs", "express", "REST", "API"],
    prerequisite_ids: ["web-002"], goal_relevance: ["Web Development"],
    score_weight: 0.85, description: "Server-side development with Node and Express"
  },

  // ── DATA SCIENCE ─────────────────────────────────────────────────────────────────
  {
    id: "ds-001", title: "Statistics for Data Science",
    topic: "Data Science", subtopic: "Statistics",
    type: "video", level: "beginner", duration_hrs: 8,
    url: "https://youtube.com/watch?v=xxpc-HPKN28",
    provider: "StatQuest", tags: ["statistics", "probability", "distributions", "hypothesis"],
    prerequisite_ids: [], goal_relevance: ["Data Science", "Machine Learning", "GATE"],
    score_weight: 0.9, description: "Statistics explained clearly for data science"
  },
  {
    id: "ds-002", title: "EDA with Python — Kaggle",
    topic: "Data Science", subtopic: "Exploratory Data Analysis",
    type: "project", level: "intermediate", duration_hrs: 6,
    url: "https://kaggle.com/learn/data-visualization",
    provider: "Kaggle", tags: ["EDA", "visualization", "seaborn", "matplotlib"],
    prerequisite_ids: ["py-003", "ds-001"], goal_relevance: ["Data Science"],
    score_weight: 0.85, description: "Hands-on data exploration and visualization"
  },
  {
    id: "ds-003", title: "SQL for Data Analysis",
    topic: "Data Science", subtopic: "SQL",
    type: "article", level: "beginner", duration_hrs: 5,
    url: "https://mode.com/sql-tutorial/",
    provider: "Mode Analytics", tags: ["sql", "queries", "joins", "aggregation"],
    prerequisite_ids: [], goal_relevance: ["Data Science", "Placement Preparation"],
    score_weight: 0.9, description: "SQL from basics to advanced analytical queries"
  },

  // ── OPERATING SYSTEMS (GATE) ─────────────────────────────────────────────────────
  {
    id: "os-001", title: "Operating Systems — Gate Smashers",
    topic: "Operating Systems", subtopic: "Complete OS",
    type: "video", level: "intermediate", duration_hrs: 25,
    url: "https://youtube.com/playlist?list=PLxCzCOWd7aiGz9donHRrE9I3Mwn6XdP8p",
    provider: "Gate Smashers", tags: ["OS", "processes", "memory", "scheduling", "GATE"],
    prerequisite_ids: [], goal_relevance: ["GATE"],
    score_weight: 1.0, description: "Complete OS for GATE — processes, memory, scheduling"
  },
  {
    id: "cn-001", title: "Computer Networks — Complete",
    topic: "Computer Networks", subtopic: "Networking",
    type: "video", level: "intermediate", duration_hrs: 22,
    url: "https://youtube.com/playlist?list=PLxCzCOWd7aiGFBD2-2joCpWOLUrDLvVV_",
    provider: "Gate Smashers", tags: ["networking", "TCP-IP", "protocols", "GATE"],
    prerequisite_ids: [], goal_relevance: ["GATE"],
    score_weight: 1.0, description: "Computer networks for GATE — OSI, TCP/IP, routing"
  },
  {
    id: "dbms-001", title: "DBMS — Full Course GATE",
    topic: "DBMS", subtopic: "Database Systems",
    type: "video", level: "intermediate", duration_hrs: 20,
    url: "https://youtube.com/playlist?list=PLxCzCOWd7aiFAN6I8CuViBuCdJgiOkT2Y",
    provider: "Gate Smashers", tags: ["DBMS", "ER-model", "normalization", "SQL", "GATE"],
    prerequisite_ids: [], goal_relevance: ["GATE", "Placement Preparation"],
    score_weight: 1.0, description: "DBMS fundamentals and advanced topics for GATE"
  }
];

export const GOAL_TOPIC_MAP: Record<string, any> = {
  "GATE": {
    priority_topics : ["Mathematics", "DSA", "Operating Systems", "Computer Networks", "DBMS"],
    assessment_areas: ["DSA", "Mathematics", "Operating Systems", "DBMS"]
  },
  "Placement Preparation": {
    priority_topics : ["DSA", "Python", "DBMS", "Web Development"],
    assessment_areas: ["DSA", "Python", "Problem Solving"]
  },
  "Machine Learning": {
    priority_topics : ["Python", "Mathematics", "Data Science", "Machine Learning"],
    assessment_areas: ["Python", "Mathematics", "Statistics"]
  },
  "Web Development": {
    priority_topics : ["Web Development", "JavaScript", "Python"],
    assessment_areas: ["HTML/CSS", "JavaScript", "Web Basics"]
  },
  "Data Science": {
    priority_topics : ["Python", "Statistics", "Data Science", "SQL"],
    assessment_areas: ["Python", "Statistics", "Mathematics"]
  }
};

export const QUESTION_BANK = [
  {
    id: "q1", text: "What is the time complexity of binary search?",
    options: ["O(n)", "O(log n)", "O(n log n)", "O(1)"],
    correctAnswer: 1, topic: "DSA", difficulty: "easy", tags: ["searching", "complexity"]
  },
  {
    id: "q2", text: "Which data structure is used in BFS?",
    options: ["Stack", "Queue", "Heap", "Tree"],
    correctAnswer: 1, topic: "DSA", difficulty: "easy", tags: ["BFS", "graph"]
  },
  {
    id: "q3", text: "A process is in the 'waiting' state when:",
    options: ["Executing on CPU", "Waiting for I/O", "Ready to execute", "Terminated"],
    correctAnswer: 1, topic: "Operating Systems", difficulty: "medium", tags: ["process"]
  },
  {
    id: "q4", text: "What is the output of: np.dot([1,2],[3,4])?",
    options: ["[3,8]", "11", "[4,6]", "14"],
    correctAnswer: 1, topic: "Python", difficulty: "medium", tags: ["numpy"]
  },
  {
    id: "q5", text: "Normalization in DBMS eliminates:",
    options: ["Data entries", "Primary keys", "Redundancy and anomalies", "Indexes"],
    correctAnswer: 2, topic: "DBMS", difficulty: "medium", tags: ["normalization"]
  },
  {
    id: "q6", text: "What is the recurrence for merge sort? Solve using Master Theorem.",
    options: ["O(n²)", "O(n log n)", "O(log n)", "O(n)"],
    correctAnswer: 1, topic: "DSA", difficulty: "hard", tags: ["sorting"]
  },
  {
    id: "q7", text: "In which scheduling is convoy effect a problem?",
    options: ["SJF", "Round Robin", "FCFS", "Priority"],
    correctAnswer: 2, topic: "Operating Systems", difficulty: "hard", tags: ["scheduling"]
  },
  {
    id: "q8", text: "What does the closure of an attribute set determine?",
    options: ["Primary key", "All attributes derivable from it", "Foreign keys", "Indexes"],
    correctAnswer: 1, topic: "DBMS", difficulty: "hard", tags: ["closure"]
  },
  {
    id: "q9", text: "TCP is connection-oriented because:",
    options: ["It uses IP headers", "It performs handshaking before data transfer", "It is faster than UDP", "It uses checksum"],
    correctAnswer: 1, topic: "Computer Networks", difficulty: "medium", tags: ["tcp"]
  },
  {
    id: "q10", text: "The number of page faults using LRU for the sequence 1,2,3,4,1,2,5,1,2,3,4,5 with 3 frames is:",
    options: ["8", "7", "9", "10"],
    correctAnswer: 0, topic: "Operating Systems", difficulty: "hard", tags: ["memory"]
  }
];

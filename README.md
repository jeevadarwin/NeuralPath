<div align="center">
  <img width="100%" src="https://capsule-render.vercel.app/api?type=waving&color=0:0d1117,50:1f2937,100:374151&height=160&section=header&text=NeuralPath&fontSize=48&fontColor=e5e7eb&fontAlignY=38&desc=AI%20Learning%20Companion&descAlignY=62&descSize=16" alt="NeuralPath banner" />
</div>

<p align="center">
  <img src="https://img.shields.io/badge/React_(Vite)-111827?style=flat-square&logo=react&logoColor=white" alt="React Vite" />
  <img src="https://img.shields.io/badge/TypeScript-111827?style=flat-square&logo=typescript&logoColor=white" alt="TypeScript" />
  <img src="https://img.shields.io/badge/Tailwind_CSS-111827?style=flat-square&logo=tailwindcss&logoColor=white" alt="Tailwind CSS" />
  <img src="https://img.shields.io/badge/GSAP-374151?style=flat-square&logo=greensock&logoColor=white" alt="GSAP" />
</p>

<p align="center">
  Personalized, explainable learning paths built around a learner's existing skills, goals, and progress.<br/>
  <sub>Built for the <b>Vibe Coding Competition</b></sub>
</p>

---

## Overview

**NeuralPath** acts as a step-by-step learning companion rather than handing out generic roadmaps. It assesses a learner's current proficiency, generates a structured timeline-based path, and explains why each topic is recommended.

## Features

- **Personalized Onboarding** — Set goals, timeline, and study time
- **Skill Assessment Quiz** — Identify strengths and weaknesses
- **Skill Analysis** — Visual breakdown of quiz performance
- **Structured Learning Path** — Timeline-based roadmap tailored to your pace
- **Explainable Recommendations** — Clear *"Why this?"* rationale for every topic
- **Progress Tracking** — Monitor completion status and upcoming steps
- **Smooth UI/UX** — Clean interface animated with GSAP

## How It Works

```mermaid
flowchart LR
    A[Select Goals & Preferences] --> B[Skill Assessment Quiz]
    B --> C[Performance Analysis]
    C --> D[Personalized Learning Path]
    D --> E["Explainable 'Why This?' Rationale"]
    E --> F[Progress Tracking & Adaptation]
```

1. User selects goals and preferences.
2. Takes a skill assessment quiz.
3. System analyzes performance across topics.
4. Generates a personalized, timeline-based learning path.
5. Explains each recommendation.
6. Tracks progress and adapts next steps.

## Tech Stack

| Layer | Technology |
| :--- | :--- |
| Frontend | React (Vite), TypeScript |
| Styling | CSS / Tailwind CSS |
| Animations | GSAP |
| Data | JSON (predefined dataset) |
| Recommendation Logic | Rule-based recommendation engine |

## Run Locally

**Prerequisites:** Node.js

```bash
git clone [https://github.com/jeevadarwin/NeuralPath.git](https://github.com/jeevadarwin/NeuralPath.git)
cd NeuralPath
npm install
```

Set `GEMINI_API_KEY` in `.env.local` to your Gemini API key, then start the development server:

```bash
npm run dev
```

## Future Improvements

- Advanced AI-based recommendations
- Backend integration
- User authentication
- Real-time adaptive learning

## Authors

- **Jeeva Darwin** ([@jeevadarwin](https://github.com/jeevadarwin))
- **Hari Krishnan**

---

<p align="center">Star this repo if you like the idea.</p>


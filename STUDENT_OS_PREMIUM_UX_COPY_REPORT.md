# EUPRESIA — Premium UX Copywriting & Microcopy Report

**Date:** 2026-12-15  
**Brand Voice:** Calm confidence, clarity, progress, consistency, personal growth, and quiet premium quality.

---

## 1. Contextual Guest Authentication Prompt (`client/src/components/LoginRequiredModal.jsx`)

- **Eyebrow:** `EUPRESIA`
- **Default Prompt:**
  - Heading: `"Your journey deserves to be saved."`
  - Description: `"A little progress every day adds up to something remarkable. Create your account to keep everything in one place."`
  - Benefits: `"Keep your habits and tasks saved."`, `"Track your progress over time."`, `"Build your productivity journey."`
  - Primary CTA: `"Create your free account"`
  - Secondary CTA: `"Already have an account? Log in"`
  - Supporting line: `"Your next chapter starts with one small step."`
- **Contextual Headings & Descriptions:**
  - `CREATE_TASK`: `"Make this task yours."` / `"Create a free account to save your tasks and keep track of everything you accomplish."`
  - `CREATE_HABIT`: `"Make consistency a part of your day."` / `"Save your habits, build streaks and see how small actions add up."`
  - `START_FOCUS`: `"Make time for what matters."` / `"Sign in to save your focus sessions and track your progress."`
  - `VIEW_ANALYTICS` / `VIEW_YEARLY`: `"See how far you've come."` / `"Create an account to build your personal productivity history."`

---

## 2. Page-by-Page Microcopy Updates

| Surface | Before | After |
|---|---|---|
| **Login (`Login.jsx`)** | `"Welcome back"` / `"Sign in to your EUPRESIA account to resume..."` / `"Sign In"` | `"Good to see you again."` / `"Log in to pick up right where you left off."` / `"Log in"` |
| **Register (`Register.jsx`)** | `"Join EUPRESIA to build unbreakable academic consistency."` / `"Create Account"` | `"A calm place to build habits, plan your days, and see your progress."` / `"Create account"` |
| **Overview (`Overview.jsx`)** | `"Good to see you, ..."` / `"Loading your workspace..."` / `"Start Focus"` | `"Make today count, ..."` (or `"Your day, at a glance."`) / `"A little progress goes a long way."` / `"Getting things ready..."` / `"Start focus"` |
| **Habits (`Habits.jsx`)** | `"Consistency beats intensity..."` / `"Create Habit"` / `"Loading your habits..."` | `"Small habits. Meaningful change. One day at a time."` / `"Create habit"` / `"Getting things ready..."` |
| **Planner (`Planner.jsx`)** | `"Prioritize high-impact deliverables..."` / `"Add Task"` / `"Loading your planner tasks..."` | `"Bring a little clarity to your day. One thing at a time."` / `"Add task"` / `"Getting things ready..."` |
| **Focus (`FocusMode.jsx`)** | `"Build deep-work consistency..."` / `"Focus session saved!"` | `"Give this moment your full attention. Make room for deep work."` / `"Well spent."` |
| **Analysis (`Analysis.jsx`)** | `"Weighted insights using 0.50H..."` / `"Sign in to unlock analytics"` | `"Progress worth looking back on. Every day adds to the bigger picture."` / `"Your effort, over time."` / `"Create account"` |
| **Yearly Activity (`YearlyActivity.jsx`)** | `"365-day consistency heatmap..."` / `"Sign in to track activity"` | `"Every day adds to the bigger picture."` / `"Your journey is waiting to be written."` / `"Create account"` |
| **Achievements (`Achievements.jsx`)** | `"Celebrate consistency, effort..."` / `"Sign in to track XP"` | `"Every milestone tells a story. Progress deserves recognition."` / `"Progress deserves recognition."` / `"Getting things ready..."` |
| **Friends (`Friends.jsx`)** | `"Stay accountable, celebrate progress..."` / `"Sign in to connect"` | `"Grow alongside good company."` / `"Getting things ready..."` |
| **AI Coach (`AiCoach.jsx`)** | `"Personalized guidance grounded in..."` / `"Loading your productivity context..."` | `"A clearer way forward. Let's think through it together."` / `"Getting things ready..."` |
| **Profile & Settings** | `"Loading student profile..."` / `"Password updated successfully."` / `"Sample data archive exported successfully."` | `"Getting things ready..."` / `"Password updated. You're all set."` / `"Your account archive is ready."` |
| **API Error Fallback (`api.js`)** | `"Something went wrong. Please try again."` | `"Something didn't go as planned. Please try again."` |

---

## 3. Verification & Remaining Items

- **Frontend lint (`npm --prefix client run lint`)**: **0 errors** (14 warnings across `set-state-in-effect` / `AuthContext`, 45 files scanned).
- **Frontend production build (`npm --prefix client run build`)**: **PASS** (`vite build` succeeded in `975ms`).
- **Remaining generic copy:** `Landing.jsx` marketing FAQ/feature descriptions retain their longer informational copy for SEO/product explanation; backend validation messages in `server/src/` were left untouched to preserve existing API error assertions.

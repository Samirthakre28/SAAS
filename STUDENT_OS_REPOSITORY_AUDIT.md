# Student OS — Repository Audit & Implementation Plan

> **Auditor:** Senior Software Architect + SaaS Technical Lead  
> **Date:** 2026-11-06  
> **Context:** Transforming initial "HabitFlow" codebase into **Student OS** (V1.0 PRD: *Plan. Execute. Track. Compete. Improve.*)  
> **Target Audience:** Solo Developer / Founder

---

## 1. Current Repository Architecture

The current workspace is organized as a decoupled monorepo (frontend + backend in one git repository, independent build setups):

```
e:\SAAS\
├── client/                 # Frontend: React 19.2 + Vite 8.3 + Tailwind CSS 4.3 (ESM JavaScript)
└── server/                 # Backend: Node.js (ESM) + Express 4.21 + Mongoose 9.3
```

### 1.1 Backend Runtime & Setup
- **Server Entrypoint:** `server/server.js` initializes `connectDB()` and binds Express to port 5000.
- **Express Pipeline:** `server/src/app.js` configures:
  - `helmet()` for basic HTTP security headers.
  - `cors()` with origin locked to `config.clientUrl` (credentials enabled).
  - Request body parsers (`json` and `urlencoded` with 10MB limits).
  - `cookie-parser()` for reading session tokens.
  - Global IP rate limiting: `express-rate-limit` (100 requests / 15 minutes).
  - Centralized error handler (`notFoundHandler`, `errorHandler`) returning structured JSON `{ success: false, message, stack }`.
- **Database Connection:** `server/src/config/db.js` provides Mongoose connection handling, state inspection (`getDBStatus`), credential URI masking, and graceful process shutdown.
- **Environment Configuration:** `server/src/config/env.js` reads `.env` via `dotenv`.

### 1.2 Frontend Setup
- **Framework & Bundler:** React 19 + Vite 8.3 with `@tailwindcss/vite` (Tailwind v4 `@import "tailwindcss";`).
- **Routing:** React Router v7 (`react-router-dom`), using a nested layout hierarchy (`RootLayout` -> `AuthLayout` / `AppLayout` -> page components).
- **Navigation Shell:** Desktop sidebar + mobile sticky top header and bottom navigation bar (`AppLayout.jsx`).
- **Icons & Visuals:** `lucide-react` icons, dark-first color palette (slate-950 background `#090D16`, emerald accents).

---

## 2. Existing Functionality vs. Codebase Reality

> [!IMPORTANT]
> **No business feature is actually functional today.** The repository currently consists of visual shell placeholders and schema definitions.

| Module | Code State | Reality |
|---|---|---|
| **Health Check** | `server/src/controllers/health.controller.js` | **Functional:** Returns server & MongoDB connection status (`GET /api/health`). |
| **Authentication** | `client/src/pages/Login.jsx`, `Register.jsx`, `AuthContext.jsx` | **UI Placeholder Only:** Forms prevent default submission. No API calls, no token storage, no session hydration. |
| **Route Protection** | `client/src/components/ProtectedRoute.jsx` | **Non-Functional:** Hardcodes `isAuthenticated = true`. All routes are accessible without logging in. |
| **Habits & Today** | `client/src/pages/Today.jsx`, `Habits.jsx` | **Static Mock UI:** Hardcoded static arrays. Clicking completion toggles local state or does nothing; no backend endpoints exist. |
| **Planner / Tasks** | *Non-existent* | Not implemented in frontend or backend. |
| **Focus Mode** | *Non-existent* | Not implemented in frontend or backend. |
| **Calendar & Analytics**| `client/src/pages/Calendar.jsx`, `Analytics.jsx` | **Static Placeholders:** Contains placeholder boxes; no calendar grid or Recharts visualizations wired. |
| **Goals** | `client/src/pages/Goals.jsx` | **Static Mock UI:** Two hardcoded cards with dummy percentages. |
| **Settings** | `client/src/pages/Settings.jsx` | **Static Mock UI:** Visual cards without form bindings or API integration. |
| **Database Schemas** | `server/src/models/` | **Schemas Defined:** 5 Mongoose models (`User`, `Habit`, `HabitLog`, `Goal`, `Subscription`) are defined but have no associated controllers or routes. |

---

## 3. Reusable Components

We can reuse substantial portions of the existing code without rewriting from scratch:

1. **Server Shell & Error Handling (`server/src/app.js`, `errorHandler.js`):**
   - Clean, standard Express boilerplate with Helmet, CORS, and rate limiting.
   - Robust `connectDB()` with retry logging and URI masking.
2. **Frontend Responsive Shell (`client/src/layouts/AppLayout.jsx`):**
   - Responsive layout pattern: left sidebar on desktop (`md:flex`), bottom navigation on mobile (`md:hidden`).
   - Fits the dark-first visual requirements of the PRD (`#090D16` canvas, emerald accents).
3. **Axios Client (`client/src/services/api.js`):**
   - Pre-configured with `withCredentials: true`, `baseURL: import.meta.env.VITE_API_URL`, and interceptor skeleton.
4. **Mongoose Schemas (Base fields):**
   - `User.js`: Email regex, passwordHash hiding transform (`toJSON`), preferences subdocument.
   - `Habit.js`: Category, frequency, target/unit, compound query indexes.
   - `HabitLog.js`: UTC midnight normalizer `normalizeToUtcMidnight`, unique index on `(userId, habitId, date)`.
   - `Goal.js`: Target, current value, deadline, category indexes.

---

## 4. Missing Functionality (Gap Analysis against Student OS PRD)

The PRD defines Student OS around **four foundational execution pillars**: Habits, Daily Tasks, Focus Mode, and Gamified Analytics. HabitFlow only accounted for Habits and basic Goals.

```
┌────────────────────────────────────────────────────────────────────────┐
│                        STUDENT OS ARCHITECTURE                         │
├─────────────────────┬────────────────────┬─────────────────────────────┤
│  1. EXECUTION LOOP  │  2. MEASUREMENT    │  3. MOTIVATION & SOCIAL     │
├─────────────────────┼────────────────────┼─────────────────────────────┤
│ • Habits & Logs     │ • Focus Sessions   │ • XP Ledger & Levels        │
│ • Daily Planner     │ • 50/30/20 Score   │ • Friends & Leaderboard     │
│   (Tasks P0)        │ • Activity Events  │ • Challenges (Later)        │
│ • Focus Mode Timer  │ • Yearly Heatmap   │ • AI Coach (P2)             │
└─────────────────────┴────────────────────┴─────────────────────────────┘
```

### Missing Backend Modules
1. **Daily Planner / Task Management (P0):** Model, controllers, and routes for task creation, priority triage, due dates, and completion status.
2. **Focus Mode (P0):** `FocusSession` model and API for recording Pomodoro / custom timer sessions, validating duration, and preventing time manipulation.
3. **Canonical Event Ledger (`ActivityEvent`) (P0/P1):** Central event stream capturing every habit completion, task completion, and focus session. The yearly heatmap and productivity score rely on this.
4. **XP Ledger (`XpLedger`) (P1):** Immutable ledger recording XP transactions with strict server-side rules (+10 habit, +5 task, +1/5min focus, daily caps) and idempotency keys to prevent repeat farming.
5. **Productivity Scoring Engine (P0):** Server service calculating the weekly score:
   $$\text{Score} = 0.50H + 0.30T + 0.20F$$
6. **Social Module (P1):** `Friendship` model, exact username search, request accept/reject, and private weekly leaderboard calculation (protecting private habit/task names).
7. **Prepaid Subscriptions & Payments (P1):** Razorpay checkout order generation, cryptographic webhook signature verification, and prepaid access passes (1 mo / 3 mo / 6 mo).

### Missing Frontend Views & UX
1. **Daily Planner Page (`DailyPlanner.jsx`):** Today, Upcoming, and Completed task views with priority badges.
2. **Focus Mode Page (`FocusMode.jsx`):** Interactive 25/5 Pomodoro timer with start/pause/resume/finish and elapsed time tracking.
3. **Yearly Activity Heatmap:** 365-day SVG/canvas contribution graph with date click drill-down.
4. **Friends & Leaderboard Page:** Friend management and weekly score ranking.
5. **Achievements & Levels View:** XP progress bar, current level badge, and milestone history.
6. **Payment & Pricing Modal / Page:** Clear display of Free vs. ₹99 / ₹249 / ₹449 prepaid access passes.

---

## 5. Requirement Traceability Matrix

| ID | PRD Requirement | Existing Codebase | Missing Implementation | Required Changes | Priority |
|---|---|---|---|---|---|
| **REQ-AUTH-01** | User registration with verified email/OAuth | `Register.jsx` static UI | Backend registration endpoint, password hashing, JWT creation | Create `auth.controller.js`, `auth.validator.js`, issue HttpOnly cookie | **P0** |
| **REQ-AUTH-02** | Unique username & profile setup | `User.js` has no `username` | `@username` unique field, validation, onboarding capture | Add `username` to `User.js` with regex `^[a-zA-Z0-9_]{3,20}$` | **P0** |
| **REQ-AUTH-03** | Timezone-aware day boundaries | `User.preferences.timezone` default 'UTC' | Client timezone autodetection on registration | Set user timezone from browser (`Intl.DateTimeFormat().resolvedOptions().timeZone`) | **P0** |
| **REQ-HABIT-01**| Habit CRUD + archive/delete | `Habits.jsx` static cards | Backend controller, routes, validation, and real UI modals | Implement `habits.controller.js` + `HabitFormModal.jsx` | **P0** |
| **REQ-HABIT-02**| Local-date habit completion | `HabitLog.js` normalizes UTC | Logging against user local date string (`YYYY-MM-DD`) | Store `scheduledDate` as string or local midnight to prevent UTC shift | **P0** |
| **REQ-HABIT-03**| Streak tracking (no guilt mechanics) | Mock streaks in UI | Server-side streak engine (ignoring unscheduled days) | Implement `streak.service.js` calculating current & best streaks | **P0** |
| **REQ-TASK-01** | Daily Planner (Today/Upcoming/Done) | *None* | `Task.js` model, task CRUD API, and `Planner.jsx` view | Create Task model, routes, and triage UI | **P0** |
| **REQ-FOCUS-01**| Focus Mode (25/5 & Custom timer) | *None* | `FocusSession.js` model, timer state hook, finish/discard API | Build client timer component + backend duration validator | **P0** |
| **REQ-SCORE-01**| 50/30/20 Productivity Score | Mock percentage (88%) | Scoring algorithm combining H, T, and F components | Build `scoring.service.js` with data inspection breakdown | **P0** |
| **REQ-HEAT-01** | Yearly 365-day Activity Heatmap | Placeholder text | SVG heatmap rendering + date drill-down drawer | Implement `YearlyHeatmap.jsx` powered by `activity_events` | **P1** |
| **REQ-XP-01**   | Immutable XP Ledger & Levels | *None* | `XpLedger.js` model, server-side awards, level curve | Implement `xp.service.js` with idempotency checks | **P1** |
| **REQ-SOC-01**  | Friends & Private Leaderboard | *None* | `Friendship.js` model, search, friend request API, rank list | Build friendship router + private score leaderboard | **P1** |
| **REQ-PAY-01**  | Prepaid passes (₹99/₹249/₹449) | Hardcoded ₹99 in text | Razorpay order & webhook handlers, freemium tier gating | Update `Subscription.js`, add `Payment.js`, build checkout flow | **P1** |
| **REQ-AI-01**   | AI Personal Coach (Weekly Review) | *None* | Quota tracker (`AiUsage`), LLM prompt service | Build service with data boundary filters (exclude friend/private data) | **P2** |
| **REQ-CHAL-01** | Private Group Challenges | *None* | `Challenge.js`, `ChallengeMember.js` | Defer to post-V1 release as stated in PRD Appendix A | **P2** |

---

## 6. Data Model Review & Schema Inconsistencies

### 6.1 Inconsistencies Between Current Code and PRD

1. **Habit Categories Mismatch:**
   - `server/src/models/Habit.js`: `['fitness', 'study', 'health', 'productivity', 'personal', 'custom']`
   - `client/src/utils/constants.js`: `['Health', 'Fitness', 'Productivity', 'Mindset', 'Learning', 'Finances']`
   - **Resolution:** Align both to the PRD standard: `['study', 'fitness', 'skills', 'health', 'personal', 'custom']`.
2. **Missing User Fields:**
   - `username`: Required by PRD for friend search and public profile handles. Currently missing in `User.js`.
   - `visibility`: Required for privacy controls (`private`, `friends_only`, `public`).
   - `role`: Missing from `User.js` (`student` vs `admin`).
3. **HabitLog Date Representation:**
   - `HabitLog.js` currently converts dates to UTC midnight (`Date.UTC(...)`). If an Indian user (UTC+5:30) completes a habit at 1:00 AM on Nov 7, UTC midnight is Nov 7, but for someone in California (UTC-8) completing at 11:00 PM on Nov 6, UTC midnight is Nov 7. This creates date shifts.
   - **Resolution:** Store `localDate` explicitly as an ISO date string (`YYYY-MM-DD`) along with `timezone`.
4. **Subscription Plans & Durations:**
   - `Subscription.js` defaults to `durationMonths: 6`, `price: 99`.# STUDENT OS — TASK 2N: ONBOARDING UI FINALIZATION

You are working inside the existing Student OS repository at `E:\SAAS`.

## OBJECTIVE

Finalize the existing Onboarding page into a polished, welcoming first-time setup experience for Student OS.

The onboarding flow should introduce the product and collect basic student preferences using local React state only.

This is a frontend UI task. Do not implement backend persistence or real account creation.

## STRICT RULES

1. First inspect `Onboarding.jsx`, current routing, AuthContext, mock data, shared components, and existing Profile/Settings pages.
2. Preserve Student OS branding, dark theme, emerald accent, typography, and spacing.
3. Do not redesign unrelated pages.
4. Do not modify backend, database, API routes, or environment variables.
5. Do not install packages.
6. Keep changes scoped to `Onboarding.jsx` and the minimum necessary frontend mock-data files.
7. Reuse existing shared components wherever practical.
8. Clearly disclose that onboarding data is stored only in local component state and is not persisted.
9. Do not create a fake authenticated session or bypass ProtectedRoute.

## REQUIRED ONBOARDING FLOW

Create a multi-step flow with a clear progress indicator.

### STEP 1 — Welcome
- Welcome message introducing Student OS.
- Explain the core promise: Plan. Execute. Track. Compete. Improve.
- Briefly introduce Habits, Planner, Focus Mode, and Analytics.
- Continue button.

### STEP 2 — Student Profile
Collect:
- Display name.
- Username.
- College / institution (optional).
- Course / degree (optional).
- Academic year (optional).

Validation:
- Display name required, minimum 2 characters.
- Username required, 3–24 letters/numbers/underscores.
- Optional fields must not block progress.

### STEP 3 — Study Preferences
Collect:
- Primary focus areas: Academics, Coding, Fitness, Personal Growth, Health.
- Preferred focus duration: 25, 50, or 90 minutes.
- Daily study target in hours, using a sensible range.
- First day of week: Monday or Sunday.

Allow selecting multiple focus areas.

### STEP 4 — Habit Starter
- Let the student select suggested starter habits:
  - Morning Study
  - Daily Coding
  - Exercise
  - Reading
  - Revision
- Allow selecting none or multiple.
- Explain that these are suggestions and can be customized later.
- Do not actually create database habits.

### STEP 5 — Review & Finish
- Show a summary of all entered preferences.
- Provide Back navigation to edit previous steps.
- Finish button should show a clear demo notice.
- Do not silently navigate into protected routes or pretend the account has been saved.

## UX REQUIREMENTS

- Step progress indicator (e.g. Step 1 of 5).
- Back and Continue controls.
- Preserve entered data when navigating between steps.
- Prevent invalid step progression.
- Selected options should have clear visual states.
- Mobile-friendly layout.
- Helpful validation messages.
- Avoid unnecessary animation.
- Provide a restart/reset action if practical.
- Do not make any field mandatory unless specified above.

## VALIDATION

After implementation:
1. Run Oxlint on `Onboarding.jsx`.
2. Run the client production build.
3. Test forward/backward navigation and data retention.
4. Test required name/username validation.
5. Test multiple focus-area and starter-habit selections.
6. Test final review accuracy.
7. Report:
   - Files modified.
   - Steps implemented.
   - Fields and validation.
   - Local state behaviour.
   - Finish action behaviour.
   - Lint and build results.
   - Known limitations.

## SCOPE CONTROL

Do not implement backend authentication, user persistence, protected-route changes, or Overview functionality. Stop after completing the Onboarding UI and provide the implementation report.
   - The PRD specifies three prepaid passes:
     - 1 Month: ₹99 (30 days)
     - 3 Months: ₹249 (90 days)
     - 6 Months: ₹449 (180 days)
   - Free tier: Up to 3 active habits, 1 active goal, 10 active tasks.

### 6.2 The Challenge and ChallengeMember Entities
- **PRD Guidance:** Section 9 includes `challenges` and `challenge_members`, but Section 13 & Appendix A explicitly classify Group Challenges as **P2 / Post-MVP**.
- **Architectural Recommendation:** Do **not** create database collections or API endpoints for challenges in V1. Designing schema tables for features not shipping in V1 adds cognitive load and maintenance drag for a solo developer.

---

## 7. Technical Risks & Mitigations

### 7.1 Security & Authentication Risks
- **Risk:** Client storing JWT in `localStorage` exposing tokens to XSS attacks.
- **Mitigation:** Use `HttpOnly`, `Secure`, `SameSite=Strict` cookies. Tokens cannot be read via JavaScript.
- **Risk:** Insecure Direct Object References (IDOR) on habits, tasks, or logs.
- **Mitigation:** Every query must enforce ownership: `{ _id: req.params.id, userId: req.user._id }`. Never trust IDs from request bodies.

### 7.2 Timezone & Day-Boundary Risks
- **Risk:** Streaks resetting unexpectedly or completions attributed to the wrong day due to server UTC time.
- **Mitigation:** Store the user's IANA timezone (`preferences.timezone`) on registration. Calculate `localDate` (`YYYY-MM-DD`) using the user's timezone before querying or persisting `HabitLog` and `ActivityEvent`.

### 7.3 Data Consistency & XP Farming Risks
- **Risk:** Users toggling habit completion repeatedly to generate infinite XP.
- **Mitigation:** All XP transactions must write to `XpLedger` with a deterministic `sourceEventId` (e.g. `habit_${habitId}_${localDate}`). Use MongoDB `unique` constraint on `sourceEventId` so duplicate events fail immediately.

### 7.4 Payment Verification & Entitlement Risks
- **Risk:** Granting premium access based on frontend browser redirect.
- **Mitigation:** Subscriptions are activated **only** when the server receives and verifies the Razorpay HMAC signature (`razorpay_order_id + "|" + razorpay_payment_id` against `RAZORPAY_KEY_SECRET`), or via server-to-server webhooks.

---

## 8. Recommended Migration Strategy

To transition from the current "HabitFlow" codebase to "Student OS" without breaking existing structural setup:

```mermaid
flowchart TD
    A[Current Repository: HabitFlow] --> B[Step 1: Configuration & Identity Alignment]
    B --> C[Step 2: Core Data Models Extension]
    C --> D[Step 3: Auth & Onboarding with Username/Timezone]
    D --> E[Step 4: Habits + Tasks Execution Engine]
    E --> F[Step 5: Event Ledger, Scoring & Heatmap]
    F --> G[Step 6: Social & Prepaid Monetization]
```

### Strategy Principles
1. **Preserve Working Shells:** Keep `server.js`, `app.js`, `db.js`, `vite.config.js`, and `AppLayout.jsx` layout shells.
2. **Rebrand Cleanly:** Update page titles, constants, brand references (`HabitFlow` -> `Student OS`), and navigation labels.
3. **Additive Model Migration:** Keep `Habit`, `HabitLog`, `Goal`, `User`, `Subscription`. Extend their schemas with missing PRD fields. Add new models (`Task`, `FocusSession`, `ActivityEvent`, `XpLedger`, `Friendship`, `Payment`) modularly.
4. **Backend-First Validation:** Test each backend API module with automated test scripts or Postman before connecting frontend views.

---

## 9. TypeScript Migration: Immediate vs. Incremental

| Option | Pros | Cons | Recommendation |
|---|---|---|---|
| **Immediate Full Rewrite to TS** | Strong compile-time types across models and APIs. | High upfront friction for solo dev; rewriting working config, JSX pages, and Mongoose schemas delays core functionality. | ❌ Not recommended for immediate next step. |
| **Incremental TypeScript Adoption** | Keep existing JavaScript/JSX running; introduce JSDoc typing now, migrate server routes/services and client components to `.ts`/`.tsx` module by module. | Requires discipline with JSDoc / linting. | ✅ **Recommended Approach.** |

**Solo Developer Decision:**
Keep the existing Node.js ESM and React 19 JSX setup functional. Use clean JSDoc annotations and strict validation (`express-validator` on backend, PropTypes / structured hooks on frontend). If full TypeScript is desired, convert during Phase 11 (Hardening) once the schema and API contracts are completely locked down.

---

## 10. Revised Development Sequence (13 Phases with Dependencies)

```mermaid
flowchart TD
    P1[Phase 1: Project Alignment & Data Models] --> P2[Phase 2: Auth & Onboarding Engine]
    P2 --> P3[Phase 3: Habits & Daily Logs Engine]
    P2 --> P4[Phase 4: Daily Planner Tasks Module]
    P3 & P4 --> P5[Phase 5: Focus Mode Timer]
    P3 & P4 & P5 --> P6[Phase 6: Canonical Events & 50/30/20 Score]
    P6 --> P7[Phase 7: Yearly Activity Heatmap]
    P6 --> P8[Phase 8: XP Ledger, Levels & Badges]
    P2 & P8 --> P9[Phase 9: Friends & Leaderboard]
    P2 & P3 & P4 --> P10[Phase 10: Freemium Gating & Razorpay]
    P6 & P10 --> P11[Phase 11: AI Personal Coach P2]
    P1 through P10 --> P12[Phase 12: Security, Privacy & PWA Hardening]
    P12 --> P13[Phase 13: Production Deployment]
```

### Dependency Map
- **Phase 1 (Models)** is the prerequisite for all phases.
- **Phase 2 (Auth)** is the prerequisite for all user-owned actions.
- **Phase 3 (Habits)** and **Phase 4 (Tasks)** can be built sequentially; both feed into **Phase 6 (Scoring)**.
- **Phase 5 (Focus Timer)** depends on Tasks (linking sessions to tasks).
- **Phase 6 (Events & Scoring)** is the prerequisite for **Phase 7 (Heatmap)**, **Phase 8 (XP)**, and **Phase 11 (AI Coach)**.
- **Phase 9 (Leaderboard)** depends on Phase 6 (requires the normalized weekly score).
- **Phase 10 (Monetization)** can be integrated once core usage limits (3 habits, 1 goal, 10 tasks) are established.

---

## 11. Exact First Implementation Tasks (Phase 1 Action Plan)

When you approve proceeding to Phase 1, the exact tasks will be executed in this sequence:

1. **Brand & Constants Update:**
   - Update `client/src/utils/constants.js` with:
     - `APP_NAME = 'Student OS'`
     - Categories: `study`, `fitness`, `skills`, `health`, `personal`, `custom`
     - Pricing passes: `Free`, `1 Month (₹99)`, `3 Months (₹249)`, `6 Months (₹449)`.
   - Update `README.md` and page titles.
2. **User Schema Update (`server/src/models/User.js`):**
   - Add `username` (unique, lowercase, alphanumeric).
   - Add `visibility` (`private`, `friends_only`, `public`).
   - Add `role` (`student`, `admin`).
   - Add `focusAreas` array.
3. **Core Missing Schemas Creation:**
   - `server/src/models/Task.js`: Planner tasks with due dates, priority, and habit/goal linking.
   - `server/src/models/FocusSession.js`: Focus timer records with duration validation.
   - `server/src/models/ActivityEvent.js`: Event stream with `localDate`.
   - `server/src/models/XpLedger.js`: Immutable XP audit ledger with unique `sourceEventId`.
   - `server/src/models/Friendship.js`: Social connections with unique pair index.
   - `server/src/models/Payment.js`: Payment transaction audit trail.
4. **Existing Schemas Adjustment:**
   - `Habit.js`: Update category enum to match PRD.
   - `Subscription.js`: Support 1, 3, and 6-month prepaid access plans.
   - `index.js`: Export all models in a clean barrel.
5. **Model Verification Script:**
   - Run a non-destructive script to verify all Mongoose schemas compile and build indexes without error.

# Student OS — UI Redesign Phase 1: Design System & Shared Components

Act as a senior frontend engineer and product designer.

We have completed the visual audit of Student OS. Now implement Phase 1 of the redesign.

## Objective

Transform the existing visual foundation from a generic dark dashboard into a premium, polished academic productivity SaaS.

The approved visual direction is:

**Obsidian + Academic Emerald**

The interface should feel calm, focused, precise, modern and professional.

## Part A — Global Design Tokens

Inspect and update:

`client/src/index.css`

Establish a consistent design system using CSS variables.

### Color palette

Canvas: `#080B11`

Subtle surface: `#0E121A`

Primary surface: `#131823`

Elevated surface: `#1A2130`

Hover surface: `#222B3D`

Primary text: `#F8FAFC`

Secondary text: `#94A3B8`

Muted text: `#64748B`

Brand emerald: `#10B981`

Muted emerald: `#064E3B`

Focus amber: `#F59E0B`

Urgency red: `#EF4444`

Study indigo: `#6366F1`

Use accent colors selectively. Emerald must not appear on every badge, icon, chart or container.

### Typography

Use a professional, readable font system.

Preferred:
- Plus Jakarta Sans for interface typography.
- JetBrains Mono for timers and numerical data.

If external font loading is unavailable, provide sensible fallback fonts.

Establish consistent typography for:
- Page headings.
- Section headings.
- Body text.
- Labels.
- Metadata.
- Numerical metrics.

Use tabular numbers for timers, scores, dates and counters.

### Spacing and geometry

Use a consistent 4px/8px spacing system.

- Standard card radius: 12px.
- Modal radius: 16px.
- Buttons and inputs: 8px.
- Compact badges: 6px.
- Standard controls: approximately 38–40px height.
- Compact rows: approximately 36–40px height.

Use subtle borders and restrained shadows.

Avoid unnecessary gradients, glow effects and excessive rounded containers.

## Part B — Shared Components Redesign

Inspect and redesign the existing components:

1. `Card.jsx`
2. `Button.jsx`
3. `Badge.jsx`
4. `StatCard.jsx`
5. `Modal.jsx`
6. `ProgressBar.jsx`
7. `EmptyState.jsx`

### Design requirements

**Card**
- Clean surface hierarchy.
- Subtle borders.
- No unnecessary neon glow.
- Support existing props and variants.

**Button**
- Clear primary, secondary, ghost and danger variants.
- Consistent sizing.
- Refined hover, active, focus and disabled states.
- No excessive colored shadows.

**Badge**
- Compact and readable.
- Use neutral colors for ordinary metadata.
- Reserve semantic colors for meaningful statuses.

**StatCard**
- Better hierarchy between label, value and supporting information.
- Tabular numerical values.
- Avoid making every metric look equally important.

**Modal**
- Consistent surface, border and spacing.
- Refined backdrop.
- Accessible focus and keyboard behavior.
- Preserve existing open/close functionality.

**ProgressBar**
- Thin and refined.
- Clear contrast.
- Preserve existing progress calculations and props.

**EmptyState**
- Compact, intentional design.
- Avoid oversized dashed containers.
- Preserve existing actions and messages.

## Part C — Compatibility Requirements

This is a visual redesign, not a feature rewrite.

- Inspect every component's current props and usage before editing.
- Maintain backward compatibility with all existing pages.
- Do not break existing interactions.
- Do not remove component variants.
- Do not modify page layouts in this phase.
- Do not change business logic or mock data.
- Do not modify authentication or backend code.
- Do not introduce unnecessary dependencies.
- Do not create duplicate components when existing ones can be improved.

If a proposed change requires modifying many page files, avoid it in this phase.

## Part D — Quality Verification

After implementation:

1. Run frontend lint.
2. Run production build.
3. Fix all errors introduced by your changes.
4. Check all existing component usages for compatibility.
5. Confirm mobile responsiveness has not regressed.

## Final Report

Provide:
- Files modified.
- New design tokens.
- Component-level changes.
- Any compatibility issues discovered.
- Lint and build results.
- Remaining limitations.

Stop after Phase 1. Do not start the app shell or individual page redesign.
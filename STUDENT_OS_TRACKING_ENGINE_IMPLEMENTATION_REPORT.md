# Student OS — Milestone 3: Tracking Engine Implementation Report

**Date:** 2026-12-12  
**Milestone:** 3 — Focus Timer + Productivity Score + Yearly Heatmap  
**Status:** Backend & Frontend Implemented and Verified (Interactive Browser E2E Not Run)

---

## 1. Reused Architecture & Models

Milestone 3 was built directly on top of the existing Student OS models, utilities, and UI components without duplicating schemas or creating parallel data pipelines:

- **Models reused:**
  - `server/src/models/FocusSession.js` (`targetDurationSeconds` 180–10800, `actualDurationSeconds`, `isValidForScoring`, `localDate`, `status`)
  - `server/src/models/ActivityEvent.js` (canonical `(userId, eventType, sourceId)` unique index, `focus_completed` / `habit_completed` / `task_completed` events)
  - `server/src/models/XpLedger.js` (`reason: 'focus_block'`, `sourceEventId` unique index, `originalLedgerId` partial unique index)
  - `server/src/models/Habit.js`, `HabitLog.js`, `Task.js`, `User.js`
- **Utilities & Middleware reused:**
  - `server/src/middleware/auth.middleware.js` (`requireAuth`)
  - `server/src/utils/dbTransaction.js` (`runWithOptionalTransaction`)
  - `server/src/utils/date.js` (`resolveValidTimeZone`, `getLocalDateString`)
  - `server/src/utils/habitSchedule.js` (`isHabitScheduledOnDate`)
  - `server/src/utils/errors.js` (`AppError`)
- **Frontend UI components reused:**
  - `Card`, `Badge`, `Button`, `StatCard`, `ProgressBar`, `EmptyState`, and `tasksApi` / `getApiErrorMessage` from `client/src/services/api.js`.

---

## 2. Files Created & Modified

### Backend Files Created
1. `server/src/validators/focus.validator.js` — `validateSessionIdParam`, `validateStartFocusBody`, `validateCompleteFocusBody`
2. `server/src/services/focus.service.js` — Focus session lifecycle, server elapsed-time anti-cheat, atomic `in_progress -> completed` transition, `ActivityEvent` sync, and +1 XP / 5m with 60 XP/day cap
3. `server/src/controllers/focus.controller.js` — `startSession`, `completeSession`, `cancelSession`, `getSessions`, `getStats`
4. `server/src/routes/focus.routes.js` — Mounted under `/api/focus` with `requireAuth`
5. `server/src/services/analytics.service.js` — `computeWeightedProductivityScore`, `getProductivityScore`, `getAnalyticsSummary`
6. `server/src/controllers/analytics.controller.js` — `getScore`, `getSummary`
7. `server/src/routes/analytics.routes.js` — Mounted under `/api/analytics` with `requireAuth`
8. `server/src/services/activity.service.js` — `getYearlyHeatmap` aggregating `ActivityEvent` and `FocusSession` minutes by `localDate`
9. `server/src/controllers/activity.controller.js` — `getHeatmap`
10. `server/src/routes/activity.routes.js` — Mounted under `/api/activity` with `requireAuth`
11. `server/src/scripts/testTrackingEngine.js` — 17-test live MongoDB + formula + concurrency + XP cap + heatmap test suite

### Backend Files Modified
1. `server/src/routes/index.js` — Mounted `/focus`, `/analytics`, `/activity`

### Frontend Files Modified
1. `client/src/services/api.js` — Added `focusApi`, `analyticsApi`, and `activityApi`
2. `client/src/pages/FocusMode.jsx` — Connected to `focusApi` and `tasksApi`; restores active persisted sessions on reload; fixed `<ProgressBar value={goalProgressPercentage} />` prop; removed mock data
3. `client/src/pages/Analysis.jsx` — Connected to `analyticsApi.getSummary`; renders dynamic redistributed weights, real Recharts trend/distribution charts, and real `domainBreakdown`; removed mock data
4. `client/src/pages/YearlyActivity.jsx` — Connected to `activityApi.getHeatmap`; renders full 365/366-day GitHub-style calendar heatmap with year navigation, click drill-down, and empty state for new users; removed mock data

---

## 3. API Endpoints Implemented

### Focus Timer (`/api/focus`)
| Method | Endpoint | Purpose |
|---|---|---|
| `POST` | `/api/focus/start` | Start and persist a new `in_progress` focus session (Pomodoro 25/5 or custom 3–180 min) |
| `POST` | `/api/focus/:sessionId/complete` | Complete session with server elapsed-time anti-cheat, `ActivityEvent` creation, and XP award |
| `POST` | `/api/focus/:sessionId/cancel` | Cancel/abandon an `in_progress` session (`discarded`) |
| `GET` | `/api/focus/sessions` | Retrieve authenticated user's session history |
| `GET` | `/api/focus/stats` | Retrieve today's and weekly focus minutes, session count, and XP earned today |

### Productivity Score & Analytics (`/api/analytics`)
| Method | Endpoint | Purpose |
|---|---|---|
| `GET` | `/api/analytics/score` | Compute today's productivity score in the user's timezone |
| `GET` | `/api/analytics/summary?range=7d\|30d\|90d` | Return productivity score, component scores, dynamic weights, time-series `chartData`, and `domainBreakdown` |

### Yearly Activity Heatmap (`/api/activity`)
| Method | Endpoint | Purpose |
|---|---|---|
| `GET` | `/api/activity/heatmap?year=YYYY` | Return all 365/366 `localDate` entries for the selected year, intensity levels `0..4`, and summary counts |

---

## 4. Productivity Score Formula & Dynamic Weight Redistribution

- Implemented `Score = 0.50H + 0.30T + 0.20F` in `server/src/services/analytics.service.js`:
  - `H`: Habit consistency computed from scheduled habits in the user's timezone, excluding unscheduled days and paused/archived periods.
  - `T`: Task completion rate.
  - `F`: Focus target completion (`focusMinutes / dailyFocusTargetMinutes`, capped at 100%).
- When any component has no denominator (`null`, e.g., zero scheduled habits or zero tasks), its weight is dynamically redistributed proportionally across the remaining active components; if all three are empty, score returns `0`.
- Frontend (`Analysis.jsx`) displays backend-computed scores and weights directly with zero duplicate client-side score or XP math.

---

## 5. Focus XP & Anti-Cheat Behavior

- **Minimum valid duration:** Sessions under `180` seconds (`3` minutes) are rejected from scoring/XP (`400`).
- **Server elapsed-time anti-cheat:** Reported `actualDurationSeconds` cannot exceed server-measured elapsed wall-clock time since `startedAt` (with small clock-skew tolerance); manipulated durations are rejected (`400`).
- **Atomic completion & idempotency:** Transitioning `in_progress -> completed` is guarded atomically; concurrent completion requests cannot create duplicate `ActivityEvent` records or award duplicate XP.
- **XP rate & daily cap:** Awards `+1 XP` per `5` completed focus minutes, capped at `60 XP/day` per user in their local calendar date (`XpLedger` `reason: 'focus_block'`).

---

## 6. Yearly Activity Heatmap Aggregation

- Queries canonical `ActivityEvent` (`habit_completed`, `task_completed`, `focus_completed`) and valid completed `FocusSession` documents grouped by `localDate` for the requested year.
- Emits every calendar day in the year (`365` or `366` in leap years), computing `intensity` (`0` to `4`) and summary metrics (`activeDaysCount`, `totalHabits`, `totalTasks`, `totalFocusHours`, `currentStreak`, `longestStreak`).
- New users with zero activity receive a clean empty heatmap (`activeDaysCount: 0`) triggering the `EmptyState` in `YearlyActivity.jsx`.

---

## 7. Verification Results

All checks below were executed after the final code edit:

| Check | Scope | Result |
|---|---|---|
| `node -c` on all 12 Milestone 3 server files | Backend syntax check | **PASS** (12/12 files valid) |
| `node server/src/scripts/testTrackingEngine.js` (Host) | Formula, redistribution, focus anti-cheat, concurrency, 60 XP/day cap, cross-user 404, analytics & heatmap endpoints | **17/17 PASS** (0 failed) |
| `node server/src/scripts/testTasks.js` (Host) | Task CRUD, XP award/reversal, concurrency regression | **16/16 PASS** (0 failed) |
| `node server/src/scripts/testHabitCrud.js` (Host) | Habit CRUD regression | **18/18 PASS** (0 failed) |
| `node server/src/scripts/testHabitCheckin.js` (Host) | Habit check-in, undo, streaks, XP regression | **16/16 PASS** (0 failed) |
| `node server/src/scripts/testAuth.js` | Auth password, JWT, middleware, validation, error handler regression | **38/38 PASS** (0 failed) |
| `npm --prefix client run lint` (`oxlint`) | Frontend lint across 39 files | **0 errors** (1 pre-existing warning in `src/context/AuthContext.jsx` only; 0 warnings in Milestone 3 files) |
| `npm --prefix client run build` (`vite build`) | Frontend production bundle | **PASS** (`dist/assets/index-etx9d12Y.js` built in 564ms) |

---

## 8. Known Blockers & Remaining Manual Verification

- **Interactive Browser E2E Not Run:** Chrome remote debugging (`DevToolsActivePort`) is unavailable in this environment, so live interactive browser verification (timer countdown ticks across page refresh, Recharts hover tooltips, and interactive heatmap click drill-down in a real browser) has **not** been executed and remains for manual browser testing.

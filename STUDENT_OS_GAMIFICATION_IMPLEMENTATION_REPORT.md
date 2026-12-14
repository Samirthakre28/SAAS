# Student OS — Milestone 4: Gamification Engine Implementation Report

**Date:** 2026-12-12  
**Milestone:** 4 — XP & Levels, Achievements, Friends, and Weekly Leaderboard  
**Status:** Backend & Frontend Implemented and Verified (Interactive Browser E2E Not Run)

---

## 1. Files Created & Modified

### Backend Files Created
1. `server/src/models/UserAchievement.js` — Persists unlocked achievements with unique `(userId, achievementKey)` index and `unlockedAt` timestamp.
2. `server/src/services/xp.service.js` — Computes total/daily/weekly XP from immutable `XpLedger` entries (handling negative reversal entries), level progression curve, rank tiers, and timezone-aware week boundaries.
3. `server/src/services/achievement.service.js` — Defines 12 achievements across `habits`, `tasks`, `focus`, `streaks`, and `milestones`; evaluates user metrics; unlocks qualifying badges atomically/idempotently with `UserAchievement` + `XpLedger`.
4. `server/src/services/friend.service.js` — Username search, friend request creation, accept/reject/cancel/remove flows, self-friendship prevention, duplicate protection, and privacy filtering.
5. `server/src/services/leaderboard.service.js` — Weekly XP ranking (`friends` and `global` opt-in scopes) with deterministic tie-breaking and privacy enforcement.
6. `server/src/validators/friend.validator.js` — `validateFriendshipIdParam`, `validateFriendRequestBody`.
7. `server/src/controllers/xp.controller.js` — `getXpSummary`.
8. `server/src/controllers/achievement.controller.js` — `getAchievements`.
9. `server/src/controllers/friend.controller.js` — `listFriends`, `searchUsers`, `createFriendRequest`, `acceptRequest`, `rejectRequest`, `cancelRequest`, `deleteFriend`.
10. `server/src/controllers/leaderboard.controller.js` — `getLeaderboard`.
11. `server/src/routes/xp.routes.js` — `/api/xp` routes protected by `requireAuth`.
12. `server/src/routes/achievement.routes.js` — `/api/achievements` routes protected by `requireAuth`.
13. `server/src/routes/friend.routes.js` — `/api/friends` routes protected by `requireAuth`.
14. `server/src/routes/leaderboard.routes.js` — `/api/leaderboard` routes protected by `requireAuth`.
15. `server/src/scripts/testGamification.js` — 13-test live MongoDB integration & concurrency suite.

### Backend Files Modified
1. `server/src/models/XpLedger.js` — Added `'achievement_unlock'` to `XP_REASONS`.
2. `server/src/models/index.js` — Exported `UserAchievement`.
3. `server/src/routes/index.js` — Mounted `/xp`, `/achievements`, `/friends`, `/leaderboard`.

### Frontend Files Modified
1. `client/src/services/api.js` — Added `xpApi`, `achievementsApi`, `friendsApi`, `leaderboardApi`.
2. `client/src/pages/Achievements.jsx` — Connected to `achievementsApi.list()` and `xpApi.getSummary()`; removed mock data.
3. `client/src/pages/Friends.jsx` — Connected to `friendsApi`, `leaderboardApi`, `xpApi`, and `useAuth()`; removed mock data.
4. `client/src/layouts/AppLayout.jsx` — Connected sidebar XP & level pill to `xpApi.getSummary()`; removed `mockUser`.
5. `client/src/pages/Overview.jsx` — Connected welcome header to `useAuth()` and added live Gamification Snapshot cards (Level & XP Progress, Recent Achievements, Friends & Weekly Rank).

---

## 2. APIs Implemented

| Module | Method | Endpoint | Purpose |
|---|---|---|---|
| XP & Levels | `GET` | `/api/xp/summary` | Total/daily/weekly XP, level progression, rank tier, and `XpLedger` history |
| Achievements | `GET` | `/api/achievements` | Evaluates qualifying milestones, unlocks new badges idempotently, and returns all badges + progress |
| Friends | `GET` | `/api/friends` | Lists accepted friends, incoming requests, and outgoing requests |
| Friends | `GET` | `/api/friends/search?q=...` | Privacy-aware username search |
| Friends | `POST` | `/api/friends/request` | Send friend request by `addresseeId` or `username` |
| Friends | `POST` | `/api/friends/:friendshipId/accept` | Accept incoming pending request (recipient only) |
| Friends | `POST` | `/api/friends/:friendshipId/reject` | Reject incoming pending request (recipient only) |
| Friends | `DELETE` | `/api/friends/:friendshipId/cancel` | Cancel outgoing pending request (sender only) |
| Friends | `DELETE` | `/api/friends/:friendshipId` | Remove accepted friend (participant only) |
| Leaderboard | `GET` | `/api/leaderboard?scope=friends\|global` | Weekly XP ranking, current user rank, and week boundaries |

---

## 3. XP & Level Calculations

- **Immutable Ledger Aggregation:** `totalXp`, `dailyXp`, and `weeklyXp` are computed server-side by summing `xpDelta` across `XpLedger` entries for `userId` (negative reversal entries such as `habit_reversal` and `task_reversal` subtract cleanly, clamped to `>= 0`).
- **Level Curve (`xp.service.js`):**
  - `getLevelThreshold(level) = level <= 1 ? 0 : 50 * (level - 1) * (level + 2)` (Level 1 = `0`, Level 2 = `200`, Level 3 = `500`, Level 4 = `900`, etc.).
  - Rank Tiers: Tier I (`Starter`, L1–2), Tier II (`Focused Builder`, L3–4), Tier III (`Dedicated Scholar`, L5–7), Tier IV (`Consistent Scholar`, L8–10), Tier V (`Academic Master`, L11+).
- **Timezone Week Boundaries:** `getWeekDateBounds` computes `weekStartDate` and `weekEndDate` in the user's configured IANA timezone (default `Asia/Kolkata`) and `preferences.weekStartsOn` (`monday` or `sunday`).

---

## 4. Achievement Rules

- 12 deterministic badge definitions across `habits`, `tasks`, `focus`, `streaks`, and `milestones`:
  - `first_habit` (+50 XP), `habit_builder_10` (+100 XP), `habit_master_50` (+200 XP)
  - `first_task` (+50 XP), `task_finisher_15` (+150 XP), `task_crusher_50` (+250 XP)
  - `deep_focus_60` (+100 XP), `focus_marathon_600` (+250 XP)
  - `streak_3_day` (+75 XP), `streak_7_day` (+150 XP)
  - `xp_collector_500` (+100 XP), `active_days_7` (+200 XP)
- **Idempotency & Concurrency Protection:** `UserAchievement` enforces unique `(userId, achievementKey)` and `XpLedger` enforces unique `sourceEventId` (`achievement:<userId>:<achievementKey>`). Concurrent unlock calls handle `E11000` duplicate errors gracefully and never award XP twice.

---

## 5. Friend Workflow & Privacy Rules

- Prevents self-friendship (`400 SELF_FRIENDSHIP_PROHIBITED`) and duplicate pending/accepted/blocked requests (`409` / `403`) via `Friendship.pairHash`.
- Enforces strict role checks: only `addresseeId` can accept/reject (`403`), only `requesterId` can cancel (`403`), and only participants can remove (`403`).
- Search hides `visibility: 'private'` accounts from partial substring queries (only exact username match allowed) and never exposes `email`, `passwordHash`, `role`, or private habit/task titles.

---

## 6. Leaderboard Rules

- **Friends scope:** Ranks the current user and accepted friends (excluding friends who opted out via `preferences.leaderboardOptIn === false`).
- **Global scope:** Ranks only active users with `visibility` in `['public', 'friends']` and `preferences.leaderboardOptIn === true`.
- **Deterministic tie-breaking:** `weeklyXp` descending -> `totalXp` descending -> `username` ascending -> `userId` ascending.

---

## 7. Verification Results

| Check | Scope | Result |
|---|---|---|
| `node -c` on all 18 Milestone 4 server files | Backend syntax check | **PASS** |
| `node server/src/scripts/testGamification.js` (Host) | Level curve, week bounds, XP reversals, concurrent achievement unlocks, friend lifecycle, privacy, cross-user auth, leaderboard tie-breaking | **13/13 PASS** (0 failed) |
| `node server/src/scripts/testTrackingEngine.js` (Host) | Focus, analytics, heatmap regression | **17/17 PASS** (0 failed) |
| `node server/src/scripts/testTasks.js` (Host) | Task management & XP regression | **16/16 PASS** (0 failed) |
| `node server/src/scripts/testHabitCrud.js` (Host) | Habit CRUD regression | **18/18 PASS** (0 failed) |
| `node server/src/scripts/testHabitCheckin.js` (Host) | Habit check-in, undo & XP regression | **16/16 PASS** (0 failed) |
| `node server/src/scripts/testAuth.js` | Auth regression | **38/38 PASS** (0 failed) |
| `npm --prefix client run lint` (`oxlint`) | Frontend lint across 39 files | **0 errors** (1 pre-existing warning in `src/context/AuthContext.jsx`; 0 warnings in Milestone 4 files) |
| `npm --prefix client run build` (`vite build`) | Frontend production bundle | **PASS** (`dist/assets/index-DEzAjviv.js` built in 618ms) |

---

## 8. Known Blockers

- **Interactive Browser E2E Not Run:** Chrome remote debugging (`DevToolsActivePort`) is unavailable in this environment, so interactive browser testing of `Achievements.jsx`, `Friends.jsx`, `AppLayout.jsx`, and `Overview.jsx` was not executed and remains for manual verification.

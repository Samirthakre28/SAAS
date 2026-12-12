# Student OS — Phase 3, Step 2: Habit Data Model & API Design

**Date:** December 11, 2026  
**Scope:** Read-only data model, business rules, integrity, and API contract design for the Habits Engine.  
**Verified Against:**
- `server/src/models/Habit.js`
- `server/src/models/HabitLog.js`
- `server/src/models/ActivityEvent.js`
- `server/src/models/XpLedger.js`
- `server/src/models/User.js`

---

## Part A — Existing Schema Documentation

### 1. `Habit` (`server/src/models/Habit.js`)

| Field Name | Data Type | Required / Optional | Default Value | Validation | Purpose | Relationships |
|---|---|---|---|---|---|---|
| `userId` | `ObjectId` | Required | — | Valid `ObjectId` | Identifies owning student | Ref `User` (`index: true`) |
| `title` | `String` | Required | — | `trim`, `minlength: 1`, `maxlength: 120` | Primary habit name | — |
| `name` | `String` | Optional | — | `trim` | Legacy HabitFlow mirror of `title` | — |
| `description` | `String` | Optional | `''` | `trim`, `maxlength: 500` | Supporting notes | — |
| `category` | `String` | Required | `'study'` | `lowercase`, `trim`, enum `['study','fitness','skills','health','personal','custom']` | Categorizes habit | — |
| `scheduleType` | `String` | Required | `'daily'` | `lowercase`, `trim`, enum `['daily','weekdays','custom_weekly']` | Defines recurrence mode | — |
| `frequency` | `String` | Optional | `'daily'` | `lowercase`, `trim` | Legacy HabitFlow mirror of `scheduleType` | — |
| `selectedWeekdays` | `[Number]` | Optional | `[0,1,2,3,4,5,6]` | Integers `0..6` (Sun=0, Sat=6) | Active weekdays | — |
| `scheduledDays` | `[Number]` | Optional | `[0,1,2,3,4,5,6]` | None | Legacy mirror of `selectedWeekdays` | — |
| `targetValue` | `Number` | Required | `1` | `min: 0` | Daily numeric target (`1` for boolean) | — |
| `target` | `Number` | Optional | `1` | None | Legacy mirror of `targetValue` | — |
| `targetUnit` | `String` | Required | `'boolean'` | `trim`, `lowercase`, `maxlength: 30` | `'boolean'` or unit (`'minutes'`, `'pages'`) | — |
| `unit` | `String` | Optional | `'boolean'` | None | Legacy mirror of `targetUnit` | — |
| `startDate` | `String` | Required | — | Regex `/^\d{4}-\d{2}-\d{2}$/` | Local start date (`YYYY-MM-DD`) | — |
| `endDate` | `String` | Optional | `null` | `null` or `/^\d{4}-\d{2}-\d{2}$/` | Optional local end date | — |
| `reminderTime` | `String` | Optional | `null` | `trim`, `/^([01]\d\|2[0-3]):([0-5]\d)$/` | 24-hour `HH:mm` reminder | — |
| `reminder` | `{ enabled, time }` | Optional | `{ false, null }` | None | Legacy reminder object | — |
| `icon` | `String` | Optional | `'check-circle'` | `trim` | UI icon key | — |
| `color` | `String` | Optional | `'#10B981'` | `trim` | Hex display color | — |
| `status` | `String` | Required | `'active'` | `lowercase`, `trim`, enum `['active','paused','archived']` | Lifecycle state (`index: true`) | — |
| `goalId` | `ObjectId` | Optional | `null` | Valid `ObjectId` or `null` | Optional linked goal | Ref `Goal` (`index: true`) |
| `sortOrder` | `Number` | Optional | `0` | None | Custom list ordering | — |
| `createdAt` / `updatedAt` | `Date` | Auto | Auto | Mongoose `timestamps: true` | Audit timestamps | — |

#### `Habit` Indexes & Hooks
- **Single-field indexes:** `userId`, `status`, `goalId`.
- **Compound indexes:**
  - `{ userId: 1, status: 1, sortOrder: 1 }` — optimizes fetching a user's active habits in display order.
  - `{ userId: 1, category: 1 }` — optimizes category filtering.
  - `{ userId: 1, goalId: 1 }` — optimizes goal-linked habit lookups.
- **Hook (`pre('validate')`, lines 171–184):** Synchronizes `title` $\leftrightarrow$ `name`, `targetValue` $\leftrightarrow$ `target`, `targetUnit` $\leftrightarrow$ `unit`, copies `selectedWeekdays` $\rightarrow$ `scheduledDays`, and mirrors `reminderTime` $\rightarrow$ `reminder`. *Note:* Does **not** run on `findOneAndUpdate` and does not sync `scheduleType` $\leftrightarrow$ `frequency`.

---

### 2. `HabitLog` (`server/src/models/HabitLog.js`)

| Field Name | Data Type | Required / Optional | Default Value | Validation | Purpose | Relationships |
|---|---|---|---|---|---|---|
| `userId` | `ObjectId` | Required | — | Valid `ObjectId` | Owning student (`index: true`) | Ref `User` |
| `habitId` | `ObjectId` | Required | — | Valid `ObjectId` | Parent habit (`index: true`) | Ref `Habit` |
| `scheduledDate` | `String` | Required | — | Regex `/^\d{4}-\d{2}-\d{2}$/` | Canonical local date (`index: true`) | — |
| `date` | `Date` | Optional | — | Setter `normalizeToUtcMidnight` | Legacy UTC midnight `Date` | — |
| `status` | `String` | Required | `'pending'` | Enum `['completed','missed','skipped','pending']` | Day status (`index: true`) | — |
| `completed` | `Boolean` | Optional | `false` | None | Legacy boolean mirror | — |
| `actualValue` | `Number` | Optional | `0` | `min: 0` | Logged quantity for measurable habits | — |
| `value` | `Number` | Optional | `0` | `min: 0` | Legacy mirror of `actualValue` | — |
| `note` | `String` | Optional | `''` | `trim`, `maxlength: 1000` | Optional reflection note | — |
| `completedAt` | `Date` | Optional | `null` | None | Exact completion timestamp | — |
| `createdAt` / `updatedAt` | `Date` | Auto | Auto | Mongoose `timestamps: true` | Audit timestamps | — |

#### `HabitLog` Indexes & Hooks
- **Unique compound index:** `{ habitId: 1, scheduledDate: 1 }` (`unique: true`, line 111) — guarantees at most one log per habit per local date.
- **Query compound indexes:**
  - `{ userId: 1, scheduledDate: 1, status: 1 }` — fast daily dashboard & productivity score queries.
  - `{ habitId: 1, scheduledDate: -1 }` — fast reverse-chronological history for streak computation.
- **Hook (`pre('validate')`, lines 90–108):**
  - Syncs `scheduledDate` $\leftrightarrow$ `date` (UTC midnight).
  - Sets `completed = true` and `completedAt = new Date()` when `status === 'completed'`, otherwise `completed = false` and `completedAt = null`.
  - Syncs `actualValue` $\leftrightarrow$ `value`, **but** uses truthy `if (this.actualValue && !this.value)` (bug when `actualValue === 0`).

---

## Part B — Habit Business Rules

1. **Boolean vs. Measurable Habits:**
   - **Boolean:** `targetUnit === 'boolean'` and `targetValue === 1`. Completing sets `actualValue = 1`, `status = 'completed'`.
   - **Measurable:** `targetUnit !== 'boolean'` (e.g., `'minutes'`, `'pages'`, `'litres'`) and `targetValue >= 1`. Any `actualValue >= 0` is stored; `status` automatically becomes `'completed'` when `actualValue >= targetValue`, and `'pending'` when `0 <= actualValue < targetValue` (unless explicitly marked `'skipped'`).
2. **Daily, Weekdays & Custom Weekly Schedules:**
   - `'daily'` $\rightarrow$ `selectedWeekdays` normalized to `[0, 1, 2, 3, 4, 5, 6]`.
   - `'weekdays'` $\rightarrow$ `selectedWeekdays` normalized to `[1, 2, 3, 4, 5]` (Mon–Fri).
   - `'custom_weekly'` $\rightarrow$ `selectedWeekdays` must contain 1 to 7 unique integers in `0..6`.
3. **Start Date & Optional End Date:**
   - `startDate` (`YYYY-MM-DD`) defaults to the user's current local date if omitted.
   - If `endDate` is provided, `endDate >= startDate` is strictly enforced. Dates before `startDate` or after `endDate` are unscheduled.
4. **Paused & Archived Habits:**
   - `'active'`: Included in daily lists, eligible denominators for Productivity Score, and streak evaluation.
   - `'paused'`: Hidden from active daily check-in obligation, excluded from missed-day/score penalties, and **preserves** prior streak history without breaking it during the pause.
   - `'archived'`: Soft-deleted from daily workflows; historical logs remain intact for past analytics/heatmap accuracy.
5. **Scheduled Date & User Timezone:**
   - Every user has an IANA `timezone` (`User.timezone`, default `'Asia/Kolkata'`).
   - "Today" is always computed server-side using the user's `timezone` (via `Intl.DateTimeFormat('en-CA', { timeZone })` $\rightarrow$ `YYYY-MM-DD`). All `HabitLog.scheduledDate` values represent local calendar dates in that timezone.
6. **Completion & Incomplete States:**
   - `'completed'`: Target met (`actualValue >= targetValue`, or boolean checked).
   - `'pending'`: Scheduled for today/active, not yet completed (or partially logged measurable value `< targetValue`).
   - `'skipped'`: Intentionally rested; excluded from missed penalties and preserves streaks (no XP awarded).
   - `'missed'`: Scheduled past date with no `'completed'` or `'skipped'` log.
7. **Editing & Undoing a Completion:**
   - **Edit:** Updating `actualValue` or `note` on an existing `HabitLog`. If `actualValue` drops below `targetValue`, transition `status` from `'completed'` back to `'pending'` and trigger undo side effects.
   - **Undo:** Transitions `HabitLog` from `'completed'` to `'pending'` (`completed: false`, `completedAt: null`, `actualValue: 0`), deletes the day's `'habit_completed'` `ActivityEvent`, and creates a `-10 XP` reversal entry in `XpLedger`.
8. **Current Streak & Longest Streak:**
   - Walk scheduled dates from `habit.startDate` up to `min(todayLocalDate, habit.endDate || todayLocalDate)`.
   - Unscheduled weekdays and `'skipped'` days are **neutral** (neither increment nor break the streak).
   - `'completed'` increments `runningStreak`; `longestStreak = max(longestStreak, runningStreak)`.
   - A past scheduled day without `'completed'` or `'skipped'` resets `runningStreak = 0`.
   - *Grace for Today:* If `todayLocalDate` is scheduled and still `'pending'`, `currentStreak` equals the active streak ending on the most recent prior scheduled day (so today's uncompleted check-in doesn't show `0` all morning!).
9. **Handling Missed & Unscheduled Days:**
   - Unscheduled days are never stored as `'missed'` and are excluded from adherence denominators ($H$).
   - No negative XP is ever deducted for missed days ("no-guilt mechanics").
10. **Logging Past Scheduled Dates:**
    - **Rule:** Allow logging/editing for `todayLocalDate` and **yesterday** (`today - 1 day`, within `[startDate, endDate]`) to accommodate late-night study sessions past midnight.
    - **Reject** future dates (`scheduledDate > todayLocalDate`) and dates older than 1 day (or configurable 7-day window without XP) to prevent retroactive XP/leaderboard farming.

---

## Part C — Data Integrity Analysis & Solutions

| Audit Issue | Verified in Code? | Safest Solution | Trade-Offs |
|---|---|---|---|
| `endDate` precedes `startDate` | **Yes** (`Habit.js:102-114` has no cross-field check) | Add `pre('validate')` check in `Habit.js` + service validation ensuring `endDate >= startDate`. | None; strictly prevents impossible date ranges. |
| Measurable `targetValue` validity | **Yes** (`Habit.js:81` has `min: 0`) | Change `Habit.js` `targetValue` `min` to `1` (or `>= 1` for measurable, `1` for boolean) and validate integer/decimal bounds in service. | Prevents divide-by-zero in progress %, disallows `0`-target habits. |
| `0` accepted as valid `actualValue` | **Yes** (`HabitLog.js:106` uses `if (this.actualValue && !this.value)`) | Replace truthy check with `this.actualValue !== undefined` and explicitly set `actualValue`, `value`, `completed`, `completedAt` in service upserts. | Slightly more verbose service code, eliminates stale `value` bugs. |
| `weekdays` schedule `selectedWeekdays` | **Yes** (`Habit.js:65` defaults to `[0..6]`) | Normalize `selectedWeekdays` in `Habit.pre('validate')` and service: `'daily'` $\rightarrow$ `[0..6]`, `'weekdays'` $\rightarrow$ `[1..5]`. | Overwrites client-sent `selectedWeekdays` when `'daily'`/`'weekdays'` is chosen, guaranteeing consistency. |
| Duplicate `HabitLog` prevention | **Protected** (`HabitLog.js:111` unique index `{ habitId: 1, scheduledDate: 1 }`) | Use atomic `HabitLog.findOneAndUpdate({ habitId, scheduledDate }, { $set: ... }, { upsert: true, new: true })` and handle `11000` race retries. | Requires explicit field sync in service since `pre('validate')` doesn't run on `findOneAndUpdate`. |
| `ActivityEvent` & `XpLedger` undo/re-complete | **Yes** (`XpLedger.js:32, 70-78, 84` + `ActivityEvent.js:57`) | 1. Fix `XpLedger.js` duplicate `originalLedgerId` index & Mongoose 9 `pre('save')` hook.<br>2. On undo: delete `ActivityEvent` (`habit_completed` for `sourceId`), insert `-10 XP` reversal.<br>3. On re-complete: recreate `ActivityEvent`; for `XpLedger`, use sequence-keyed `sourceEventId` (`habit:${habitId}:${date}:${count}`) AND check net XP for that `(habitId, date)` is `<= 0` before awarding `+10 XP`. | Keeps `XpLedger` strictly append-only while allowing safe toggle/re-complete without `11000` crashes or double XP. |
| Never award XP twice for same completion | **Needs service enforcement** | Enforce idempotency key + net-daily XP sum check (`sum(xpDelta) === 0` for that habit+date) inside a MongoDB transaction or atomic guard. | Transactions require replica set in prod; standalone local MongoDB can use atomic `XpLedger` unique `sourceEventId` + net-sum guard. |

---

## Part D — Proposed API Contract

All endpoints require `requireAuth` (`req.user`) and scope all queries by `userId: req.user._id`.

| Operation | Method & Path | Request Body / Query | Response (`200` / `201`) |
|---|---|---|---|
| **Create habit** | `POST /api/habits` | `{ title, description, category, scheduleType, selectedWeekdays, targetValue, targetUnit, startDate, endDate, reminderTime, icon, color, goalId }` | `201 { success: true, data: { habit } }` |
| **List habits** | `GET /api/habits?status=active&category=all` | Query filters (`status`, `category`, `date`) | `200 { success: true, data: { todayLocalDate, habits: [{ ...habit, todayLog, currentStreak, longestStreak, weeklyRhythm }] } }` |
| **Get habit details** | `GET /api/habits/:id` | — | `200 { success: true, data: { habit, currentStreak, longestStreak, completionRate } }` |
| **Update habit** | `PATCH /api/habits/:id` | Partial habit fields | `200 { success: true, data: { habit } }` |
| **Archive habit** | `PATCH /api/habits/:id/archive` | — | `200 { success: true, data: { habit } }` (`status: 'archived'`) |
| **Pause / Resume** | `PATCH /api/habits/:id/status` | `{ status: 'paused' \| 'active' }` | `200 { success: true, data: { habit } }` |
| **Complete habit** | `POST /api/habits/:id/checkin` | `{ scheduledDate?, actualValue?, note? }` | `200 { success: true, data: { log, currentStreak, longestStreak, xpAwarded } }` |
| **Edit completion** | `PATCH /api/habits/:id/logs/:scheduledDate` | `{ actualValue?, status?, note? }` | `200 { success: true, data: { log, currentStreak, longestStreak } }` |
| **Undo completion** | `POST /api/habits/:id/undo` | `{ scheduledDate? }` | `200 { success: true, data: { log, currentStreak, longestStreak, xpReversed } }` |
| **Fetch history** | `GET /api/habits/:id/logs?from=YYYY-MM-DD&to=YYYY-MM-DD` | Date range query | `200 { success: true, data: { logs, stats } }` |

---

## Part E — Final Recommendation

1. **Proposed Final `Habit` Schema:** Keep all existing `Habit.js` fields and legacy mirrors, tighten `targetValue` `min: 1`, normalize `selectedWeekdays` for `'daily'` (`[0..6]`) and `'weekdays'` (`[1..5]`) in `pre('validate')`, and enforce `endDate >= startDate`.
2. **Proposed Final `HabitLog` Schema:** Keep all existing `HabitLog.js` fields and `{ habitId: 1, scheduledDate: 1 }` unique index; fix `pre('validate')` falsy `0` check (`actualValue !== undefined`) and handle all derived fields explicitly in service-layer upserts.
3. **Required Index Changes:**
   - Remove duplicate inline `index: true` / `unique: true` where `schema.index(...)` already exists in `XpLedger.js` (especially `originalLedgerId` line 32 so `{ unique: true, sparse: true }` actually applies), `Friendship.js`, and `Payment.js`.
   - `Habit.js` and `HabitLog.js` indexes are already optimal.
4. **Required Validation Changes:**
   - `Habit.js`: `targetValue` `min: 1`, `endDate >= startDate`, `selectedWeekdays` normalized per `scheduleType`.
   - `XpLedger.js`: Update `pre('save')` hook (lines 70–78) to Mongoose 9 non-callback style (throw error directly instead of `next(err)` / `next()`).
   - Service layer: Validate `Habit` ownership (`{ _id: habitId, userId: req.user._id }`), validate `scheduledDate` in `[startDate, todayLocalDate]` (and within allowed backfill window), and validate `timezone` conversion.
5. **Recommended Implementation Order:**
   1. Fix `XpLedger.js` `pre('save')` hook and duplicate index warnings (`XpLedger.js`, `Friendship.js`, `Payment.js`).
   2. Tighten `Habit.js` and `HabitLog.js` validations.
   3. Create `server/src/utils/date.js` (timezone-aware `YYYY-MM-DD` & streak/schedule helpers).
   4. Create `habit.service.js`, `habit.controller.js`, `habit.routes.js` and mount `/api/habits` in `server/src/routes/index.js`.
   5. Write & run live MongoDB integration tests for all habit flows + XP/ActivityEvent idempotency.
   6. Wire `client/src/pages/Habits.jsx` and `client/src/services/api.js` to `/api/habits`.
6. **Required Tests Before Completion:**
   - Habit CRUD + ownership isolation (User B cannot read/edit/delete/check-in User A's habit $\rightarrow$ 404/403).
   - Schedule normalization (`daily`, `weekdays`, `custom_weekly`) and `endDate < startDate` rejection (`400`).
   - Boolean completion & measurable partial/full progress (`actualValue = 0`, `< target`, `>= target`).
   - Duplicate check-in idempotency (same habit + date never creates 2 `HabitLog` docs and never awards XP twice).
   - Undo & re-complete cycle (updates `HabitLog`, removes/recreates `ActivityEvent`, net XP remains `+10` without `11000` errors).
   - Streak calculation across unscheduled days, `'skipped'` days, and `'paused'` habits ("no-guilt" verification).
   - Timezone boundary test (e.g., `Asia/Kolkata` vs `America/New_York` producing different `todayLocalDate`).

# Student OS — Phase 3: Habit Engine Architecture Audit

**Audit Date:** December 11, 2026  
**Scope:** Read-only architectural, schema, and frontend audit of the Habit & HabitLog subsystem prior to Phase 3 implementation.  
**Files Inspected:**
- `server/src/models/Habit.js` (lines 1–193)
- `server/src/models/HabitLog.js` (lines 1–119)
- `server/src/models/ActivityEvent.js` (lines 1–66)
- `server/src/models/XpLedger.js` (lines 1–93)
- `server/src/routes/index.js` (lines 1–9)
- `client/src/pages/Habits.jsx` (lines 1–911)
- `client/src/data/mockData.js` (lines 67–153)
- `client/src/utils/constants.js` (lines 64–72)

---

## 1. Current Architecture

- **Backend:** Only the Mongoose data models (`Habit.js` and `HabitLog.js`) exist and are exported from `server/src/models/index.js` (lines 2–3, 16–17). There are **no** habit controllers, services, validators, or routes in `server/src/` (`server/src/routes/index.js` only mounts `/health` and `/auth`).
- **Frontend:** `client/src/pages/Habits.jsx` implements a full local-state UI initialized from `mockHabits` in `client/src/data/mockData.js` (lines 67–153). It supports category filtering, search, sorting, local boolean check-in toggling, and create/edit/delete modals, but makes zero API calls.

---

## 2. Existing Model Field Documentation

### A. `Habit` (`server/src/models/Habit.js`)

| Field | Type | Required / Default | Validation / Enum | Notes / Relationships |
|---|---|---|---|---|
| `userId` | `ObjectId` | Required, indexed | Ref `'User'` | Owner of the habit (line 10–15) |
| `title` | `String` | Required | `trim`, `minlength: 1`, `maxlength: 120` | Primary display name (line 16–22) |
| `name` | `String` | Optional | `trim` | Legacy HabitFlow field synced in `pre('validate')` (line 24–27, 172–173) |
| `description` | `String` | Default `''` | `trim`, `maxlength: 500` | Optional notes (line 28–33) |
| `category` | `String` | Required, default `'study'` | Enum: `['study', 'fitness', 'skills', 'health', 'personal', 'custom']` | Lowercase, trimmed (line 34–44) |
| `scheduleType` | `String` | Required, default `'daily'` | Enum: `['daily', 'weekdays', 'custom_weekly']` | Lowercase, trimmed (line 45–55) |
| `frequency` | `String` | Default `'daily'` | Lowercase, trimmed | Legacy field; **not synced** in `pre('validate')` (line 57–62) |
| `selectedWeekdays` | `[Number]` | Default `[0,1,2,3,4,5,6]` | Integers `0..6` (Sun–Sat) | Active days for schedule (line 63–72) |
| `scheduledDays` | `[Number]` | Default `[0,1,2,3,4,5,6]` | None | Legacy field synced from `selectedWeekdays` (line 74–77, 178–180) |
| `targetValue` | `Number` | Required, default `1` | `min: 0` | Target quantity; `1` for boolean (line 78–83) |
| `target` | `Number` | Default `1` | None | Legacy field synced with `targetValue` (line 85–88, 174–175) |
| `targetUnit` | `String` | Required, default `'boolean'` | `trim`, `lowercase`, `maxlength: 30` | `'boolean'` or unit like `'minutes'`, `'pages'` (line 89–96) |
| `unit` | `String` | Default `'boolean'` | None | Legacy field synced with `targetUnit` (line 98–101, 176–177) |
| `startDate` | `String` | Required | Regex `/^\d{4}-\d{2}-\d{2}$/` | Local `YYYY-MM-DD` start date (line 102–106) |
| `endDate` | `String` | Default `null` | `null` or `YYYY-MM-DD` | Optional end date (line 107–114) |
| `reminderTime` | `String` | Default `null` | `HH:mm` 24h regex | Optional reminder time (line 115–120) |
| `reminder` | `{ enabled, time }` | Default `{ false, null }` | None | Legacy object synced from `reminderTime` (line 122–131, 181–183) |
| `icon` | `String` | Default `'check-circle'` | `trim` | Icon identifier (line 132–136) |
| `color` | `String` | Default `'#10B981'` | `trim` | Hex accent color (line 137–141) |
| `status` | `String` | Required, default `'active'` | Enum: `['active', 'paused', 'archived']` | Indexed (line 142–153) |
| `goalId` | `ObjectId` | Default `null`, indexed | Ref `'Goal'` | Optional parent goal (line 154–159) |
| `sortOrder` | `Number` | Default `0` | None | Display ordering (line 160–163) |
| `timestamps` | `createdAt`, `updatedAt` | Auto | Mongoose timestamps | Line 166 |

- **Compound Indexes (`Habit.js` lines 187–189):**
  - `{ userId: 1, status: 1, sortOrder: 1 }`
  - `{ userId: 1, category: 1 }`
  - `{ userId: 1, goalId: 1 }`

---

### B. `HabitLog` (`server/src/models/HabitLog.js`)

| Field | Type | Required / Default | Validation / Enum | Notes / Relationships |
|---|---|---|---|---|
| `userId` | `ObjectId` | Required, indexed | Ref `'User'` | Must match `Habit.userId` at service layer (line 18–29) |
| `habitId` | `ObjectId` | Required, indexed | Ref `'Habit'` | Parent habit (line 30–35) |
| `scheduledDate` | `String` | Required, indexed | Regex `/^\d{4}-\d{2}-\d{2}$/` | Local `YYYY-MM-DD` date string (line 36–41) |
| `date` | `Date` | Optional | Setter `normalizeToUtcMidnight` | Legacy UTC midnight `Date` synced in `pre('validate')` (line 43–46, 91–96) |
| `status` | `String` | Required, default `'pending'` | Enum: `['completed', 'missed', 'skipped', 'pending']` | Indexed (line 47–56) |
| `completed` | `Boolean` | Default `false` | None | Legacy boolean synced from `status === 'completed'` (line 58–61, 98–104) |
| `actualValue` | `Number` | Default `0` | `min: 0` | Progress for measurable habits (line 62–66) |
| `value` | `Number` | Default `0` | `min: 0` | Legacy field synced with `actualValue` (line 68–72, 106–107) |
| `note` | `String` | Default `''` | `trim`, `maxlength: 1000` | Optional reflection note (line 73–78) |
| `completedAt` | `Date` | Default `null` | None | Auto-set/cleared in `pre('validate')` (line 79–82, 98–104) |
| `timestamps` | `createdAt`, `updatedAt` | Auto | Mongoose timestamps | Line 85 |

- **Unique & Compound Indexes (`HabitLog.js` lines 111–115):**
  - `{ habitId: 1, scheduledDate: 1 }` (**UNIQUE** — prevents duplicate logs per habit per date)
  - `{ userId: 1, scheduledDate: 1, status: 1 }`
  - `{ habitId: 1, scheduledDate: -1 }`

---

## 3. Existing Backend & Frontend Flow

- **Backend:** No endpoints exist yet. All operations (CRUD, check-in, undo, streak calculation) are unimplemented.
- **Frontend (`client/src/pages/Habits.jsx`):**
  - Initializes state from `mockHabits` (`mockData.js` lines 67–153), enriched with hardcoded Monday–Sunday `weeklyProgress` where Friday is hardcoded as `isToday: true` (lines 69–84).
  - `handleToggleCompletion(id)` (lines 150–177) flips `completedToday` and increments/decrements `streak` by 1 in local state only.
  - `handleSaveHabit(e)` (lines 264–303) validates `title` ($\ge 3$ chars), `selectedWeekdays` (for `custom_weekly`), `targetValue` ($\ge 1$), and `targetUnit`, then updates local `habits` array.
  - `handleConfirmDelete()` (lines 306–310) filters the habit out of local `habits` state.

---

## 4. Requirement Comparison Table

| Requirement | Status | Details & Evidence |
|---|---|---|
| Boolean & measurable habits | **PARTIALLY SUPPORTED** | Schema supports `targetValue` & `targetUnit` (`Habit.js:78-96`) and `actualValue` (`HabitLog.js:62-66`). Frontend `Habits.jsx:150-177` only supports boolean toggle; no UI to input `actualValue`. |
| Daily, weekdays & custom weekly schedules | **PARTIALLY SUPPORTED** | `Habit.js:45-72` & `Habits.jsx:753-810` support all 3 `scheduleType` values and `selectedWeekdays`. No backend schedule evaluation engine exists. |
| Habit categories | **PARTIALLY SUPPORTED** | `Habit.js:3` & `constants.js:65-72` define 6 categories (`study`, `fitness`, `skills`, `health`, `personal`, `custom`). `Habits.jsx:36-43` omits `custom`. |
| Start and optional end dates | **PARTIALLY SUPPORTED** | `Habit.js:102-114` stores `startDate` & `endDate`. `Habits.jsx:848-868` has `startDate` input (hardcoded default `'2026-11-06'`) but no `endDate` input. |
| Scheduled-date-based completion | **PARTIALLY SUPPORTED** | `HabitLog.js:36-41, 111` enforces `scheduledDate` (`YYYY-MM-DD`) + unique `(habitId, scheduledDate)`. No backend check-in endpoint exists. |
| Streak calculation | **NOT STARTED (Backend)** | `Habits.jsx:155` only does naive `streak ± 1` locally. No server-side streak computation from `HabitLog` history. |
| No-guilt mechanics (unscheduled days) | **NOT STARTED** | Neither backend nor frontend evaluates scheduled weekdays when computing streaks or missed days. |
| Multi-timezone support | **PARTIALLY SUPPORTED** | `User.js:79-84` stores IANA `timezone` (default `'Asia/Kolkata'`), and `HabitLog.js:36` uses local `YYYY-MM-DD` strings. No server-side timezone-to-`YYYY-MM-DD` utility exists yet. |
| One canonical record per habit/date | **SUPPORTED (Schema)** | Enforced by `HabitLog.js:111` unique index `{ habitId: 1, scheduledDate: 1 }`. |
| ActivityEvent & XpLedger integration | **PARTIALLY SUPPORTED** | Schemas exist (`ActivityEvent.js`, `XpLedger.js`), but no service emits/reverses events or XP on habit check-in/undo. |

---

## 5. Missing Functionality

1. **Backend Habit Service, Controller, Validators & Routes:**
   - `GET /api/habits` (list user habits + today's log status + computed streaks in the user's timezone).
   - `POST /api/habits` (create habit with normalized `selectedWeekdays` and `startDate`/`endDate` validation).
   - `PATCH /api/habits/:id` and `DELETE /api/habits/:id` (or archive/pause status transitions).
   - `POST /api/habits/:id/checkin` (or `PUT /api/habits/:id/logs/:date`) for boolean completion, measurable `actualValue` updates, `skipped` status, and undo (`pending`).
2. **Timezone-Aware Local Date Utility:** Converting `new Date()` + `req.user.timezone` (e.g., via `Intl.DateTimeFormat('en-CA', { timeZone })`) into canonical `YYYY-MM-DD`.
3. **Server-Side Streak Engine (No-Guilt):** Walking backward from the user's current local date (or latest scheduled date) through `HabitLog` records, skipping days not matching `scheduleType`/`selectedWeekdays` or outside `[startDate, endDate]`.
4. **Measurable Habit Logging UI:** Input/increment controls in `Habits.jsx` when `targetValue > 1` (e.g., `2.2 / 3 litres`).
5. **Pause / Archive Habit Controls:** `Habits.jsx` lacks UI controls for `status: 'paused' | 'archived'` even though `Habit.js:142-153` defines them.

---

## 6. Intended Data Flows (Using Existing Architecture)

1. **Create Habit:** Validate `title`, `category`, `scheduleType`, `selectedWeekdays` (derive `[0..6]` for `daily`, `[1..5]` for `weekdays`, require $\ge 1$ for `custom_weekly`), `startDate` $\le$ `endDate`, `targetValue >= 1`. Force `userId = req.user._id`. Persist `Habit`.
2. **Fetch User's Habits:** Compute user's `todayLocalDate` from `req.user.timezone`. Query `Habit.find({ userId: req.user._id, status: { $ne: 'archived' } }).sort({ sortOrder: 1, createdAt: -1 })`, fetch `HabitLog` for `todayLocalDate` (and recent history for streaks/7-day strip), and return enriched habit objects.
3. **Update Habit:** Verify ownership via `Habit.findOne({ _id: id, userId: req.user._id })`. Re-validate schedule/date invariants and update safely (do not retroactively alter past `HabitLog` records).
4. **Complete Boolean Habit:** Verify habit ownership and that `scheduledDate` is valid/scheduled. Atomically upsert `HabitLog` on `{ habitId, scheduledDate }` setting `userId`, `status: 'completed'`, `completed: true`, `actualValue: habit.targetValue`, `completedAt: new Date()`. Emit `ActivityEvent` (`habit_completed`) and award `+10 XP` via `XpLedger` (idempotently).
5. **Record Measurable Habit Value:** Upsert `HabitLog` with `actualValue`. If `actualValue >= habit.targetValue`, transition `status` to `'completed'` (setting `completedAt` and triggering `ActivityEvent` + `XpLedger`); otherwise keep `status: 'pending'` (and reverse completion if it dropped below target).
6. **Edit / Undo Completion:** Update `HabitLog` to `status: 'pending'`, `completed: false`, `completedAt: null`, `actualValue: 0` (or new value). Remove/void the corresponding `ActivityEvent` and append a `-10 XP` reversal entry to `XpLedger` linked via `originalLedgerId`.
7. **Calculate Current & Longest Streaks:** Iterate over scheduled dates from `habit.startDate` up to `min(todayLocalDate, habit.endDate || todayLocalDate)`. Unscheduled weekdays and `'skipped'` logs do **not** break streaks; `'completed'` increments streak; a past scheduled day with `'missed'` or no `'completed'` log resets current streak (today's uncompleted scheduled day does not break yesterday's active streak).
8. **Handle Missed / Unscheduled Day:** Unscheduled days are excluded from denominators and streak breaks. Past scheduled days without a `'completed'` or `'skipped'` log are treated as missed in adherence calculations without creating guilt-inducing negative XP penalties.

---

## 7. Risks and Recommended Fixes

1. **`XpLedger.js` Duplicate Index & Mongoose 9 `next` Hook Risk (`server/src/models/XpLedger.js:32, 70-78, 81-84`):**
   - **Risk:** `originalLedgerId` has both `index: true` (line 32) and `schema.index({ originalLedgerId: 1 }, { unique: true, sparse: true })` (line 84). Mongoose 9 emits a warning at DB connection that the `unique`/`sparse` options on the duplicate index will **not** be applied—allowing multiple reversals for one award. Additionally, lines 70–78 use `pre('save', function (next) { ... next() })`, which differs from all other Mongoose 9 models in the repo and is untested on `.save()`.
   - **Fix:** Remove inline `index: true` / `unique: true` duplicates where `schema.index(...)` is declared (`XpLedger.js`, `Friendship.js`, `Payment.js`) and update `XpLedger.pre('save')` to throw/return cleanly without `next` (and test `.save()`).
2. **`XpLedger` + `ActivityEvent` Undo / Re-Completion Conflict (`ActivityEvent.js:57`, `XpLedger.js:25`):**
   - **Risk:** `ActivityEvent` enforces unique `(userId, eventType, sourceId)`, and `XpLedger` enforces unique `sourceEventId`. If a user completes a habit, undoes it, and completes it again on the same day, reusing `sourceId = "${habitId}_${date}"` will fail with `11000` unless handled.
   - **Fix:** On habit undo, delete the `habit_completed` `ActivityEvent` (or check existence before insert) and design `XpLedger` `sourceEventId` keys (e.g. `habit_complete:${habitId}:${date}:${attempt}` or net-daily XP cap check) so undo + re-complete is safe without XP farming.
3. **`HabitLog.pre('validate')` Bypass & Falsy `0` Bug (`server/src/models/HabitLog.js:90-108`):**
   - **Risk:** `if (this.actualValue && !this.value)` (line 106) treats `0` as falsy, so resetting `actualValue = 0` will not reset `value`. Moreover, `findOneAndUpdate(..., { upsert: true })` does **not** run document `pre('validate')` hooks.
   - **Fix:** Always compute and set `completed`, `completedAt`, `date`, and `value` explicitly in the habit log service when performing atomic upserts.
4. **Missing Date Order & Schedule Normalization (`server/src/models/Habit.js:63-72, 102-114`):**
   - **Risk:** `Habit.js` allows `endDate < startDate`, allows `targetValue: 0` (`min: 0`), and leaves `selectedWeekdays` as `[0..6]` when `scheduleType === 'weekdays'`.
   - **Fix:** Enforce `endDate >= startDate`, `targetValue >= 1`, and canonical `selectedWeekdays` normalization in the habit service/validator.
5. **Frontend Hardcoded Dates & Missing Measurable/Status UI (`client/src/pages/Habits.jsx`):**
   - **Risk:** Hardcoded `'2026-11-06'` start dates (`line 107`), hardcoded Friday `isToday` (`line 77`), missing `'custom'` category (`line 36`), and no UI for measurable `actualValue` or `paused`/`archived` status.
   - **Fix:** Drive today's date, weekly rhythm strip, streaks, and completion state from the backend API response during Phase 3 frontend integration.

---

## 8. Recommended Implementation Sequence

1. **Fix Model/Index Hygiene:** Resolve `XpLedger.js` `pre('save')` + duplicate index warnings (`XpLedger.js`, `Friendship.js`, `Payment.js`) and verify `.save()` against local MongoDB.
2. **Build Date & Schedule Utilities:** Create a timezone-safe `YYYY-MM-DD` helper and schedule/streak calculation utility (`isHabitScheduledOnDate`, `calculateHabitStreaks`).
3. **Implement Habit & HabitLog Service + Endpoints:** Build `/api/habits` CRUD, `/api/habits/:id/checkin` (upsert `HabitLog`, sync `ActivityEvent` & `XpLedger`), and automated integration tests against `student_os`.
4. **Wire `Habits.jsx` to `/api/habits`:** Replace `mockHabits` with live API state, add measurable value logging + pause/archive actions, and remove hardcoded `'2026-11-06'` dates.

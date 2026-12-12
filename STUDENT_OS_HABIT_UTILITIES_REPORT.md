# Student OS — Phase 3, Step 2: Date, Schedule & Streak Utilities Report

**Date:** December 12, 2026  
**Scope:** Reusable, deterministic backend utility layer for timezone-safe calendar dates, habit schedule eligibility, streak calculation, and check-in validation.

---

## 1. Files Created

| File | Purpose |
|---|---|
| [`server/src/utils/date.js`](file:///e:/SAAS/server/src/utils/date.js) | Timezone-safe `YYYY-MM-DD` calendar date helpers using `Intl.DateTimeFormat` and pure UTC date arithmetic. |
| [`server/src/utils/habitSchedule.js`](file:///e:/SAAS/server/src/utils/habitSchedule.js) | Habit schedule evaluation, no-guilt streak calculation, and check-in eligibility validation. |
| [`server/src/scripts/testHabitUtilities.js`](file:///e:/SAAS/server/src/scripts/testHabitUtilities.js) | 50-assertion deterministic test suite using fixed instants and fixed `YYYY-MM-DD` dates. |

---

## 2. Function Names & Responsibilities

### A. `server/src/utils/date.js`
- `isValidTimeZone(timeZone)` — Validates an IANA timezone string via `Intl.DateTimeFormat`.
- `normalizeTimeZone(timeZone, fallback)` — Returns a valid timezone or falls back to `'Asia/Kolkata'`.
- `isValidDateString(dateStr)` — Verifies `YYYY-MM-DD` format and real calendar validity (rejects `2026-02-29`, `2026-04-31`, etc.).
- `formatDateInTimeZone(dateInput, timeZone)` — Converts any `Date` into `YYYY-MM-DD` in the given IANA timezone without touching server local time.
- `getTodayLocalDate(timeZone, now)` — Returns today's `YYYY-MM-DD` in `timeZone`.
- `addDaysToDateString(dateStr, deltaDays)` — Adds/subtracts whole calendar days across leap years, month ends, and year boundaries.
- `getYesterdayLocalDate(timeZone, now)` — Returns yesterday's `YYYY-MM-DD` in `timeZone`.
- `compareDateStrings(dateA, dateB)` — Validates and compares two `YYYY-MM-DD` strings (`-1`, `0`, `1`).
- `getWeekdayFromDateString(dateStr)` — Returns `0..6` (`0 = Sunday` through `6 = Saturday`) using UTC weekday math.
- `getDateRange(startDate, endDate)` — Generates an inclusive `YYYY-MM-DD[]` array between two dates.

### B. `server/src/utils/habitSchedule.js`
- `getEffectiveSelectedWeekdays(habit)` — Resolves `[0..6]` for `daily`, `[1..5]` for `weekdays`, or deduplicated sorted `0..6` days for `custom_weekly`.
- `isDateWithinHabitBounds(habit, dateStr)` — Checks `startDate <= dateStr <= endDate` (if `endDate` is set).
- `isHabitScheduledOnDate(habit, dateStr, options)` — Returns `{ scheduled, reason }` checking status (`active`/`paused`/`archived`), date bounds, and weekday match.
- `isDateScheduledForHabit(habit, dateStr, options)` — Boolean wrapper over `isHabitScheduledOnDate`.
- `validateCheckInEligibility({ habit, scheduledDate, timeZone, now })` — Validates today/yesterday backfill window, future-date rejection, habit status, bounds, and weekday match, returning `{ eligible, code, message, ... }`.
- `calculateHabitStreaks({ habit, logs, todayLocalDate, pausedDates })` — Computes `currentStreak`, `longestStreak`, `completedScheduledDates`, `missedScheduledDates`, `unscheduledDates`, and `pausedDates`.

---

## 3. Timezone Strategy

- The server never calls `.getFullYear()` / `.getDate()` in the server's OS timezone.
- Every conversion from a `Date` instant to a calendar date uses `Intl.DateTimeFormat('en-US', { timeZone, year: 'numeric', month: '2-digit', day: '2-digit' }).formatToParts(dt)`.
- **Example:** At `2026-12-12T20:00:00.000Z`:
  - A student in `Asia/Kolkata` (UTC+5:30) is at `01:30 AM` on **`2026-12-13`**, so `getTodayLocalDate('Asia/Kolkata') === '2026-12-13'` and yesterday is `'2026-12-12'`.
  - A student in `America/New_York` (UTC-5) is at `03:00 PM` on **`2026-12-12`**, so `getTodayLocalDate('America/New_York') === '2026-12-12'` and yesterday is `'2026-12-11'`.

---

## 4. Schedule Algorithm

1. Check `isValidDateString(dateStr)` and `isValidDateString(habit.startDate)`.
2. Unless `ignoreStatus: true` (used when reading historical streaks), reject `archived` (`habit_archived`) and `paused` (`habit_paused`).
3. Verify `dateStr >= habit.startDate` and (if `habit.endDate` exists) `dateStr <= habit.endDate`.
4. Compute `weekday = getWeekdayFromDateString(dateStr)` (`0 = Sunday` ... `6 = Saturday`) and verify inclusion in `getEffectiveSelectedWeekdays(habit)`.

---

## 5. Streak Algorithm (With Date Examples)

`calculateHabitStreaks` walks chronologically from `habit.startDate` to `min(todayLocalDate, habit.endDate || todayLocalDate)`:
1. **Future dates (`> todayLocalDate`)** are never included in the walk.
2. **Unscheduled weekdays** (e.g., Saturday `2026-12-12` and Sunday `2026-12-13` on a `weekdays` habit) are added to `unscheduledDates` and **preserve** `runningStreak`.
3. **Paused days** (explicit `pausedDates` or trailing unlogged scheduled days while `habit.status === 'paused'`) are added to `pausedDates` and **preserve** `runningStreak`.
4. **`completed` logs** increment `runningStreak` by 1 and update `longestStreak = max(longestStreak, runningStreak)`.
5. **`skipped` logs** preserve `runningStreak` without incrementing.
6. **Today's pending/unlogged day (`dateStr === todayLocalDate`)** preserves yesterday's active streak ("today grace") so the student does not see `0` before checking in.
7. **Past missed scheduled days** (no `completed` or `skipped` log) reset `runningStreak = 0` and record the date in `missedScheduledDates`.

**Example:**  
Suppose a `weekdays` habit starts `2026-12-07` (Mon) and today is `2026-12-14` (Mon, not yet checked in):
- `Dec 07 (Mon)` completed $\rightarrow$ streak `1`
- `Dec 08 (Tue)` completed $\rightarrow$ streak `2` (`longest = 2`)
- `Dec 09 (Wed)` missed $\rightarrow$ streak resets to `0`
- `Dec 10 (Thu)` completed $\rightarrow$ streak `1`
- `Dec 11 (Fri)` completed $\rightarrow$ streak `2`
- `Dec 12–13 (Sat–Sun)` unscheduled $\rightarrow$ streak stays `2`
- `Dec 14 (Mon, today)` pending $\rightarrow$ streak stays `2` (`currentStreak = 2`, `longestStreak = 2`).

---

## 6. Test Results

- **Syntax Check:** `node -c server/src/utils/date.js server/src/utils/habitSchedule.js server/src/scripts/testHabitUtilities.js` $\rightarrow$ **PASS** (Exit code `0`).
- **Deterministic Utility Suite (`node server/src/scripts/testHabitUtilities.js`):** $\rightarrow$ **PASS — 50 / 50 assertions passed (0 failed)**:
  - Group 1: Timezones & UTC boundary crossings + invalid timezone handling (9/9)
  - Group 2: Leap years (`2024-02-29` vs `2026-02-29`), month/year transitions, weekday mapping (15/15)
  - Group 3: Daily, weekdays, custom weekly, bounds, paused/archived status (10/10)
  - Group 4: Current & longest streaks, missed days, unscheduled days, future-date exclusion, paused & resumed habits (8/8)
  - Group 5: Check-in eligibility for today, yesterday backfill, >1 day backfill rejection, future-date rejection, invalid date, unscheduled weekday, paused, archived (8/8)

---

## 7. Remaining Risks

1. **Historical Pause Intervals:** `Habit` currently stores only `status: 'paused'` without a pause-history timestamp array. While a currently-paused habit preserves its streak on trailing unlogged days, once a habit is resumed (`status: 'active'`), past unlogged days during an earlier pause would be treated as missed unless `pausedDates` are persisted or derived in a future enhancement.
2. **Large Date Ranges:** Iterating day-by-day over multi-year habits (`startDate` years in the past) is $O(\text{days})$ in memory, which is fast for typical 1–2 year spans (~365–730 iterations) but could be capped/windowed if multi-decade habits ever exist.

# Student OS — Phase 3, Step 1: Habit Model Stabilization Report

**Date:** December 12, 2026  
**Scope:** Stabilize `Habit`, `HabitLog`, and `XpLedger` Mongoose models and verify `ActivityEvent` compatibility prior to building Habit Engine services and routes.

---

## 1. Files Modified & Created

| File | Action | Purpose |
|---|---|---|
| [`server/src/models/Habit.js`](file:///e:/SAAS/server/src/models/Habit.js) | Modified | Enforced calendar-date validation, `endDate >= startDate`, `targetValue >= 1` (and `1` for boolean), non-empty `selectedWeekdays`, and schedule normalization in `pre('validate')`. |
| [`server/src/models/HabitLog.js`](file:///e:/SAAS/server/src/models/HabitLog.js) | Modified | Fixed falsy `0` bug when syncing `actualValue` $\leftrightarrow$ `value` and added finite non-negative number validation on `actualValue`. |
| [`server/src/models/XpLedger.js`](file:///e:/SAAS/server/src/models/XpLedger.js) | Modified | Removed duplicate index declarations, replaced `sparse: true` with `partialFilterExpression` on `originalLedgerId`, and updated `pre('save')` to Mongoose 9 non-callback style. |
| [`server/src/scripts/testHabitModels.js`](file:///e:/SAAS/server/src/scripts/testHabitModels.js) | Created | 18-assertion model validation & live MongoDB constraint verification suite (with isolated synthetic cleanup). |

---

## 2. Exact Model Changes

### A. `Habit.js`
- Added `isValidCalendarDate(dateStr)` helper checking both `YYYY-MM-DD` format and real calendar validity (e.g., rejects `2026-02-31`).
- Updated `selectedWeekdays` validator to require a non-empty array (`days.length >= 1`) of integers `0..6`.
- Updated `targetValue` `min` from `0` to `1`, and added a validator requiring a finite number `>= 1` and strictly `1` when `targetUnit === 'boolean'`.
- Updated `startDate` and `endDate` validators to check real calendar dates and ensure `endDate >= startDate` when `endDate` is provided.
- Updated `pre('validate')` to:
  - Normalize `endDate === ''` to `null`.
  - Normalize `selectedWeekdays` to `[0,1,2,3,4,5,6]` for `daily`, `[1,2,3,4,5]` for `weekdays`, and sorted unique days for `custom_weekly`.
  - Keep `frequency` and `scheduledDays` synchronized.

### B. `HabitLog.js`
- Added finite non-negative validation on `actualValue`.
- Fixed `pre('validate')` lines 110–114 so `actualValue === 0` is not skipped by a truthy check (`this.actualValue !== undefined && this.actualValue !== null`).

### C. `XpLedger.js`
- Removed redundant inline `unique: true` on `sourceEventId` and `index: true` on `originalLedgerId`.
- Replaced `{ unique: true, sparse: true }` on `originalLedgerId` with `{ unique: true, partialFilterExpression: { originalLedgerId: { $type: 'objectId' } } }` so multiple award documents with `originalLedgerId: null` are allowed while duplicate reversals for the same award are blocked.
- Updated `pre('save', function () { ... })` to throw `IMMUTABLE_RECORD` errors directly without Mongoose callback `next`.

---

## 3. Validation Rules Implemented

- **Boolean Habit:** `targetUnit: 'boolean'` requires `targetValue === 1`.
- **Measurable Habit:** `targetUnit !== 'boolean'` requires finite `targetValue >= 1`.
- **Schedules:** `daily` $\rightarrow$ `[0..6]`, `weekdays` $\rightarrow$ `[1..5]`, `custom_weekly` $\rightarrow$ 1–7 unique integers in `0..6`.
- **Date Range:** `startDate` and optional `endDate` must be valid `YYYY-MM-DD` dates with `endDate >= startDate`.
- **HabitLog `actualValue`:** Must be a finite number `>= 0`; `0` is accepted and synced to `value: 0`.

---

## 4. Index Changes

- **`XpLedger.js`:**
  - Consolidated `sourceEventId` unique index to a single `xpLedgerSchema.index({ sourceEventId: 1 }, { unique: true })` (eliminating Mongoose duplicate-index warning).
  - Updated `originalLedgerId` index to `{ unique: true, partialFilterExpression: { originalLedgerId: { $type: 'objectId' } } }` (eliminating duplicate-index warning and allowing multiple `null` awards).
- **`Habit.js` & `HabitLog.js`:** All existing indexes preserved, including `HabitLog` unique `{ habitId: 1, scheduledDate: 1 }`.
- **`ActivityEvent.js` (Inspected, Unchanged):** `{ userId: 1, eventType: 1, sourceId: 1 }` unique index is compatible with habit completion, undo (deleting the day's `habit_completed` event), and re-completion.

---

## 5. Tests Executed and Results

1. **Syntax Check:** `node -c server/src/models/Habit.js server/src/models/HabitLog.js server/src/models/XpLedger.js` $\rightarrow$ **PASS** (Exit code `0`).
2. **Schema Compilation (`node server/src/scripts/verifySchemas.js`):** $\rightarrow$ **PASS** (All 12 models compiled with 0 errors).
3. **Model & Live MongoDB Verification (`node server/src/scripts/testHabitModels.js`):** $\rightarrow$ **PASS (18 / 18 assertions passed, 0 failed)**:
   - Valid boolean habit & `daily` `[0..6]` normalization
   - Valid measurable habit & `weekdays` `[1..5]` normalization
   - Rejects `targetValue = 0`, negative `targetValue`, and boolean habit with `targetValue = 3`
   - Rejects empty `selectedWeekdays` on `custom_weekly` and out-of-range weekday `7`
   - Rejects `endDate` earlier than `startDate`
   - Accepts `actualValue = 0` and syncs `value = 0`; rejects negative `actualValue`
   - Live MongoDB: rejects duplicate `HabitLog` for same `(habitId, scheduledDate)` with `11000`
   - Live MongoDB: `XpLedger` permits multiple `originalLedgerId: null` awards, blocks modifying `xpDelta` via `pre('save')`, and blocks duplicate reversals for the same `originalLedgerId` with `11000`.
4. **Frontend Lint (`npm --prefix client run lint`):** $\rightarrow$ **PASS** (0 errors, 1 pre-existing warning in `AuthContext.jsx`).

---

## 6. Remaining Risks

1. **Atomic Upsert Bypass:** MongoDB `findOneAndUpdate(..., { upsert: true })` does not invoke document `pre('validate')` hooks automatically; the upcoming Habit service must set `completed`, `completedAt`, `date`, and `value` explicitly during atomic upserts.
2. **Unrelated Model Index Warnings:** `Friendship.js` and `Payment.js` still emit duplicate-index warnings on connection (left untouched per Phase 3 Step 1 scope).

---

## 7. Recommended Next Implementation Step

Proceed to **Phase 3, Step 2: Backend Habit Utilities, Service, Controller & Routes** — build timezone-aware `YYYY-MM-DD` date & no-guilt streak helpers, implement `/api/habits` CRUD and `/checkin` / `/undo` endpoints, and run end-to-end HTTP + MongoDB integration tests.

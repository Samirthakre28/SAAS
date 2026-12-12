/**
 * Student OS — Phase 3 Step 2: Deterministic Date, Schedule & Streak Utility Tests
 *
 * Uses fixed instants and fixed YYYY-MM-DD dates — never relies on system clock.
 */

import {
  addDaysToDateString,
  compareDateStrings,
  formatDateInTimeZone,
  getDateRange,
  getTodayLocalDate,
  getWeekdayFromDateString,
  getYesterdayLocalDate,
  isValidDateString,
  isValidTimeZone,
  normalizeTimeZone
} from '../utils/date.js'
import {
  calculateHabitStreaks,
  getEffectiveSelectedWeekdays,
  isDateScheduledForHabit,
  isHabitScheduledOnDate,
  validateCheckInEligibility
} from '../utils/habitSchedule.js'

let total = 0
let passed = 0
let failed = 0

const assert = (condition, label) => {
  total++
  if (condition) {
    passed++
    console.log(`  ✅ PASS: ${label}`)
  } else {
    failed++
    console.error(`  ❌ FAIL: ${label}`)
  }
}

console.log('🧪 Starting Habit Utilities Deterministic Test Suite...\n')

// -------------------------------------------------------------
// GROUP 1: TIMEZONES & UTC BOUNDARY CROSSINGS
// -------------------------------------------------------------
console.log('--- Group 1: Timezones & UTC Boundary Crossings ---')

// Fixed instant: 2026-12-12 20:00:00 UTC
// In Asia/Kolkata (UTC+5:30): 2026-12-13 01:30 AM -> 2026-12-13
// In America/New_York (UTC-5): 2026-12-12 15:00 PM -> 2026-12-12
const utcBoundaryInstant = new Date('2026-12-12T20:00:00.000Z')
assert(
  getTodayLocalDate('Asia/Kolkata', utcBoundaryInstant) === '2026-12-13',
  'UTC+5:30 (Asia/Kolkata) crosses midnight to 2026-12-13 at 20:00Z'
)
assert(
  getYesterdayLocalDate('Asia/Kolkata', utcBoundaryInstant) === '2026-12-12',
  'Yesterday in Asia/Kolkata at 20:00Z is 2026-12-12'
)
assert(
  getTodayLocalDate('America/New_York', utcBoundaryInstant) === '2026-12-12',
  'UTC-5 (America/New_York) remains 2026-12-12 at 20:00Z'
)
assert(
  getYesterdayLocalDate('America/New_York', utcBoundaryInstant) === '2026-12-11',
  'Yesterday in America/New_York at 20:00Z is 2026-12-11'
)

// Invalid timezones
assert(isValidTimeZone('Asia/Kolkata') === true, 'Recognizes valid IANA timezone')
assert(isValidTimeZone('Invalid/Zone') === false, 'Rejects invalid IANA timezone')
assert(isValidTimeZone('') === false && isValidTimeZone(null) === false, 'Rejects empty/null timezone')
assert(
  normalizeTimeZone('Bad/TZ', 'UTC') === 'UTC',
  'normalizeTimeZone falls back safely on invalid timezone'
)
let invalidTzThrew = false
try {
  formatDateInTimeZone(utcBoundaryInstant, 'Not/A_Timezone')
} catch {
  invalidTzThrew = true
}
assert(invalidTzThrew, 'formatDateInTimeZone throws on invalid timezone')

// -------------------------------------------------------------
// GROUP 2: LEAP YEARS, MONTH & YEAR TRANSITIONS
// -------------------------------------------------------------
console.log('\n--- Group 2: Calendar Dates, Leap Years & Transitions ---')

assert(isValidDateString('2024-02-29') === true, 'Accepts 2024-02-29 (leap year)')
assert(isValidDateString('2026-02-29') === false, 'Rejects 2026-02-29 (non-leap year)')
assert(isValidDateString('2026-04-31') === false, 'Rejects 2026-04-31 (30-day month)')
assert(isValidDateString('12-12-2026') === false, 'Rejects non-YYYY-MM-DD format')

assert(
  addDaysToDateString('2024-02-28', 1) === '2024-02-29',
  'Leap year transition: 2024-02-28 + 1 = 2024-02-29'
)
assert(
  addDaysToDateString('2026-02-28', 1) === '2026-03-01',
  'Non-leap transition: 2026-02-28 + 1 = 2026-03-01'
)
assert(
  addDaysToDateString('2026-12-31', 1) === '2027-01-01',
  'Year-end transition: 2026-12-31 + 1 = 2027-01-01'
)
assert(
  addDaysToDateString('2026-01-01', -1) === '2025-12-31',
  'Year-start backward transition: 2026-01-01 - 1 = 2025-12-31'
)
assert(compareDateStrings('2026-12-01', '2026-12-02') === -1, 'compareDateStrings < returns -1')
assert(compareDateStrings('2026-12-02', '2026-12-02') === 0, 'compareDateStrings === returns 0')
assert(compareDateStrings('2026-12-03', '2026-12-02') === 1, 'compareDateStrings > returns 1')
assert(
  getDateRange('2026-12-30', '2027-01-02').length === 4,
  'getDateRange spans year boundary inclusively (4 days)'
)
// 2026-12-12 is Saturday (6), 2026-12-13 is Sunday (0), 2026-12-14 is Monday (1)
assert(getWeekdayFromDateString('2026-12-12') === 6, '2026-12-12 is Saturday (6)')
assert(getWeekdayFromDateString('2026-12-13') === 0, '2026-12-13 is Sunday (0)')
assert(getWeekdayFromDateString('2026-12-14') === 1, '2026-12-14 is Monday (1)')

// -------------------------------------------------------------
// GROUP 3: SCHEDULE & BOUNDS ELIGIBILITY
// -------------------------------------------------------------
console.log('\n--- Group 3: Schedules, Bounds & Status ---')

const dailyHabit = {
  scheduleType: 'daily',
  startDate: '2026-12-01',
  endDate: '2026-12-15',
  status: 'active'
}
const weekdaysHabit = {
  scheduleType: 'weekdays',
  startDate: '2026-12-01',
  endDate: null,
  status: 'active'
}
const customHabit = {
  scheduleType: 'custom_weekly',
  selectedWeekdays: [1, 3, 5], // Mon, Wed, Fri
  startDate: '2026-12-01',
  endDate: null,
  status: 'active'
}

assert(isDateScheduledForHabit(dailyHabit, '2026-12-12') === true, 'Daily habit scheduled on Saturday')
assert(isDateScheduledForHabit(dailyHabit, '2026-11-30') === false, 'Before startDate is unscheduled')
assert(isDateScheduledForHabit(dailyHabit, '2026-12-16') === false, 'After endDate is unscheduled')
assert(isDateScheduledForHabit(weekdaysHabit, '2026-12-12') === false, 'Weekdays habit unscheduled on Saturday')
assert(isDateScheduledForHabit(weekdaysHabit, '2026-12-14') === true, 'Weekdays habit scheduled on Monday')
assert(isDateScheduledForHabit(customHabit, '2026-12-14') === true, 'Custom weekly [1,3,5] scheduled on Monday')
assert(isDateScheduledForHabit(customHabit, '2026-12-15') === false, 'Custom weekly [1,3,5] unscheduled on Tuesday')
assert(
  JSON.stringify(getEffectiveSelectedWeekdays(weekdaysHabit)) === JSON.stringify([1, 2, 3, 4, 5]),
  'getEffectiveSelectedWeekdays resolves weekdays to [1..5]'
)

const pausedHabit = { ...dailyHabit, status: 'paused' }
const archivedHabit = { ...dailyHabit, status: 'archived' }
assert(
  isHabitScheduledOnDate(pausedHabit, '2026-12-12').reason === 'habit_paused',
  'Paused habit reports habit_paused'
)
assert(
  isHabitScheduledOnDate(archivedHabit, '2026-12-12').reason === 'habit_archived',
  'Archived habit reports habit_archived'
)

// -------------------------------------------------------------
// GROUP 4: STREAKS (NO-GUILT, UNSCHEDULED, MISSED, PAUSED)
// -------------------------------------------------------------
console.log('\n--- Group 4: Streak Calculations ---')

// Weekdays habit: Dec 07 (Mon) -> Dec 14 (Mon)
// Dec 07 (Mon): completed
// Dec 08 (Tue): completed
// Dec 09 (Wed): missed (no log) -> breaks streak! (longest = 2)
// Dec 10 (Thu): completed (streak = 1)
// Dec 11 (Fri): completed (streak = 2)
// Dec 12 (Sat): unscheduled -> preserved!
// Dec 13 (Sun): unscheduled -> preserved!
// Dec 14 (Mon, today): pending -> today grace, currentStreak remains 2!
// Dec 15 (Tue, future): ignored!
const streakRes = calculateHabitStreaks({
  habit: {
    scheduleType: 'weekdays',
    startDate: '2026-12-07',
    endDate: null,
    status: 'active'
  },
  todayLocalDate: '2026-12-14',
  logs: [
    { scheduledDate: '2026-12-07', status: 'completed' },
    { scheduledDate: '2026-12-08', status: 'completed' },
    { scheduledDate: '2026-12-10', status: 'completed' },
    { scheduledDate: '2026-12-11', status: 'completed' },
    { scheduledDate: '2026-12-14', status: 'pending' },
    { scheduledDate: '2026-12-15', status: 'completed' } // future log must not count
  ]
})

assert(streakRes.currentStreak === 2, 'Current streak preserves across weekend & today-pending grace (2)')
assert(streakRes.longestStreak === 2, 'Longest streak recorded accurately (2)')
assert(
  streakRes.missedScheduledDates.length === 1 && streakRes.missedScheduledDates[0] === '2026-12-09',
  'Detects missed scheduled day 2026-12-09'
)
assert(
  streakRes.unscheduledDates.includes('2026-12-12') && streakRes.unscheduledDates.includes('2026-12-13'),
  'Classifies Sat/Sun as unscheduledDates'
)
assert(
  !streakRes.completedScheduledDates.includes('2026-12-15'),
  'Future completed date (2026-12-15) never counts'
)

// Paused habit preserves prior streak on trailing unlogged days; resuming evaluates normally
const pausedStreak = calculateHabitStreaks({
  habit: {
    scheduleType: 'daily',
    startDate: '2026-12-01',
    endDate: null,
    status: 'paused'
  },
  todayLocalDate: '2026-12-05',
  logs: [
    { scheduledDate: '2026-12-01', status: 'completed' },
    { scheduledDate: '2026-12-02', status: 'completed' }
  ]
})
assert(pausedStreak.currentStreak === 2, 'Paused habit preserves 2-day streak across trailing paused days')
assert(pausedStreak.pausedDates.length === 3, 'Classifies Dec 03-05 as pausedDates while paused')

// Resumed habit with explicit pausedDates history preserves streak across the paused window
const resumedStreak = calculateHabitStreaks({
  habit: {
    scheduleType: 'daily',
    startDate: '2026-12-01',
    endDate: null,
    status: 'active'
  },
  todayLocalDate: '2026-12-05',
  pausedDates: ['2026-12-03', '2026-12-04'],
  logs: [
    { scheduledDate: '2026-12-01', status: 'completed' },
    { scheduledDate: '2026-12-02', status: 'completed' },
    { scheduledDate: '2026-12-05', status: 'completed' }
  ]
})
assert(resumedStreak.currentStreak === 3, 'Resumed habit continues streak across historical pausedDates (3)')

// -------------------------------------------------------------
// GROUP 5: CHECK-IN ELIGIBILITY VALIDATION
// -------------------------------------------------------------
console.log('\n--- Group 5: Check-In Eligibility ---')

// Fixed instant: 2026-12-14 10:00:00 IST (04:30 UTC) -> today='2026-12-14', yesterday='2026-12-13'
const checkInNow = new Date('2026-12-14T04:30:00.000Z')
const activeDaily = {
  scheduleType: 'daily',
  startDate: '2026-12-01',
  endDate: '2026-12-20',
  status: 'active'
}

const todayCheck = validateCheckInEligibility({
  habit: activeDaily,
  scheduledDate: '2026-12-14',
  timeZone: 'Asia/Kolkata',
  now: checkInNow
})
assert(todayCheck.eligible === true && todayCheck.isBackfill === false, 'Today is eligible (not backfill)')

const yesterdayCheck = validateCheckInEligibility({
  habit: activeDaily,
  scheduledDate: '2026-12-13',
  timeZone: 'Asia/Kolkata',
  now: checkInNow
})
assert(yesterdayCheck.eligible === true && yesterdayCheck.isBackfill === true, 'Yesterday is eligible (isBackfill=true)')

const twoDaysAgoCheck = validateCheckInEligibility({
  habit: activeDaily,
  scheduledDate: '2026-12-12',
  timeZone: 'Asia/Kolkata',
  now: checkInNow
})
assert(
  twoDaysAgoCheck.eligible === false && twoDaysAgoCheck.code === 'BACKFILL_WINDOW_EXCEEDED',
  'Rejects dates older than yesterday (BACKFILL_WINDOW_EXCEEDED)'
)

const futureCheck = validateCheckInEligibility({
  habit: activeDaily,
  scheduledDate: '2026-12-15',
  timeZone: 'Asia/Kolkata',
  now: checkInNow
})
assert(
  futureCheck.eligible === false && futureCheck.code === 'FUTURE_DATE_NOT_ALLOWED',
  'Rejects future dates (FUTURE_DATE_NOT_ALLOWED)'
)

const invalidDateCheck = validateCheckInEligibility({
  habit: activeDaily,
  scheduledDate: '2026-02-29',
  timeZone: 'Asia/Kolkata',
  now: checkInNow
})
assert(
  invalidDateCheck.eligible === false && invalidDateCheck.code === 'INVALID_DATE',
  'Rejects invalid calendar dates (INVALID_DATE)'
)

const unscheduledWeekdayCheck = validateCheckInEligibility({
  habit: { ...activeDaily, scheduleType: 'weekdays' },
  scheduledDate: '2026-12-13', // Sunday
  timeZone: 'Asia/Kolkata',
  now: checkInNow
})
assert(
  unscheduledWeekdayCheck.eligible === false && unscheduledWeekdayCheck.code === 'UNSCHEDULED_DATE',
  'Rejects unscheduled Sunday on weekdays habit'
)

const pausedCheck = validateCheckInEligibility({
  habit: pausedHabit,
  scheduledDate: '2026-12-14',
  timeZone: 'Asia/Kolkata',
  now: checkInNow
})
assert(
  pausedCheck.eligible === false && pausedCheck.code === 'HABIT_PAUSED',
  'Rejects check-in on paused habit'
)

const archivedCheck = validateCheckInEligibility({
  habit: archivedHabit,
  scheduledDate: '2026-12-14',
  timeZone: 'Asia/Kolkata',
  now: checkInNow
})
assert(
  archivedCheck.eligible === false && archivedCheck.code === 'HABIT_ARCHIVED',
  'Rejects check-in on archived habit'
)

console.log('\n========================================')
console.log(`UTILITY TEST SUMMARY: ${passed}/${total} passed (${failed} failed)`)
console.log('========================================\n')

if (failed > 0) process.exit(1)

/**
 * Student OS — Habit Schedule, Streak & Check-In Eligibility Utilities
 *
 * Follows Habit.js weekday convention: 0 = Sunday through 6 = Saturday.
 * Implements no-guilt mechanics: unscheduled days, skipped logs, and paused
 * periods do not break streaks or count as missed days.
 */

import {
  DEFAULT_TIMEZONE,
  getDateRange,
  getTodayLocalDate,
  getWeekdayFromDateString,
  getYesterdayLocalDate,
  isValidDateString
} from './date.js'

export const WEEKDAY_DAILY = [0, 1, 2, 3, 4, 5, 6]
export const WEEKDAY_WEEKDAYS = [1, 2, 3, 4, 5]

/**
 * Resolves the effective active weekdays (0..6) for a habit based on scheduleType.
 *
 * @param {object} habit
 * @returns {number[]}
 */
export const getEffectiveSelectedWeekdays = (habit) => {
  if (!habit) return []
  const scheduleType = habit.scheduleType || 'daily'

  if (scheduleType === 'daily') {
    return [...WEEKDAY_DAILY]
  }
  if (scheduleType === 'weekdays') {
    return [...WEEKDAY_WEEKDAYS]
  }
  if (scheduleType === 'custom_weekly') {
    if (!Array.isArray(habit.selectedWeekdays)) return []
    return [...new Set(habit.selectedWeekdays)]
      .filter((d) => Number.isInteger(d) && d >= 0 && d <= 6)
      .sort((a, b) => a - b)
  }

  return []
}

/**
 * Checks whether `dateStr` falls within the habit's [startDate, endDate] inclusive bounds.
 *
 * @param {object} habit
 * @param {string} dateStr
 * @returns {boolean}
 */
export const isDateWithinHabitBounds = (habit, dateStr) => {
  if (!habit || !isValidDateString(dateStr) || !isValidDateString(habit.startDate)) {
    return false
  }
  if (dateStr < habit.startDate) {
    return false
  }
  if (habit.endDate) {
    if (!isValidDateString(habit.endDate)) return false
    if (dateStr > habit.endDate) return false
  }
  return true
}

/**
 * Determines whether a habit is scheduled on a specific `YYYY-MM-DD` date,
 * returning structured reason metadata.
 *
 * @param {object} habit
 * @param {string} dateStr
 * @param {{ ignoreStatus?: boolean }} [options]
 * @returns {{ scheduled: boolean, reason: string }}
 */
export const isHabitScheduledOnDate = (habit, dateStr, options = {}) => {
  const { ignoreStatus = false } = options

  if (!habit || !isValidDateString(dateStr) || !isValidDateString(habit.startDate)) {
    return { scheduled: false, reason: 'invalid_date' }
  }

  if (!ignoreStatus) {
    if (habit.status === 'archived') {
      return { scheduled: false, reason: 'habit_archived' }
    }
    if (habit.status === 'paused') {
      return { scheduled: false, reason: 'habit_paused' }
    }
  }

  if (!isDateWithinHabitBounds(habit, dateStr)) {
    return { scheduled: false, reason: 'outside_date_bounds' }
  }

  const weekday = getWeekdayFromDateString(dateStr)
  const activeWeekdays = getEffectiveSelectedWeekdays(habit)

  if (!activeWeekdays.includes(weekday)) {
    return { scheduled: false, reason: 'unscheduled_weekday' }
  }

  return { scheduled: true, reason: 'scheduled' }
}

/**
 * Boolean convenience wrapper around `isHabitScheduledOnDate`.
 *
 * @param {object} habit
 * @param {string} dateStr
 * @param {{ ignoreStatus?: boolean }} [options]
 * @returns {boolean}
 */
export const isDateScheduledForHabit = (habit, dateStr, options = {}) => {
  return isHabitScheduledOnDate(habit, dateStr, options).scheduled
}

/**
 * Validates whether a user is eligible to check in / log a habit for `scheduledDate`.
 * Enforces:
 * - Active habit status (rejects paused or archived)
 * - Valid YYYY-MM-DD date
 * - No future dates
 * - Approved backfill restriction: today or yesterday only (in user's timezone)
 * - Within [startDate, endDate]
 * - Scheduled weekday match
 *
 * @param {{
 *   habit: object,
 *   scheduledDate?: string,
 *   timeZone?: string,
 *   now?: Date
 * }} params
 * @returns {{
 *   eligible: boolean,
 *   code: string,
 *   message: string,
 *   scheduledDate?: string,
 *   todayLocalDate: string,
 *   yesterdayLocalDate: string,
 *   isBackfill?: boolean
 * }}
 */
export const validateCheckInEligibility = ({
  habit,
  scheduledDate,
  timeZone = DEFAULT_TIMEZONE,
  now = new Date()
}) => {
  const todayLocalDate = getTodayLocalDate(timeZone, now)
  const yesterdayLocalDate = getYesterdayLocalDate(timeZone, now)
  const targetDate = scheduledDate || todayLocalDate

  if (!habit) {
    return {
      eligible: false,
      code: 'HABIT_NOT_FOUND',
      message: 'Habit does not exist.',
      todayLocalDate,
      yesterdayLocalDate
    }
  }

  if (!isValidDateString(targetDate)) {
    return {
      eligible: false,
      code: 'INVALID_DATE',
      message: 'Scheduled date must be a valid YYYY-MM-DD calendar date.',
      todayLocalDate,
      yesterdayLocalDate
    }
  }

  if (habit.status === 'archived') {
    return {
      eligible: false,
      code: 'HABIT_ARCHIVED',
      message: 'Archived habits cannot be checked in.',
      scheduledDate: targetDate,
      todayLocalDate,
      yesterdayLocalDate
    }
  }

  if (habit.status === 'paused') {
    return {
      eligible: false,
      code: 'HABIT_PAUSED',
      message: 'Paused habits must be resumed before checking in.',
      scheduledDate: targetDate,
      todayLocalDate,
      yesterdayLocalDate
    }
  }

  if (targetDate > todayLocalDate) {
    return {
      eligible: false,
      code: 'FUTURE_DATE_NOT_ALLOWED',
      message: 'Future dates cannot be logged.',
      scheduledDate: targetDate,
      todayLocalDate,
      yesterdayLocalDate
    }
  }

  if (targetDate !== todayLocalDate && targetDate !== yesterdayLocalDate) {
    return {
      eligible: false,
      code: 'BACKFILL_WINDOW_EXCEEDED',
      message: 'Check-ins are only allowed for today or yesterday.',
      scheduledDate: targetDate,
      todayLocalDate,
      yesterdayLocalDate
    }
  }

  if (!isDateWithinHabitBounds(habit, targetDate)) {
    return {
      eligible: false,
      code: 'OUTSIDE_HABIT_DATES',
      message: 'Date falls outside the habit start and end date range.',
      scheduledDate: targetDate,
      todayLocalDate,
      yesterdayLocalDate
    }
  }

  const weekday = getWeekdayFromDateString(targetDate)
  const activeWeekdays = getEffectiveSelectedWeekdays(habit)
  if (!activeWeekdays.includes(weekday)) {
    return {
      eligible: false,
      code: 'UNSCHEDULED_DATE',
      message: 'This habit is not scheduled for the selected weekday.',
      scheduledDate: targetDate,
      todayLocalDate,
      yesterdayLocalDate
    }
  }

  return {
    eligible: true,
    code: 'ELIGIBLE',
    message: 'Habit is eligible for check-in on this date.',
    scheduledDate: targetDate,
    todayLocalDate,
    yesterdayLocalDate,
    isBackfill: targetDate === yesterdayLocalDate
  }
}

/**
 * Calculates current streak, longest streak, and date classifications for a habit.
 *
 * Rules:
 * - Evaluates local calendar dates from `habit.startDate` up to `min(todayLocalDate, habit.endDate)`.
 * - Future dates (> todayLocalDate) never count.
 * - Unscheduled weekdays and `'skipped'` logs do not break streaks.
 * - Explicit `pausedDates` or trailing unlogged dates on a currently `paused` habit preserve streaks.
 * - Past scheduled dates without `'completed'` or `'skipped'` break the current streak.
 * - Today (`todayLocalDate`) being `'pending'` or unlogged on an active habit does not break yesterday's streak.
 *
 * @param {{
 *   habit: object,
 *   logs?: Array<{ scheduledDate: string, status: string }>,
 *   todayLocalDate: string,
 *   pausedDates?: string[]|Set<string>
 * }} params
 */
export const calculateHabitStreaks = ({
  habit,
  logs = [],
  todayLocalDate,
  pausedDates = []
}) => {
  const emptyResult = {
    currentStreak: 0,
    longestStreak: 0,
    completedScheduledDates: [],
    missedScheduledDates: [],
    unscheduledDates: [],
    pausedDates: []
  }

  if (!habit || !isValidDateString(habit.startDate) || !isValidDateString(todayLocalDate)) {
    return emptyResult
  }

  const effectiveEnd =
    habit.endDate && isValidDateString(habit.endDate) && habit.endDate < todayLocalDate
      ? habit.endDate
      : todayLocalDate

  if (effectiveEnd < habit.startDate) {
    return emptyResult
  }

  const logByDate = new Map()
  let latestLoggedDate = null
  for (const log of logs) {
    if (log && isValidDateString(log.scheduledDate)) {
      logByDate.set(log.scheduledDate, log)
      if (!latestLoggedDate || log.scheduledDate > latestLoggedDate) {
        latestLoggedDate = log.scheduledDate
      }
    }
  }

  const pausedSet = pausedDates instanceof Set ? pausedDates : new Set(pausedDates)

  const dates = getDateRange(habit.startDate, effectiveEnd)
  let runningStreak = 0
  let longestStreak = 0

  const completedScheduledDates = []
  const missedScheduledDates = []
  const unscheduledDates = []
  const recordedPausedDates = []

  for (const dateStr of dates) {
    // Check schedule geometry (bounds & weekday) ignoring current habit.status
    const scheduleCheck = isHabitScheduledOnDate(habit, dateStr, { ignoreStatus: true })

    if (!scheduleCheck.scheduled) {
      unscheduledDates.push(dateStr)
      continue
    }

    const log = logByDate.get(dateStr)

    // Explicit pause window or trailing unlogged days while habit is currently paused
    const isTrailingPaused =
      habit.status === 'paused' &&
      !log &&
      (!latestLoggedDate || dateStr > latestLoggedDate)

    if (pausedSet.has(dateStr) || isTrailingPaused) {
      recordedPausedDates.push(dateStr)
      continue
    }

    if (log?.status === 'completed') {
      runningStreak += 1
      if (runningStreak > longestStreak) {
        longestStreak = runningStreak
      }
      completedScheduledDates.push(dateStr)
      continue
    }

    if (log?.status === 'skipped') {
      // Skipped days preserve streaks without incrementing
      continue
    }

    // Grace for today if still pending/unlogged and habit has not ended before today
    const isTodayPending =
      dateStr === todayLocalDate &&
      (!log || log.status === 'pending')

    if (isTodayPending) {
      continue
    }

    // Past scheduled day without completion or skip (or explicitly marked 'missed')
    missedScheduledDates.push(dateStr)
    runningStreak = 0
  }

  return {
    currentStreak: runningStreak,
    longestStreak,
    completedScheduledDates,
    missedScheduledDates,
    unscheduledDates,
    pausedDates: recordedPausedDates
  }
}

export default {
  WEEKDAY_DAILY,
  WEEKDAY_WEEKDAYS,
  getEffectiveSelectedWeekdays,
  isDateWithinHabitBounds,
  isHabitScheduledOnDate,
  isDateScheduledForHabit,
  validateCheckInEligibility,
  calculateHabitStreaks
}

import { ActivityEvent, FocusSession } from '../models/index.js'
import { getDateRange, getTodayLocalDate, getWeekdayFromDateString, normalizeTimeZone } from '../utils/date.js'
import { AppError } from '../utils/errors.js'

const computeIntensityLevel = (totalScoreActions) => {
  if (totalScoreActions <= 0) return 0
  if (totalScoreActions <= 2) return 1
  if (totalScoreActions <= 4) return 2
  if (totalScoreActions <= 6) return 3
  return 4
}

/**
 * Aggregates canonical ActivityEvents (and valid FocusSession minutes) by localDate
 * for a full calendar year in the user's timezone.
 */
export const getYearlyHeatmap = async ({ userId, userTimeZone, year }) => {
  const tz = normalizeTimeZone(userTimeZone)
  const todayLocalDate = getTodayLocalDate(tz)
  const currentYear = Number(todayLocalDate.slice(0, 4))

  const targetYear = year !== undefined ? Number(year) : currentYear
  if (!Number.isInteger(targetYear) || targetYear < 2000 || targetYear > currentYear) {
    throw AppError.badRequest(`Year must be an integer between 2000 and ${currentYear}.`)
  }

  const startDate = `${targetYear}-01-01`
  const endDate = `${targetYear}-12-31`
  const allYearDates = getDateRange(startDate, endDate)

  const [events, focusSessions] = await Promise.all([
    ActivityEvent.find({
      userId,
      localDate: { $gte: startDate, $lte: endDate }
    })
      .select('eventType sourceId localDate')
      .lean(),
    FocusSession.find({
      userId,
      status: 'completed',
      isValidForScoring: true,
      localDate: { $gte: startDate, $lte: endDate }
    })
      .select('localDate actualFocusMinutes')
      .lean()
  ])

  // Deduplicate by (eventType, sourceId) defensively and aggregate per localDate
  const seenKeys = new Set()
  const dayBuckets = new Map()

  const ensureBucket = (d) => {
    if (!dayBuckets.has(d)) {
      dayBuckets.set(d, {
        completedHabits: 0,
        completedTasks: 0,
        completedFocus: 0,
        focusMinutes: 0
      })
    }
    return dayBuckets.get(d)
  }

  for (const ev of events) {
    const dedupKey = `${ev.eventType}:${ev.sourceId}`
    if (seenKeys.has(dedupKey)) continue
    seenKeys.add(dedupKey)

    const bucket = ensureBucket(ev.localDate)
    if (ev.eventType === 'habit_completed') bucket.completedHabits += 1
    else if (ev.eventType === 'task_completed') bucket.completedTasks += 1
    else if (ev.eventType === 'focus_completed') bucket.completedFocus += 1
  }

  for (const s of focusSessions) {
    const bucket = ensureBucket(s.localDate)
    bucket.focusMinutes += s.actualFocusMinutes || 0
  }

  let activeDaysCount = 0
  let totalTrackedDays = 0
  let totalHabits = 0
  let totalTasks = 0
  let totalFocusMinutes = 0
  let runningStreak = 0
  let longestStreak = 0

  const days = allYearDates.map((dateStr) => {
    const isFuture = dateStr > todayLocalDate
    const isToday = dateStr === todayLocalDate
    const bucket = dayBuckets.get(dateStr) || {
      completedHabits: 0,
      completedTasks: 0,
      completedFocus: 0,
      focusMinutes: 0
    }

    const totalCount = isFuture
      ? 0
      : bucket.completedHabits + bucket.completedTasks + bucket.completedFocus

    const focusUnits = Math.floor((isFuture ? 0 : bucket.focusMinutes) / 30)
    const intensityLevel = isFuture
      ? 0
      : computeIntensityLevel(bucket.completedHabits + bucket.completedTasks + focusUnits)

    if (!isFuture) {
      totalTrackedDays += 1
      totalHabits += bucket.completedHabits
      totalTasks += bucket.completedTasks
      totalFocusMinutes += bucket.focusMinutes

      if (totalCount > 0) {
        activeDaysCount += 1
        runningStreak += 1
        if (runningStreak > longestStreak) longestStreak = runningStreak
      } else if (!isToday) {
        runningStreak = 0
      }
    }

    return {
      date: dateStr,
      dayOfWeek: getWeekdayFromDateString(dateStr),
      completedHabits: isFuture ? 0 : bucket.completedHabits,
      completedTasks: isFuture ? 0 : bucket.completedTasks,
      completedFocus: isFuture ? 0 : bucket.completedFocus,
      focusMinutes: isFuture ? 0 : bucket.focusMinutes,
      totalCount,
      intensityLevel,
      isToday,
      isFuture
    }
  })

  const isLeapYear =
    (targetYear % 4 === 0 && targetYear % 100 !== 0) || targetYear % 400 === 0

  return {
    year: targetYear,
    currentYear,
    isLeapYear,
    todayLocalDate,
    summary: {
      activeDaysCount,
      totalTrackedDays,
      totalHabits,
      totalTasks,
      totalFocusHours: Number((totalFocusMinutes / 60).toFixed(1)),
      currentStreak: runningStreak,
      longestStreak
    },
    days
  }
}

export default {
  getYearlyHeatmap
}

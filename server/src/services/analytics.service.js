import { FocusSession, Habit, HabitLog, Task } from '../models/index.js'
import { addDaysToDateString, getDateRange, getTodayLocalDate, isValidDateString, normalizeTimeZone } from '../utils/date.js'
import { isHabitScheduledOnDate } from '../utils/habitSchedule.js'
import { DEFAULT_DAILY_FOCUS_TARGET_MINUTES } from './focus.service.js'

const BASE_WEIGHTS = {
  habits: 0.50,
  tasks: 0.30,
  focus: 0.20
}

/**
 * Pure, authoritative EUPRESIA Productivity Score calculator:
 * Score = 0.50H + 0.30T + 0.20F
 * Dynamically redistributes weights if any component has no eligible activity.
 */
export const computeWeightedProductivityScore = ({
  habitCompleted = 0,
  habitEligible = 0,
  taskCompleted = 0,
  taskEligible = 0,
  focusMinutes = 0,
  focusTargetMinutes = DEFAULT_DAILY_FOCUS_TARGET_MINUTES,
  focusSessionsCount = 0
}) => {
  const hActive = habitEligible > 0
  const tActive = taskEligible > 0
  const fActive = focusSessionsCount > 0 || focusMinutes > 0

  const hScore = hActive ? Math.min(100, Math.round((habitCompleted / habitEligible) * 100)) : null
  const tScore = tActive ? Math.min(100, Math.round((taskCompleted / taskEligible) * 100)) : null
  const fScore =
    fActive && focusTargetMinutes > 0
      ? Math.min(100, Math.round((focusMinutes / focusTargetMinutes) * 100))
      : null

  const activeWeightSum =
    (hActive ? BASE_WEIGHTS.habits : 0) +
    (tActive ? BASE_WEIGHTS.tasks : 0) +
    (fActive ? BASE_WEIGHTS.focus : 0)

  const hEffectiveWeight = hActive && activeWeightSum > 0 ? BASE_WEIGHTS.habits / activeWeightSum : 0
  const tEffectiveWeight = tActive && activeWeightSum > 0 ? BASE_WEIGHTS.tasks / activeWeightSum : 0
  const fEffectiveWeight = fActive && activeWeightSum > 0 ? BASE_WEIGHTS.focus / activeWeightSum : 0

  const overallScore =
    activeWeightSum > 0
      ? Math.round(
          (hScore ?? 0) * hEffectiveWeight +
            (tScore ?? 0) * tEffectiveWeight +
            (fScore ?? 0) * fEffectiveWeight
        )
      : 0

  return {
    score: overallScore,
    isEmpty: activeWeightSum === 0,
    redistributed: activeWeightSum > 0 && activeWeightSum < 1,
    formula: '0.50H + 0.30T + 0.20F',
    components: {
      habits: {
        active: hActive,
        score: hScore ?? 0,
        baseWeight: BASE_WEIGHTS.habits,
        effectiveWeight: Number(hEffectiveWeight.toFixed(4)),
        completed: habitCompleted,
        eligible: habitEligible
      },
      tasks: {
        active: tActive,
        score: tScore ?? 0,
        baseWeight: BASE_WEIGHTS.tasks,
        effectiveWeight: Number(tEffectiveWeight.toFixed(4)),
        completed: taskCompleted,
        eligible: taskEligible
      },
      focus: {
        active: fActive,
        score: fScore ?? 0,
        baseWeight: BASE_WEIGHTS.focus,
        effectiveWeight: Number(fEffectiveWeight.toFixed(4)),
        actualMinutes: focusMinutes,
        targetMinutes: focusTargetMinutes,
        sessionsCount: focusSessionsCount
      }
    }
  }
}

const computeRangeFromData = ({ fromDate, toDate, habits, logMap, tasksByDate, focusByDate }) => {
  const dates = getDateRange(fromDate, toDate)
  let totalHabitEligible = 0
  let totalHabitCompleted = 0
  let totalTaskEligible = 0
  let totalTaskCompleted = 0
  let totalFocusMinutes = 0
  let totalFocusSessions = 0

  const dailySeries = []
  let latestDayScore = null

  for (const d of dates) {
    let dayHabitEligible = 0
    let dayHabitCompleted = 0

    for (const h of habits) {
      const logStatus = logMap.get(`${h._id.toString()}_${d}`)
      if (logStatus === 'skipped') continue

      const sched = isHabitScheduledOnDate(h, d, { ignoreStatus: false })
      if (!sched.scheduled) continue

      dayHabitEligible += 1
      if (logStatus === 'completed') {
        dayHabitCompleted += 1
      }
    }

    const dayTasks = tasksByDate.get(d) || []
    const dayTaskEligible = dayTasks.length
    const dayTaskCompleted = dayTasks.filter((t) => t.status === 'completed').length

    const dayFocus = focusByDate.get(d) || []
    const dayFocusMinutes = dayFocus.reduce((sum, s) => sum + (s.actualFocusMinutes || 0), 0)

    totalHabitEligible += dayHabitEligible
    totalHabitCompleted += dayHabitCompleted
    totalTaskEligible += dayTaskEligible
    totalTaskCompleted += dayTaskCompleted
    totalFocusMinutes += dayFocusMinutes
    totalFocusSessions += dayFocus.length

    const dayScore = computeWeightedProductivityScore({
      habitCompleted: dayHabitCompleted,
      habitEligible: dayHabitEligible,
      taskCompleted: dayTaskCompleted,
      taskEligible: dayTaskEligible,
      focusMinutes: dayFocusMinutes,
      focusTargetMinutes: DEFAULT_DAILY_FOCUS_TARGET_MINUTES,
      focusSessionsCount: dayFocus.length
    })

    dailySeries.push({
      date: d,
      day: d.slice(5), // MM-DD label
      habits: dayScore.components.habits.score,
      tasks: dayScore.components.tasks.score,
      focusMinutes: dayFocusMinutes,
      score: dayScore.score
    })

    if (d === toDate) {
      latestDayScore = {
        date: d,
        ...dayScore
      }
    }
  }

  const focusTargetForRange = dates.length * DEFAULT_DAILY_FOCUS_TARGET_MINUTES
  const aggregate = computeWeightedProductivityScore({
    habitCompleted: totalHabitCompleted,
    habitEligible: totalHabitEligible,
    taskCompleted: totalTaskCompleted,
    taskEligible: totalTaskEligible,
    focusMinutes: totalFocusMinutes,
    focusTargetMinutes: focusTargetForRange,
    focusSessionsCount: totalFocusSessions
  })

  // Real task domain/category breakdown (scoped strictly to [fromDate, toDate])
  const domainCounts = new Map()
  let completedTasksCount = 0
  for (const d of dates) {
    const dayTasks = tasksByDate.get(d)
    if (!dayTasks) continue
    for (const t of dayTasks) {
      if (t.status !== 'completed') continue
      completedTasksCount += 1
      const cat = t.category || 'study'
      domainCounts.set(cat, (domainCounts.get(cat) || 0) + 1)
    }
  }

  const categoryColors = {
    study: '#10B981',
    skills: '#8B5CF6',
    fitness: '#F59E0B',
    health: '#3B82F6',
    personal: '#EC4899',
    custom: '#64748B'
  }

  const domainBreakdown = Array.from(domainCounts.entries()).map(([cat, count]) => ({
    name: cat.charAt(0).toUpperCase() + cat.slice(1),
    count,
    value:
      completedTasksCount > 0 ? Math.round((count / completedTasksCount) * 100) : 0,
    color: categoryColors[cat] || '#64748B'
  }))

  return {
    aggregate,
    dailySeries,
    latestDayScore,
    domainBreakdown,
    daysCount: dates.length
  }
}

const loadRangeDataset = async ({ userId, fromDate, toDate }) => {
  const [habits, habitLogs, tasks, focusSessions] = await Promise.all([
    Habit.find({ userId, status: { $ne: 'archived' } }).lean(),
    HabitLog.find({
      userId,
      scheduledDate: { $gte: fromDate, $lte: toDate }
    })
      .select('habitId scheduledDate status')
      .lean(),
    Task.find({
      userId,
      scheduledDate: { $gte: fromDate, $lte: toDate },
      status: { $ne: 'cancelled' }
    })
      .select('scheduledDate status category')
      .lean(),
    FocusSession.find({
      userId,
      status: 'completed',
      isValidForScoring: true,
      localDate: { $gte: fromDate, $lte: toDate }
    })
      .select('localDate actualFocusMinutes')
      .lean()
  ])

  const logMap = new Map()
  for (const log of habitLogs) {
    logMap.set(`${log.habitId.toString()}_${log.scheduledDate}`, log.status)
  }

  const tasksByDate = new Map()
  for (const t of tasks) {
    if (!tasksByDate.has(t.scheduledDate)) tasksByDate.set(t.scheduledDate, [])
    tasksByDate.get(t.scheduledDate).push(t)
  }

  const focusByDate = new Map()
  for (const s of focusSessions) {
    if (!focusByDate.has(s.localDate)) focusByDate.set(s.localDate, [])
    focusByDate.get(s.localDate).push(s)
  }

  return { habits, logMap, tasksByDate, focusByDate }
}

const evaluateRangeMetrics = async ({ userId, fromDate, toDate }) => {
  const dataset = await loadRangeDataset({ userId, fromDate, toDate })
  return computeRangeFromData({ fromDate, toDate, ...dataset })
}

/**
 * Returns the live Productivity Score for a single date (defaults to today in user's timezone).
 */
export const getProductivityScore = async ({ userId, userTimeZone, date }) => {
  const tz = normalizeTimeZone(userTimeZone)
  const todayLocalDate = getTodayLocalDate(tz)
  const targetDate = date && isValidDateString(date) ? date : todayLocalDate

  const { aggregate } = await evaluateRangeMetrics({
    userId,
    fromDate: targetDate,
    toDate: targetDate
  })

  return {
    date: targetDate,
    todayLocalDate,
    ...aggregate
  }
}

/**
 * Returns full analytics summary + chart series for 7d, 30d, or 90d.
 */
export const getAnalyticsSummary = async ({ userId, userTimeZone, range = '7d' }) => {
  const tz = normalizeTimeZone(userTimeZone)
  const todayLocalDate = getTodayLocalDate(tz)

  const daysBack = range === '90d' ? 89 : range === '30d' ? 29 : 6
  const fromDate = addDaysToDateString(todayLocalDate, -daysBack)

  const prevToDate = addDaysToDateString(fromDate, -1)
  const prevFromDate = addDaysToDateString(prevToDate, -daysBack)

  // Single 4-query MongoDB load spanning [prevFromDate, todayLocalDate] instead of 8 duplicate queries
  const dataset = await loadRangeDataset({
    userId,
    fromDate: prevFromDate,
    toDate: todayLocalDate
  })
  const current = computeRangeFromData({ fromDate, toDate: todayLocalDate, ...dataset })
  const previous = computeRangeFromData({ fromDate: prevFromDate, toDate: prevToDate, ...dataset })

  const formatDelta = (currVal, prevVal) => {
    if (previous.aggregate.isEmpty) return 'No prior data'
    const diff = currVal - prevVal
    return `${diff >= 0 ? '+' : ''}${diff}%`
  }

  const cAgg = current.aggregate
  const pAgg = previous.aggregate

  const avgFocus = Math.round(
    cAgg.components.focus.actualMinutes / Math.max(1, current.daysCount)
  )

  return {
    range,
    todayLocalDate,
    fromDate,
    toDate: todayLocalDate,
    overallScore: cAgg.score,
    isEmpty: cAgg.isEmpty,
    redistributed: cAgg.redistributed,
    formula: cAgg.formula,
    scoreDelta: formatDelta(cAgg.score, pAgg.score),
    habitRate: cAgg.components.habits.score,
    habitDelta: formatDelta(cAgg.components.habits.score, pAgg.components.habits.score),
    eligibleHabits: `${cAgg.components.habits.completed} / ${cAgg.components.habits.eligible} done`,
    taskRate: cAgg.components.tasks.score,
    taskDelta: formatDelta(cAgg.components.tasks.score, pAgg.components.tasks.score),
    eligibleTasks: `${cAgg.components.tasks.completed} / ${cAgg.components.tasks.eligible} done`,
    focusMinutes: cAgg.components.focus.actualMinutes,
    focusTimeAverage: `${avgFocus}m / day`,
    components: cAgg.components,
    today: current.latestDayScore || {
      date: todayLocalDate,
      score: 0,
      isEmpty: true,
      redistributed: false,
      formula: cAgg.formula,
      components: cAgg.components
    },
    chartData: current.dailySeries,
    domainBreakdown: current.domainBreakdown
  }
}

export default {
  computeWeightedProductivityScore,
  getProductivityScore,
  getAnalyticsSummary
}

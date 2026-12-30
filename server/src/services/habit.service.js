import { Goal, Habit, HabitLog } from '../models/index.js'
import {
  addDaysToDateString,
  getTodayLocalDate,
  getWeekdayFromDateString,
  normalizeTimeZone
} from '../utils/date.js'
import { AppError } from '../utils/errors.js'
import { getUserEntitlement } from './subscription.service.js'
import {
  calculateHabitStreaks,
  isDateScheduledForHabit,
  isHabitScheduledOnDate
} from '../utils/habitSchedule.js'

/**
 * Maps a Mongoose Habit document into a clean API response object.
 * Excludes internal version keys and redundant legacy mirror fields.
 *
 * @param {any} habitDoc
 * @param {string} [todayLocalDate]
 * @returns {object}
 */
export const sanitizeHabit = (habitDoc, todayLocalDate = null) => {
  if (!habitDoc) return null
  const obj = typeof habitDoc.toObject === 'function' ? habitDoc.toObject() : { ...habitDoc }

  const sanitized = {
    id: obj._id ? obj._id.toString() : obj.id,
    userId: obj.userId ? obj.userId.toString() : obj.userId,
    title: obj.title,
    description: obj.description || '',
    category: obj.category,
    scheduleType: obj.scheduleType,
    selectedWeekdays: Array.isArray(obj.selectedWeekdays) ? obj.selectedWeekdays : [],
    targetValue: obj.targetValue,
    targetUnit: obj.targetUnit,
    habitType: obj.targetUnit === 'boolean' ? 'boolean' : 'measurable',
    startDate: obj.startDate,
    endDate: obj.endDate || null,
    reminderTime: obj.reminderTime || null,
    icon: obj.icon || 'check-circle',
    color: obj.color || '#10B981',
    status: obj.status,
    goalId: obj.goalId ? obj.goalId.toString() : null,
    sortOrder: obj.sortOrder ?? 0,
    createdAt: obj.createdAt,
    updatedAt: obj.updatedAt
  }

  if (todayLocalDate) {
    sanitized.isScheduledToday = isDateScheduledForHabit(sanitized, todayLocalDate)
  }

  return sanitized
}

const verifyOwnedGoalId = async (userId, goalId) => {
  if (!goalId) return
  const exists = await Goal.exists({ _id: goalId, userId })
  if (!exists) {
    throw AppError.badRequest('Referenced goalId was not found for this user.', 'INVALID_GOAL_ID')
  }
}

/**
 * Creates a new habit strictly owned by the authenticated user.
 *
 * @param {{ userId: any, userTimeZone?: string, payload: object }} params
 * @returns {Promise<object>}
 */
export const createHabit = async ({ userId, userTimeZone, payload }) => {
  await verifyOwnedGoalId(userId, payload.goalId)
  const entitlement = await getUserEntitlement(userId)
  if (!entitlement.isPremium && entitlement.activeHabitsLimit !== null) {
    const activeCount = await Habit.countDocuments({ userId, status: 'active' })
    if (activeCount >= entitlement.activeHabitsLimit) {
      throw new AppError(
        `Free plan supports up to ${entitlement.activeHabitsLimit} active habits. Upgrade to a EUPRESIA Pass for unlimited habits.`,
        403,
        'FREE_HABIT_LIMIT_REACHED'
      )
    }
  }

  const tz = normalizeTimeZone(userTimeZone)
  const todayLocalDate = getTodayLocalDate(tz)

  const targetUnit = payload.targetUnit !== undefined ? String(payload.targetUnit).trim().toLowerCase() : 'boolean'
  const targetValue =
    payload.targetValue !== undefined
      ? payload.targetValue
      : targetUnit === 'boolean'
      ? 1
      : 1

  const habitData = {
    ...payload,
    userId, // Always enforced from authenticated session
    status: 'active', // Always starts active
    targetUnit,
    targetValue,
    startDate: payload.startDate || todayLocalDate
  }

  const habit = await Habit.create(habitData)
  return sanitizeHabit(habit, todayLocalDate)
}

const WEEKDAY_SHORT_LABELS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat']

const buildWeeklyProgress = (habit, logsByDate, todayLocalDate) => {
  // Monday-to-Sunday week containing todayLocalDate (Mon=1..Sun=0)
  const dow = getWeekdayFromDateString(todayLocalDate)
  const offsetToMonday = dow === 0 ? -6 : 1 - dow
  const mondayDate = addDaysToDateString(todayLocalDate, offsetToMonday)

  const strip = []
  for (let i = 0; i < 7; i++) {
    const dateStr = addDaysToDateString(mondayDate, i)
    const log = logsByDate.get(dateStr)
    const sched = isHabitScheduledOnDate(habit, dateStr, { ignoreStatus: true })
    const dayIdx = getWeekdayFromDateString(dateStr)

    strip.push({
      date: dateStr,
      day: WEEKDAY_SHORT_LABELS[dayIdx],
      completed: log?.status === 'completed',
      status: log?.status || (sched.scheduled ? (dateStr < todayLocalDate ? 'missed' : 'pending') : 'unscheduled'),
      actualValue: log?.actualValue ?? 0,
      scheduled: sched.scheduled,
      isToday: dateStr === todayLocalDate,
      isFuture: dateStr > todayLocalDate
    })
  }
  return strip
}

const enrichHabitWithLogs = (habitObj, logs, todayLocalDate) => {
  const logsByDate = new Map()
  for (const log of logs) {
    logsByDate.set(log.scheduledDate, log)
  }

  const todayLogDoc = logsByDate.get(todayLocalDate) || null
  const streaks = calculateHabitStreaks({ habit: habitObj, logs, todayLocalDate })

  const completedCount = streaks.completedScheduledDates.length
  const missedCount = streaks.missedScheduledDates.length
  const denom = completedCount + missedCount
  const completionRate = denom > 0 ? Math.round((completedCount / denom) * 100) : 100

  return {
    ...habitObj,
    completedToday: todayLogDoc?.status === 'completed',
    actualValueToday: todayLogDoc?.actualValue ?? 0,
    todayLog: todayLogDoc
      ? {
          id: todayLogDoc._id ? todayLogDoc._id.toString() : todayLogDoc.id,
          scheduledDate: todayLogDoc.scheduledDate,
          status: todayLogDoc.status,
          completed: Boolean(todayLogDoc.completed),
          actualValue: todayLogDoc.actualValue ?? 0,
          note: todayLogDoc.note || '',
          completedAt: todayLogDoc.completedAt || null
        }
      : null,
    currentStreak: streaks.currentStreak,
    longestStreak: streaks.longestStreak,
    streak: streaks.currentStreak,
    bestStreak: streaks.longestStreak,
    completionRate,
    weeklyProgress: buildWeeklyProgress(habitObj, logsByDate, todayLocalDate)
  }
}

/**
 * Fetches habits belonging strictly to the authenticated user, enriched with
 * real HabitLog status, computed streaks, completion rate, and 7-day rhythm.
 *
 * @param {{ userId: any, userTimeZone?: string, filters?: { status?: string, category?: string } }} params
 * @returns {Promise<{ todayLocalDate: string, habits: object[] }>}
 */
export const getUserHabits = async ({ userId, userTimeZone, filters = {} }) => {
  const tz = normalizeTimeZone(userTimeZone)
  const todayLocalDate = getTodayLocalDate(tz)

  const query = { userId }

  if (filters.status && filters.status !== 'all') {
    query.status = filters.status
  } else if (!filters.status) {
    query.status = { $ne: 'archived' }
  }

  if (filters.category && filters.category !== 'all') {
    query.category = filters.category
  }

  const habits = await Habit.find(query).sort({ sortOrder: 1, createdAt: -1 }).limit(200).lean()
  const habitIds = habits.map((h) => h._id)

  const allLogs =
    habitIds.length > 0
      ? await HabitLog.find({
          userId,
          habitId: { $in: habitIds },
          scheduledDate: { $lte: todayLocalDate }
        })
          .select('habitId scheduledDate status completed actualValue note completedAt')
          .lean()
      : []

  const logsByHabitId = new Map()
  for (const log of allLogs) {
    const hid = log.habitId.toString()
    if (!logsByHabitId.has(hid)) logsByHabitId.set(hid, [])
    logsByHabitId.get(hid).push(log)
  }

  return {
    todayLocalDate,
    habits: habits.map((h) => {
      const sanitized = sanitizeHabit(h, todayLocalDate)
      const hLogs = logsByHabitId.get(sanitized.id) || []
      return enrichHabitWithLogs(sanitized, hLogs, todayLocalDate)
    })
  }
}

/**
 * Fetches a single habit by ID, enforcing user ownership.
 *
 * @param {{ userId: any, habitId: string, userTimeZone?: string }} params
 * @returns {Promise<object>}
 */
export const getHabitById = async ({ userId, habitId, userTimeZone }) => {
  const tz = normalizeTimeZone(userTimeZone)
  const todayLocalDate = getTodayLocalDate(tz)

  const habit = await Habit.findOne({ _id: habitId, userId }).lean()
  if (!habit) {
    throw AppError.notFound('Habit not found.')
  }

  return sanitizeHabit(habit, todayLocalDate)
}

/**
 * Updates an active or paused habit owned by the user.
 * Archived habits cannot be modified via ordinary updates.
 *
 * @param {{ userId: any, habitId: string, payload: object, userTimeZone?: string }} params
 * @returns {Promise<object>}
 */
export const updateHabit = async ({ userId, habitId, payload, userTimeZone }) => {
  const tz = normalizeTimeZone(userTimeZone)
  const todayLocalDate = getTodayLocalDate(tz)

  const habit = await Habit.findOne({ _id: habitId, userId })
  if (!habit) {
    throw AppError.notFound('Habit not found.')
  }

  if (payload.goalId) {
    await verifyOwnedGoalId(userId, payload.goalId)
  }

  if (habit.status === 'archived') {
    throw AppError.badRequest('Archived habits cannot be modified.')
  }

  // Apply validated fields onto document so Mongoose schema & pre('validate') run cleanly
  for (const [key, val] of Object.entries(payload)) {
    habit[key] = val
  }

  // Keep legacy mirror fields aligned when updated
  if (payload.title !== undefined) habit.name = payload.title
  if (payload.targetValue !== undefined) habit.target = payload.targetValue
  if (payload.targetUnit !== undefined) habit.unit = payload.targetUnit
  if (payload.reminderTime !== undefined) {
    habit.reminder = payload.reminderTime
      ? { enabled: true, time: payload.reminderTime }
      : { enabled: false, time: null }
  }

  await habit.save()
  return sanitizeHabit(habit, todayLocalDate)
}

/**
 * Pauses an active habit. Archived habits cannot be paused.
 *
 * @param {{ userId: any, habitId: string, userTimeZone?: string }} params
 * @returns {Promise<object>}
 */
export const pauseHabit = async ({ userId, habitId, userTimeZone }) => {
  const tz = normalizeTimeZone(userTimeZone)
  const todayLocalDate = getTodayLocalDate(tz)

  const habit = await Habit.findOne({ _id: habitId, userId })
  if (!habit) {
    throw AppError.notFound('Habit not found.')
  }

  if (habit.status === 'archived') {
    throw AppError.badRequest('Archived habits cannot be paused.')
  }

  if (habit.status !== 'paused') {
    habit.status = 'paused'
    await habit.save()
  }

  return sanitizeHabit(habit, todayLocalDate)
}

/**
 * Resumes a paused habit back to active status. Archived habits cannot be resumed.
 *
 * @param {{ userId: any, habitId: string, userTimeZone?: string }} params
 * @returns {Promise<object>}
 */
export const resumeHabit = async ({ userId, habitId, userTimeZone }) => {
  const tz = normalizeTimeZone(userTimeZone)
  const todayLocalDate = getTodayLocalDate(tz)

  const habit = await Habit.findOne({ _id: habitId, userId })
  if (!habit) {
    throw AppError.notFound('Habit not found.')
  }

  if (habit.status === 'archived') {
    throw AppError.badRequest('Archived habits cannot be resumed.')
  }

  if (habit.status !== 'active') {
    habit.status = 'active'
    await habit.save()
  }

  return sanitizeHabit(habit, todayLocalDate)
}

/**
 * Archives a habit owned by the user (soft delete preserving historical logs).
 *
 * @param {{ userId: any, habitId: string, userTimeZone?: string }} params
 * @returns {Promise<object>}
 */
export const archiveHabit = async ({ userId, habitId, userTimeZone }) => {
  const tz = normalizeTimeZone(userTimeZone)
  const todayLocalDate = getTodayLocalDate(tz)

  const habit = await Habit.findOne({ _id: habitId, userId })
  if (!habit) {
    throw AppError.notFound('Habit not found.')
  }

  if (habit.status !== 'archived') {
    habit.status = 'archived'
    await habit.save()
  }

  return sanitizeHabit(habit, todayLocalDate)
}

export default {
  sanitizeHabit,
  createHabit,
  getUserHabits,
  getHabitById,
  updateHabit,
  pauseHabit,
  resumeHabit,
  archiveHabit
}

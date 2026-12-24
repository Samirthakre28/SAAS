import { ActivityEvent, Habit, HabitLog, XpLedger } from '../models/index.js'
import { addDaysToDateString, getTodayLocalDate, normalizeTimeZone } from '../utils/date.js'
import { runWithOptionalTransaction } from '../utils/dbTransaction.js'
import { AppError } from '../utils/errors.js'
import { calculateHabitStreaks, validateCheckInEligibility } from '../utils/habitSchedule.js'

export const HABIT_COMPLETION_XP = 10

export const sanitizeHabitLog = (logDoc) => {
  if (!logDoc) return null
  const obj = typeof logDoc.toObject === 'function' ? logDoc.toObject() : { ...logDoc }

  return {
    id: obj._id ? obj._id.toString() : obj.id,
    habitId: obj.habitId ? obj.habitId.toString() : obj.habitId,
    userId: obj.userId ? obj.userId.toString() : obj.userId,
    scheduledDate: obj.scheduledDate,
    status: obj.status,
    completed: Boolean(obj.completed),
    actualValue: obj.actualValue ?? 0,
    note: obj.note || '',
    completedAt: obj.completedAt || null,
    createdAt: obj.createdAt,
    updatedAt: obj.updatedAt
  }
}

const upsertHabitLogAtomic = async (
  { userId, habitId, scheduledDate, status, actualValue, note, completedAt },
  session = null
) => {
  const utcMidnight = new Date(`${scheduledDate}T00:00:00.000Z`)
  const completed = status === 'completed'

  const updateDoc = {
    $set: {
      userId,
      habitId,
      scheduledDate,
      date: utcMidnight,
      status,
      completed,
      actualValue,
      value: actualValue,
      note: note ?? '',
      completedAt: completed ? completedAt || new Date() : null
    }
  }

  try {
    return await HabitLog.findOneAndUpdate(
      { habitId, scheduledDate },
      updateDoc,
      { upsert: true, returnDocument: 'after', runValidators: true, session }
    )
  } catch (err) {
    // Handle concurrent first-insert race on unique (habitId, scheduledDate)
    if (err.code === 11000) {
      return HabitLog.findOneAndUpdate(
        { habitId, scheduledDate },
        updateDoc,
        { upsert: false, returnDocument: 'after', runValidators: true, session }
      )
    }
    throw err
  }
}

const syncActivityAndXp = async (
  { userId, habit, scheduledDate, newStatus, actualValue },
  session = null
) => {
  const habitIdStr = habit._id.toString()
  const sourceId = `${habitIdStr}_${scheduledDate}`

  if (newStatus === 'completed') {
    // 1. Ensure canonical ActivityEvent exists (idempotent)
    try {
      await ActivityEvent.findOneAndUpdate(
        { userId, eventType: 'habit_completed', sourceId },
        {
          $setOnInsert: {
            userId,
            eventType: 'habit_completed',
            sourceId,
            occurredAt: new Date(),
            localDate: scheduledDate,
            metadata: {
              habitId: habitIdStr,
              title: habit.title,
              category: habit.category,
              actualValue
            }
          }
        },
        { upsert: true, returnDocument: 'after', session }
      )
    } catch (err) {
      if (err.code !== 11000) throw err
    }

    // 2. Award XP once per active completion cycle
    const activeAwardQuery = XpLedger.findOne({
      userId,
      reason: 'habit_completion',
      'metadata.habitId': habitIdStr,
      'metadata.scheduledDate': scheduledDate,
      isReversed: false
    })
    if (session) activeAwardQuery.session(session)
    const activeAward = await activeAwardQuery

    if (activeAward) {
      return 0
    }

    const countQuery = XpLedger.countDocuments({
      userId,
      reason: 'habit_completion',
      'metadata.habitId': habitIdStr,
      'metadata.scheduledDate': scheduledDate
    })
    if (session) countQuery.session(session)
    const priorAttempts = await countQuery
    const attempt = priorAttempts + 1
    const sourceEventId = `habit_complete:${habitIdStr}:${scheduledDate}:${attempt}`

    try {
      await XpLedger.create(
        [
          {
            userId,
            sourceEventId,
            reason: 'habit_completion',
            xpDelta: HABIT_COMPLETION_XP,
            isReversed: false,
            metadata: {
              habitId: habitIdStr,
              scheduledDate,
              attempt
            }
          }
        ],
        session ? { session } : undefined
      )
      return HABIT_COMPLETION_XP
    } catch (err) {
      // Concurrent completion race hit unique sourceEventId -> already awarded by winner
      if (err.code === 11000) {
        return 0
      }
      throw err
    }
  }

  // Transitioned away from completed (undo / pending):
  // 1. Remove ActivityEvent so yearly heatmap stays accurate
  await ActivityEvent.deleteOne(
    { userId, eventType: 'habit_completed', sourceId },
    session ? { session } : undefined
  )

  // 2. Atomically claim and reverse any unreversed XP award once
  const claimedAward = await XpLedger.findOneAndUpdate(
    {
      userId,
      reason: 'habit_completion',
      'metadata.habitId': habitIdStr,
      'metadata.scheduledDate': scheduledDate,
      isReversed: false
    },
    {
      $set: {
        isReversed: true,
        reversedAt: new Date()
      }
    },
    { returnDocument: 'after', session }
  )

  if (!claimedAward) {
    return 0
  }

  try {
    await XpLedger.create(
      [
        {
          userId,
          sourceEventId: `habit_reversal:${claimedAward._id.toString()}`,
          originalLedgerId: claimedAward._id,
          reason: 'habit_reversal',
          xpDelta: -claimedAward.xpDelta,
          metadata: {
            habitId: habitIdStr,
            scheduledDate
          }
        }
      ],
      session ? { session } : undefined
    )
    return -claimedAward.xpDelta
  } catch (err) {
    if (err.code === 11000) {
      return 0
    }
    throw err
  }
}

const executeCheckInMutation = async ({
  userId,
  habit,
  scheduledDate,
  newStatus,
  actualValue,
  note,
  existingCompletedAt
}) => {
  const completedAt =
    newStatus === 'completed' ? existingCompletedAt || new Date() : null

  const { result, usedTransaction } = await runWithOptionalTransaction(
    async (session) => {
      const log = await upsertHabitLogAtomic(
        {
          userId,
          habitId: habit._id,
          scheduledDate,
          status: newStatus,
          actualValue,
          note,
          completedAt
        },
        session
      )

      const xpDelta = await syncActivityAndXp(
        { userId, habit, scheduledDate, newStatus, actualValue },
        session
      )

      return { log, xpDelta }
    },
    async () => {
      // Standalone MongoDB compensating-rollback fallback
      const previousLog = await HabitLog.findOne({
        habitId: habit._id,
        scheduledDate
      }).lean()

      const log = await upsertHabitLogAtomic({
        userId,
        habitId: habit._id,
        scheduledDate,
        status: newStatus,
        actualValue,
        note,
        completedAt
      })

      try {
        const xpDelta = await syncActivityAndXp({
          userId,
          habit,
          scheduledDate,
          newStatus,
          actualValue
        })
        return { log, xpDelta }
      } catch (err) {
        // Restore HabitLog to prior state so multi-document state does not drift
        if (previousLog) {
          const { _id, __v, ...rest } = previousLog
          await HabitLog.replaceOne({ _id }, rest)
        } else {
          await HabitLog.deleteOne({ _id: log._id })
        }
        throw err
      }
    }
  )

  return {
    log: sanitizeHabitLog(result.log),
    xpDelta: result.xpDelta,
    usedTransaction
  }
}

const loadOwnedHabitOrThrow = async (userId, habitId) => {
  const habit = await Habit.findOne({ _id: habitId, userId })
  if (!habit) {
    throw AppError.notFound('Habit not found.')
  }
  return habit
}

const computeStreakSummary = async (habit, todayLocalDate) => {
  const logs = await HabitLog.find({
    habitId: habit._id,
    userId: habit.userId,
    scheduledDate: { $lte: todayLocalDate }
  })
    .select('scheduledDate status actualValue')
    .lean()

  return calculateHabitStreaks({ habit, logs, todayLocalDate })
}

/**
 * Records a check-in (`POST /api/habits/:habitId/checkin`) for boolean or measurable habits.
 */
export const recordCheckIn = async ({
  userId,
  habitId,
  userTimeZone,
  scheduledDate,
  actualValue,
  note
}) => {
  const tz = normalizeTimeZone(userTimeZone)
  const habit = await loadOwnedHabitOrThrow(userId, habitId)

  const eligibility = validateCheckInEligibility({
    habit,
    scheduledDate,
    timeZone: tz
  })
  if (!eligibility.eligible) {
    throw AppError.badRequest(eligibility.message, { code: eligibility.code })
  }

  const targetDate = eligibility.scheduledDate
  const isBoolean = habit.targetUnit === 'boolean'

  let nextActualValue
  if (isBoolean) {
    if (actualValue !== undefined && actualValue !== 1) {
      throw AppError.badRequest(
        'Boolean habits require actualValue of 1 on check-in. Use PATCH or DELETE to edit/undo.'
      )
    }
    nextActualValue = 1
  } else {
    nextActualValue = actualValue !== undefined ? actualValue : habit.targetValue
  }

  const existingLog = await HabitLog.findOne({ habitId: habit._id, scheduledDate: targetDate }).lean()
  const newStatus = nextActualValue >= habit.targetValue ? 'completed' : 'pending'
  const nextNote = note !== undefined ? note : existingLog?.note || ''

  const mutation = await executeCheckInMutation({
    userId,
    habit,
    scheduledDate: targetDate,
    newStatus,
    actualValue: nextActualValue,
    note: nextNote,
    existingCompletedAt: existingLog?.completedAt
  })

  const streak = await computeStreakSummary(habit, eligibility.todayLocalDate)

  return {
    log: mutation.log,
    xpDelta: mutation.xpDelta,
    usedTransaction: mutation.usedTransaction,
    streak: {
      currentStreak: streak.currentStreak,
      longestStreak: streak.longestStreak,
      completedScheduledCount: streak.completedScheduledDates.length
    }
  }
}

/**
 * Edits a habit check-in (`PATCH /api/habits/:habitId/checkin`), handling
 * partial progress and pending <-> completed transitions.
 */
export const updateCheckIn = async ({
  userId,
  habitId,
  userTimeZone,
  scheduledDate,
  actualValue,
  note
}) => {
  const tz = normalizeTimeZone(userTimeZone)
  const habit = await loadOwnedHabitOrThrow(userId, habitId)

  const eligibility = validateCheckInEligibility({
    habit,
    scheduledDate,
    timeZone: tz
  })
  if (!eligibility.eligible) {
    throw AppError.badRequest(eligibility.message, { code: eligibility.code })
  }

  const targetDate = eligibility.scheduledDate
  const isBoolean = habit.targetUnit === 'boolean'

  if (isBoolean && actualValue !== undefined && actualValue !== 0 && actualValue !== 1) {
    throw AppError.badRequest('Boolean habits only accept actualValue of 0 or 1.')
  }

  const existingLog = await HabitLog.findOne({ habitId: habit._id, scheduledDate: targetDate }).lean()
  const nextActualValue =
    actualValue !== undefined ? actualValue : existingLog?.actualValue ?? 0
  const nextNote = note !== undefined ? note : existingLog?.note || ''
  const newStatus = nextActualValue >= habit.targetValue ? 'completed' : 'pending'

  const mutation = await executeCheckInMutation({
    userId,
    habit,
    scheduledDate: targetDate,
    newStatus,
    actualValue: nextActualValue,
    note: nextNote,
    existingCompletedAt: existingLog?.completedAt
  })

  const streak = await computeStreakSummary(habit, eligibility.todayLocalDate)

  return {
    log: mutation.log,
    xpDelta: mutation.xpDelta,
    usedTransaction: mutation.usedTransaction,
    streak: {
      currentStreak: streak.currentStreak,
      longestStreak: streak.longestStreak,
      completedScheduledCount: streak.completedScheduledDates.length
    }
  }
}

/**
 * Undoes a habit check-in (`DELETE /api/habits/:habitId/checkin`), resetting
 * the log to pending/0 and safely reversing XP & ActivityEvent once.
 */
export const undoCheckIn = async ({
  userId,
  habitId,
  userTimeZone,
  scheduledDate
}) => {
  const tz = normalizeTimeZone(userTimeZone)
  const habit = await loadOwnedHabitOrThrow(userId, habitId)

  const eligibility = validateCheckInEligibility({
    habit,
    scheduledDate,
    timeZone: tz
  })
  if (!eligibility.eligible) {
    throw AppError.badRequest(eligibility.message, { code: eligibility.code })
  }

  const targetDate = eligibility.scheduledDate
  const existingLog = await HabitLog.findOne({ habitId: habit._id, scheduledDate: targetDate }).lean()

  const mutation = await executeCheckInMutation({
    userId,
    habit,
    scheduledDate: targetDate,
    newStatus: 'pending',
    actualValue: 0,
    note: existingLog?.note || '',
    existingCompletedAt: null
  })

  const streak = await computeStreakSummary(habit, eligibility.todayLocalDate)

  return {
    log: mutation.log,
    xpDelta: mutation.xpDelta,
    usedTransaction: mutation.usedTransaction,
    streak: {
      currentStreak: streak.currentStreak,
      longestStreak: streak.longestStreak,
      completedScheduledCount: streak.completedScheduledDates.length
    }
  }
}

/**
 * Fetches HabitLog history (`GET /api/habits/:habitId/logs`) within a date range.
 */
export const getHabitLogs = async ({ userId, habitId, userTimeZone, from, to }) => {
  const tz = normalizeTimeZone(userTimeZone)
  const todayLocalDate = getTodayLocalDate(tz)
  await loadOwnedHabitOrThrow(userId, habitId)

  const rangeTo = to || todayLocalDate
  const rangeFrom = from || addDaysToDateString(rangeTo, -29)

  const logs = await HabitLog.find({
    habitId,
    userId,
    scheduledDate: { $gte: rangeFrom, $lte: rangeTo }
  }).sort({ scheduledDate: -1 })

  return {
    habitId,
    range: { from: rangeFrom, to: rangeTo },
    logs: logs.map(sanitizeHabitLog)
  }
}

/**
 * Computes habit streak and adherence stats (`GET /api/habits/:habitId/stats`)
 * over an explicitly defined scheduled-date range.
 */
export const getHabitStats = async ({ userId, habitId, userTimeZone, from, to }) => {
  const tz = normalizeTimeZone(userTimeZone)
  const todayLocalDate = getTodayLocalDate(tz)
  const habit = await loadOwnedHabitOrThrow(userId, habitId)

  const streakResult = await computeStreakSummary(habit, todayLocalDate)

  const rawMaxEnd =
    habit.endDate && habit.endDate < todayLocalDate ? habit.endDate : todayLocalDate
  const rangeTo = to && to < rawMaxEnd ? to : rawMaxEnd
  const rangeFrom = from && from > habit.startDate ? from : habit.startDate

  const completedInRange = streakResult.completedScheduledDates.filter(
    (d) => d >= rangeFrom && d <= rangeTo
  )
  const missedInRange = streakResult.missedScheduledDates.filter(
    (d) => d >= rangeFrom && d <= rangeTo
  )

  // Today (if scheduled, within range, active, and not completed/missed) counts as pending
  const isTodayInRange = todayLocalDate >= rangeFrom && todayLocalDate <= rangeTo
  const todayIsPending =
    isTodayInRange &&
    habit.status === 'active' &&
    !completedInRange.includes(todayLocalDate) &&
    !missedInRange.includes(todayLocalDate) &&
    !streakResult.unscheduledDates.includes(todayLocalDate) &&
    !streakResult.pausedDates.includes(todayLocalDate)

  const totalCompletedScheduledDays = completedInRange.length
  const totalMissedScheduledDays = missedInRange.length
  const totalPendingDays = todayIsPending ? 1 : 0
  const totalScheduledDaysInRange =
    totalCompletedScheduledDays + totalMissedScheduledDays + totalPendingDays

  const completionRate =
    totalScheduledDaysInRange > 0
      ? Math.round((totalCompletedScheduledDays / totalScheduledDaysInRange) * 100)
      : 0

  return {
    habitId,
    todayLocalDate,
    range: { from: rangeFrom, to: rangeTo },
    currentStreak: streakResult.currentStreak,
    longestStreak: streakResult.longestStreak,
    totalCompletedScheduledDays,
    totalPendingDays,
    totalMissedScheduledDays,
    completionRate
  }
}

export default {
  HABIT_COMPLETION_XP,
  sanitizeHabitLog,
  recordCheckIn,
  updateCheckIn,
  undoCheckIn,
  getHabitLogs,
  getHabitStats
}

import { ActivityEvent, Goal, Habit, Task, XpLedger } from '../models/index.js'
import { getTodayLocalDate, normalizeTimeZone } from '../utils/date.js'
import { runWithOptionalTransaction } from '../utils/dbTransaction.js'
import { AppError } from '../utils/errors.js'

export const TASK_COMPLETION_XP = 5

/**
 * Maps a Mongoose Task document into a clean API response object.
 *
 * @param {any} taskDoc
 * @param {string} [todayLocalDate]
 * @returns {object}
 */
export const sanitizeTask = (taskDoc, todayLocalDate = null) => {
  if (!taskDoc) return null
  const obj = typeof taskDoc.toObject === 'function' ? taskDoc.toObject() : { ...taskDoc }

  const isCompleted = obj.status === 'completed'
  const isOverdue =
    Boolean(todayLocalDate) &&
    Boolean(obj.scheduledDate) &&
    obj.scheduledDate < todayLocalDate &&
    obj.status !== 'completed' &&
    obj.status !== 'cancelled'

  return {
    id: obj._id ? obj._id.toString() : obj.id,
    userId: obj.userId ? obj.userId.toString() : obj.userId,
    goalId: obj.goalId ? obj.goalId.toString() : null,
    habitId: obj.habitId ? obj.habitId.toString() : null,
    title: obj.title,
    notes: obj.notes || '',
    scheduledDate: obj.scheduledDate,
    dueTime: obj.dueTime || null,
    priority: obj.priority,
    category: obj.category,
    estimatedDurationMinutes: obj.estimatedDurationMinutes ?? 25,
    status: obj.status,
    completedAt: obj.completedAt || null,
    isOverdue,
    isCompleted,
    createdAt: obj.createdAt,
    updatedAt: obj.updatedAt
  }
}

const verifyOwnedLinks = async ({ userId, goalId, habitId }) => {
  if (goalId) {
    const goalExists = await Goal.exists({ _id: goalId, userId })
    if (!goalExists) {
      throw AppError.badRequest('Referenced goalId was not found for this user.')
    }
  }
  if (habitId) {
    const habitExists = await Habit.exists({ _id: habitId, userId })
    if (!habitExists) {
      throw AppError.badRequest('Referenced habitId was not found for this user.')
    }
  }
}

const syncTaskActivityAndXp = async ({ userId, task, isCompleted }, session = null) => {
  const taskIdStr = task._id.toString()

  if (isCompleted) {
    // 1. Ensure ActivityEvent exists (idempotent)
    try {
      await ActivityEvent.findOneAndUpdate(
        { userId, eventType: 'task_completed', sourceId: taskIdStr },
        {
          $setOnInsert: {
            userId,
            eventType: 'task_completed',
            sourceId: taskIdStr,
            occurredAt: new Date(),
            localDate: task.scheduledDate,
            metadata: {
              taskId: taskIdStr,
              title: task.title,
              category: task.category,
              priority: task.priority
            }
          }
        },
        { upsert: true, returnDocument: 'after', session }
      )
    } catch (err) {
      if (err.code !== 11000) throw err
    }

    // 2. Award +5 XP once per active completion cycle
    const activeQuery = XpLedger.findOne({
      userId,
      reason: 'task_completion',
      'metadata.taskId': taskIdStr,
      isReversed: false
    })
    if (session) activeQuery.session(session)
    const activeAward = await activeQuery

    if (activeAward) {
      return 0
    }

    const countQuery = XpLedger.countDocuments({
      userId,
      reason: 'task_completion',
      'metadata.taskId': taskIdStr
    })
    if (session) countQuery.session(session)
    const priorAttempts = await countQuery
    const attempt = priorAttempts + 1

    try {
      await XpLedger.create(
        [
          {
            userId,
            sourceEventId: `task_complete:${taskIdStr}:${attempt}`,
            reason: 'task_completion',
            xpDelta: TASK_COMPLETION_XP,
            isReversed: false,
            metadata: {
              taskId: taskIdStr,
              scheduledDate: task.scheduledDate,
              attempt
            }
          }
        ],
        session ? { session } : undefined
      )
      return TASK_COMPLETION_XP
    } catch (err) {
      if (err.code === 11000) {
        return 0
      }
      throw err
    }
  }

  // Reopened or deleted: remove ActivityEvent and atomically reverse XP once
  await ActivityEvent.deleteOne(
    { userId, eventType: 'task_completed', sourceId: taskIdStr },
    session ? { session } : undefined
  )

  const claimedAward = await XpLedger.findOneAndUpdate(
    {
      userId,
      reason: 'task_completion',
      'metadata.taskId': taskIdStr,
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
          sourceEventId: `task_reversal:${claimedAward._id.toString()}`,
          originalLedgerId: claimedAward._id,
          reason: 'task_reversal',
          xpDelta: -claimedAward.xpDelta,
          metadata: {
            taskId: taskIdStr,
            scheduledDate: task.scheduledDate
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

/**
 * Creates a new task strictly owned by the authenticated user.
 */
export const createTask = async ({ userId, userTimeZone, payload }) => {
  const tz = normalizeTimeZone(userTimeZone)
  const todayLocalDate = getTodayLocalDate(tz)

  await verifyOwnedLinks({
    userId,
    goalId: payload.goalId,
    habitId: payload.habitId
  })

  const task = await Task.create({
    ...payload,
    userId,
    status: 'pending',
    completedAt: null,
    scheduledDate: payload.scheduledDate || todayLocalDate
  })

  return sanitizeTask(task, todayLocalDate)
}

/**
 * Lists tasks belonging strictly to the authenticated user.
 */
export const getUserTasks = async ({ userId, userTimeZone, filters = {} }) => {
  const tz = normalizeTimeZone(userTimeZone)
  const todayLocalDate = getTodayLocalDate(tz)

  const query = { userId }

  if (filters.date) {
    query.scheduledDate = filters.date
  }

  if (filters.status && filters.status !== 'all') {
    if (filters.status === 'overdue') {
      query.scheduledDate = { $lt: todayLocalDate }
      query.status = { $in: ['pending', 'in_progress'] }
    } else if (filters.status === 'upcoming') {
      query.scheduledDate = { $gt: todayLocalDate }
      query.status = { $in: ['pending', 'in_progress'] }
    } else {
      query.status = filters.status
    }
  }

  if (filters.category && filters.category !== 'all') {
    query.category = filters.category
  }

  if (filters.priority && filters.priority !== 'all') {
    query.priority = filters.priority
  }

  if (filters.search) {
    const escaped = filters.search.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
    query.$or = [
      { title: { $regex: escaped, $options: 'i' } },
      { notes: { $regex: escaped, $options: 'i' } }
    ]
  }

  const tasks = await Task.find(query).sort({ scheduledDate: 1, dueTime: 1, createdAt: -1 }).limit(500)

  return {
    todayLocalDate,
    tasks: tasks.map((t) => sanitizeTask(t, todayLocalDate))
  }
}

/**
 * Gets a single task owned by the user.
 */
export const getTaskById = async ({ userId, taskId, userTimeZone }) => {
  const tz = normalizeTimeZone(userTimeZone)
  const todayLocalDate = getTodayLocalDate(tz)

  const task = await Task.findOne({ _id: taskId, userId })
  if (!task) {
    throw AppError.notFound('Task not found.')
  }

  return sanitizeTask(task, todayLocalDate)
}

/**
 * Updates task fields (non-completion edits).
 */
export const updateTask = async ({ userId, taskId, payload, userTimeZone }) => {
  const tz = normalizeTimeZone(userTimeZone)
  const todayLocalDate = getTodayLocalDate(tz)

  const task = await Task.findOne({ _id: taskId, userId })
  if (!task) {
    throw AppError.notFound('Task not found.')
  }

  await verifyOwnedLinks({
    userId,
    goalId: payload.goalId,
    habitId: payload.habitId
  })

  for (const [key, val] of Object.entries(payload)) {
    task[key] = val
  }

  await task.save()
  return sanitizeTask(task, todayLocalDate)
}

/**
 * Deletes a task owned by the user and reverses any active task XP / ActivityEvent.
 */
export const deleteTask = async ({ userId, taskId }) => {
  const task = await Task.findOne({ _id: taskId, userId })
  if (!task) {
    throw AppError.notFound('Task not found.')
  }

  const snapshot = task.toObject()

  const { result } = await runWithOptionalTransaction(
    async (session) => {
      const xpDelta = await syncTaskActivityAndXp({ userId, task, isCompleted: false }, session)
      await Task.deleteOne({ _id: taskId, userId }, session ? { session } : undefined)
      return { xpDelta }
    },
    async () => {
      await Task.deleteOne({ _id: taskId, userId })
      try {
        const xpDelta = await syncTaskActivityAndXp({ userId, task, isCompleted: false })
        return { xpDelta }
      } catch (err) {
        const { _id, __v, ...rest } = snapshot
        await Task.create({ _id, ...rest })
        throw err
      }
    }
  )

  return {
    deletedTaskId: taskId,
    xpDelta: result.xpDelta
  }
}

/**
 * Completes a task idempotently, awarding +5 XP and creating an ActivityEvent once.
 */
export const completeTask = async ({ userId, taskId, userTimeZone }) => {
  const tz = normalizeTimeZone(userTimeZone)
  const todayLocalDate = getTodayLocalDate(tz)

  const task = await Task.findOne({ _id: taskId, userId })
  if (!task) {
    throw AppError.notFound('Task not found.')
  }

  const prevStatus = task.status
  const prevCompletedAt = task.completedAt

  const { result, usedTransaction } = await runWithOptionalTransaction(
    async (session) => {
      const updated = await Task.findOneAndUpdate(
        { _id: taskId, userId },
        {
          $set: {
            status: 'completed',
            completedAt: prevCompletedAt || new Date()
          }
        },
        { returnDocument: 'after', runValidators: true, session }
      )
      const xpDelta = await syncTaskActivityAndXp({ userId, task: updated, isCompleted: true }, session)
      return { task: updated, xpDelta }
    },
    async () => {
      const updated = await Task.findOneAndUpdate(
        { _id: taskId, userId },
        {
          $set: {
            status: 'completed',
            completedAt: prevCompletedAt || new Date()
          }
        },
        { returnDocument: 'after', runValidators: true }
      )
      try {
        const xpDelta = await syncTaskActivityAndXp({ userId, task: updated, isCompleted: true })
        return { task: updated, xpDelta }
      } catch (err) {
        await Task.updateOne(
          { _id: taskId, userId },
          { $set: { status: prevStatus, completedAt: prevCompletedAt } }
        )
        throw err
      }
    }
  )

  return {
    task: sanitizeTask(result.task, todayLocalDate),
    xpDelta: result.xpDelta,
    usedTransaction
  }
}

/**
 * Reopens a completed task idempotently, removing ActivityEvent and reversing -5 XP once.
 */
export const reopenTask = async ({ userId, taskId, userTimeZone }) => {
  const tz = normalizeTimeZone(userTimeZone)
  const todayLocalDate = getTodayLocalDate(tz)

  const task = await Task.findOne({ _id: taskId, userId })
  if (!task) {
    throw AppError.notFound('Task not found.')
  }

  const prevStatus = task.status
  const prevCompletedAt = task.completedAt

  const { result, usedTransaction } = await runWithOptionalTransaction(
    async (session) => {
      const updated = await Task.findOneAndUpdate(
        { _id: taskId, userId },
        { $set: { status: 'pending', completedAt: null } },
        { returnDocument: 'after', runValidators: true, session }
      )
      const xpDelta = await syncTaskActivityAndXp({ userId, task: updated, isCompleted: false }, session)
      return { task: updated, xpDelta }
    },
    async () => {
      const updated = await Task.findOneAndUpdate(
        { _id: taskId, userId },
        { $set: { status: 'pending', completedAt: null } },
        { returnDocument: 'after', runValidators: true }
      )
      try {
        const xpDelta = await syncTaskActivityAndXp({ userId, task: updated, isCompleted: false })
        return { task: updated, xpDelta }
      } catch (err) {
        await Task.updateOne(
          { _id: taskId, userId },
          { $set: { status: prevStatus, completedAt: prevCompletedAt } }
        )
        throw err
      }
    }
  )

  return {
    task: sanitizeTask(result.task, todayLocalDate),
    xpDelta: result.xpDelta,
    usedTransaction
  }
}

/**
 * Returns aggregated task statistics for the authenticated user.
 */
export const getTaskStats = async ({ userId, userTimeZone }) => {
  const tz = normalizeTimeZone(userTimeZone)
  const todayLocalDate = getTodayLocalDate(tz)

  const allTasks = await Task.find({ userId }).select('scheduledDate status').lean()

  let dueTodayCount = 0
  let completedTodayCount = 0
  let overdueCount = 0
  let upcomingCount = 0
  let completedTotalCount = 0
  let pendingTotalCount = 0

  for (const t of allTasks) {
    const isCompleted = t.status === 'completed'
    const isCancelled = t.status === 'cancelled'
    const isOpen = !isCompleted && !isCancelled

    if (isCompleted) completedTotalCount++
    if (isOpen) pendingTotalCount++

    if (t.scheduledDate === todayLocalDate && !isCancelled) {
      dueTodayCount++
      if (isCompleted) completedTodayCount++
    } else if (t.scheduledDate < todayLocalDate && isOpen) {
      overdueCount++
    } else if (t.scheduledDate > todayLocalDate && isOpen) {
      upcomingCount++
    }
  }

  const todayCompletionRate =
    dueTodayCount > 0 ? Math.round((completedTodayCount / dueTodayCount) * 100) : 0

  return {
    todayLocalDate,
    totalTasks: allTasks.length,
    dueTodayCount,
    completedTodayCount,
    pendingTodayCount: Math.max(0, dueTodayCount - completedTodayCount),
    overdueCount,
    upcomingCount,
    completedTotalCount,
    pendingTotalCount,
    todayCompletionRate
  }
}

export default {
  TASK_COMPLETION_XP,
  sanitizeTask,
  createTask,
  getUserTasks,
  getTaskById,
  updateTask,
  deleteTask,
  completeTask,
  reopenTask,
  getTaskStats
}

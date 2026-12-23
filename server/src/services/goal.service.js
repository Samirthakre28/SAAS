import { Goal, Habit, Task } from '../models/index.js'
import { addDaysToDateString, getTodayLocalDate, normalizeTimeZone } from '../utils/date.js'
import { AppError } from '../utils/errors.js'
import { getUserEntitlement } from './subscription.service.js'

const computeProgressPercentage = (currentMetric, targetMetric) => {
  const target = Math.max(1, Number(targetMetric) || 1)
  const current = Math.max(0, Number(currentMetric) || 0)
  return Math.min(100, Math.round((current / target) * 100))
}

export const sanitizeGoal = (doc, extras = {}) => {
  if (!doc) return null
  const obj = typeof doc.toObject === 'function' ? doc.toObject() : { ...doc }
  return {
    id: obj._id ? obj._id.toString() : obj.id,
    userId: obj.userId ? obj.userId.toString() : obj.userId,
    title: obj.title,
    description: obj.description || '',
    category: obj.category,
    durationDays: obj.durationDays,
    startDate: obj.startDate,
    endDate: obj.endDate,
    targetMetric: obj.targetMetric,
    currentMetric: obj.currentMetric ?? 0,
    unit: obj.unit || 'count',
    status: obj.status,
    connectedHabits: Array.isArray(obj.connectedHabits)
      ? obj.connectedHabits.map((h) => (h._id ? h._id.toString() : h.toString()))
      : [],
    progressPercentage: obj.progressPercentage ?? computeProgressPercentage(obj.currentMetric, obj.targetMetric),
    linkedTasksCount: extras.linkedTasksCount ?? 0,
    completedTasksCount: extras.completedTasksCount ?? 0,
    createdAt: obj.createdAt,
    updatedAt: obj.updatedAt
  }
}

const verifyOwnedHabits = async (userId, habitIds = []) => {
  if (!habitIds || habitIds.length === 0) return []
  const count = await Habit.countDocuments({ _id: { $in: habitIds }, userId })
  if (count !== habitIds.length) {
    throw AppError.badRequest('One or more connected habits were not found for this user.', 'INVALID_HABIT_ID')
  }
  return habitIds
}

export const createGoal = async ({ userId, userTimeZone, payload }) => {
  const tz = normalizeTimeZone(userTimeZone)
  const startDate = payload.startDate || getTodayLocalDate(tz)
  const endDate = addDaysToDateString(startDate, payload.durationDays)

  const connectedHabits = await verifyOwnedHabits(userId, payload.connectedHabits)
  const progressPercentage = computeProgressPercentage(payload.currentMetric, payload.targetMetric)
  const initialStatus = progressPercentage >= 100 ? 'completed' : 'active'

  if (initialStatus === 'active') {
    const entitlement = await getUserEntitlement(userId)
    if (!entitlement.isPremium && entitlement.activeGoalsLimit !== null) {
      const activeCount = await Goal.countDocuments({ userId, status: 'active' })
      if (activeCount >= entitlement.activeGoalsLimit) {
        throw new AppError(
          `Free plan supports up to ${entitlement.activeGoalsLimit} active goal. Upgrade to a EUPRESIA Pass for unlimited goals.`,
          403,
          'FREE_GOAL_LIMIT_REACHED'
        )
      }
    }
  }

  const goal = await Goal.create({
    userId,
    title: payload.title,
    description: payload.description,
    category: payload.category,
    durationDays: payload.durationDays,
    startDate,
    endDate,
    targetMetric: payload.targetMetric,
    currentMetric: payload.currentMetric,
    unit: payload.unit,
    status: initialStatus,
    connectedHabits,
    progressPercentage
  })

  return sanitizeGoal(goal)
}

export const getUserGoals = async ({ userId, status = 'all' }) => {
  const query = { userId }
  if (status && status !== 'all') {
    query.status = status
  }

  const goals = await Goal.find(query).sort({ createdAt: -1 }).lean()
  const goalIds = goals.map((g) => g._id)

  const taskStatsByGoal = new Map()
  if (goalIds.length > 0) {
    const tasks = await Task.find({ userId, goalId: { $in: goalIds } })
      .select('goalId status')
      .lean()
    for (const t of tasks) {
      const gId = t.goalId.toString()
      const cur = taskStatsByGoal.get(gId) || { total: 0, completed: 0 }
      cur.total += 1
      if (t.status === 'completed') cur.completed += 1
      taskStatsByGoal.set(gId, cur)
    }
  }

  return goals.map((g) => {
    const stats = taskStatsByGoal.get(g._id.toString()) || { total: 0, completed: 0 }
    return sanitizeGoal(g, {
      linkedTasksCount: stats.total,
      completedTasksCount: stats.completed
    })
  })
}

export const getGoalById = async ({ userId, goalId }) => {
  const goal = await Goal.findOne({ _id: goalId, userId }).lean()
  if (!goal) {
    throw AppError.notFound('Goal not found.', 'GOAL_NOT_FOUND')
  }

  const linkedTasks = await Task.find({ userId, goalId }).sort({ scheduledDate: 1 }).lean()
  return {
    goal: sanitizeGoal(goal, {
      linkedTasksCount: linkedTasks.length,
      completedTasksCount: linkedTasks.filter((t) => t.status === 'completed').length
    }),
    linkedTasks: linkedTasks.map((t) => ({
      id: t._id.toString(),
      title: t.title,
      scheduledDate: t.scheduledDate,
      priority: t.priority,
      status: t.status
    }))
  }
}

export const updateGoal = async ({ userId, goalId, updates }) => {
  const goal = await Goal.findOne({ _id: goalId, userId })
  if (!goal) {
    throw AppError.notFound('Goal not found.', 'GOAL_NOT_FOUND')
  }

  if (updates.connectedHabits !== undefined) {
    goal.connectedHabits = await verifyOwnedHabits(userId, updates.connectedHabits)
  }
  if (updates.title !== undefined) goal.title = updates.title
  if (updates.description !== undefined) goal.description = updates.description
  if (updates.category !== undefined) goal.category = updates.category
  if (updates.unit !== undefined) goal.unit = updates.unit
  if (updates.startDate !== undefined) goal.startDate = updates.startDate
  if (updates.durationDays !== undefined) goal.durationDays = updates.durationDays
  if (updates.startDate !== undefined || updates.durationDays !== undefined) {
    goal.endDate = addDaysToDateString(goal.startDate, goal.durationDays)
    goal.deadline = new Date(`${goal.endDate}T23:59:59.999Z`)
  }
  if (updates.targetMetric !== undefined) {
    goal.targetMetric = updates.targetMetric
    goal.targetValue = updates.targetMetric
  }
  if (updates.currentMetric !== undefined) {
    goal.currentMetric = updates.currentMetric
    goal.currentValue = updates.currentMetric
  }

  goal.progressPercentage = computeProgressPercentage(goal.currentMetric, goal.targetMetric)
  goal.progress = goal.progressPercentage

  if (updates.status !== undefined) {
    if (updates.status === 'active' && goal.status !== 'active') {
      const entitlement = await getUserEntitlement(userId)
      if (!entitlement.isPremium && entitlement.activeGoalsLimit !== null) {
        const activeCount = await Goal.countDocuments({ userId, status: 'active', _id: { $ne: goal._id } })
        if (activeCount >= entitlement.activeGoalsLimit) {
          throw new AppError(
            `Free plan supports up to ${entitlement.activeGoalsLimit} active goal. Upgrade to a EUPRESIA Pass for unlimited goals.`,
            403,
            'FREE_GOAL_LIMIT_REACHED'
          )
        }
      }
    }
    goal.status = updates.status
  } else if (goal.progressPercentage >= 100 && goal.status === 'active') {
    goal.status = 'completed'
  }

  await goal.save()
  return sanitizeGoal(goal)
}

export const deleteGoal = async ({ userId, goalId }) => {
  const deleted = await Goal.findOneAndDelete({ _id: goalId, userId })
  if (!deleted) {
    throw AppError.notFound('Goal not found.', 'GOAL_NOT_FOUND')
  }

  // Unlink tasks referencing this goal rather than deleting tasks
  await Task.updateMany({ userId, goalId }, { $set: { goalId: null } })

  return { deleted: true, goalId }
}

export default {
  createGoal,
  getUserGoals,
  getGoalById,
  updateGoal,
  deleteGoal
}

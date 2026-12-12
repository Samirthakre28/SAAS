import habitService from '../services/habit.service.js'
import habitCheckinService from '../services/habitCheckin.service.js'
import {
  validateCheckInBody,
  validateCreateHabitBody,
  validateDateRangeQuery,
  validateHabitIdParam,
  validateLifecycleActionBody,
  validateListHabitsQuery,
  validateUndoCheckInInput,
  validateUpdateHabitBody
} from '../validators/habit.validator.js'

export const createHabit = async (req, res, next) => {
  try {
    const payload = validateCreateHabitBody(req.body)
    const habit = await habitService.createHabit({
      userId: req.user._id,
      userTimeZone: req.user.timezone,
      payload
    })

    return res.status(201).json({
      success: true,
      message: 'Habit created successfully',
      data: { habit }
    })
  } catch (error) {
    next(error)
  }
}

export const getUserHabits = async (req, res, next) => {
  try {
    const filters = validateListHabitsQuery(req.query, req.user.timezone)
    const result = await habitService.getUserHabits({
      userId: req.user._id,
      userTimeZone: filters.timeZone || req.user.timezone,
      filters
    })

    return res.status(200).json({
      success: true,
      data: result
    })
  } catch (error) {
    next(error)
  }
}

export const getHabitById = async (req, res, next) => {
  try {
    const habitId = validateHabitIdParam(req.params.habitId)
    const habit = await habitService.getHabitById({
      userId: req.user._id,
      habitId,
      userTimeZone: req.user.timezone
    })

    return res.status(200).json({
      success: true,
      data: { habit }
    })
  } catch (error) {
    next(error)
  }
}

export const updateHabit = async (req, res, next) => {
  try {
    const habitId = validateHabitIdParam(req.params.habitId)
    const payload = validateUpdateHabitBody(req.body)
    const habit = await habitService.updateHabit({
      userId: req.user._id,
      habitId,
      payload,
      userTimeZone: req.user.timezone
    })

    return res.status(200).json({
      success: true,
      message: 'Habit updated successfully',
      data: { habit }
    })
  } catch (error) {
    next(error)
  }
}

export const pauseHabit = async (req, res, next) => {
  try {
    const habitId = validateHabitIdParam(req.params.habitId)
    validateLifecycleActionBody(req.body)
    const habit = await habitService.pauseHabit({
      userId: req.user._id,
      habitId,
      userTimeZone: req.user.timezone
    })

    return res.status(200).json({
      success: true,
      message: 'Habit paused successfully',
      data: { habit }
    })
  } catch (error) {
    next(error)
  }
}

export const resumeHabit = async (req, res, next) => {
  try {
    const habitId = validateHabitIdParam(req.params.habitId)
    validateLifecycleActionBody(req.body)
    const habit = await habitService.resumeHabit({
      userId: req.user._id,
      habitId,
      userTimeZone: req.user.timezone
    })

    return res.status(200).json({
      success: true,
      message: 'Habit resumed successfully',
      data: { habit }
    })
  } catch (error) {
    next(error)
  }
}

export const archiveHabit = async (req, res, next) => {
  try {
    const habitId = validateHabitIdParam(req.params.habitId)
    validateLifecycleActionBody(req.body)
    const habit = await habitService.archiveHabit({
      userId: req.user._id,
      habitId,
      userTimeZone: req.user.timezone
    })

    return res.status(200).json({
      success: true,
      message: 'Habit archived successfully',
      data: { habit }
    })
  } catch (error) {
    next(error)
  }
}

export const recordCheckIn = async (req, res, next) => {
  try {
    const habitId = validateHabitIdParam(req.params.habitId)
    const payload = validateCheckInBody(req.body, { requireUpdateField: false })
    const result = await habitCheckinService.recordCheckIn({
      userId: req.user._id,
      habitId,
      userTimeZone: req.user.timezone,
      ...payload
    })

    return res.status(200).json({
      success: true,
      message:
        result.log.status === 'completed'
          ? 'Habit check-in completed'
          : 'Habit progress recorded',
      data: result
    })
  } catch (error) {
    next(error)
  }
}

export const updateCheckIn = async (req, res, next) => {
  try {
    const habitId = validateHabitIdParam(req.params.habitId)
    const payload = validateCheckInBody(req.body, { requireUpdateField: true })
    const result = await habitCheckinService.updateCheckIn({
      userId: req.user._id,
      habitId,
      userTimeZone: req.user.timezone,
      ...payload
    })

    return res.status(200).json({
      success: true,
      message: 'Habit check-in updated',
      data: result
    })
  } catch (error) {
    next(error)
  }
}

export const undoCheckIn = async (req, res, next) => {
  try {
    const habitId = validateHabitIdParam(req.params.habitId)
    const { scheduledDate } = validateUndoCheckInInput(req.query, req.body)
    const result = await habitCheckinService.undoCheckIn({
      userId: req.user._id,
      habitId,
      userTimeZone: req.user.timezone,
      scheduledDate
    })

    return res.status(200).json({
      success: true,
      message: 'Habit check-in undone',
      data: result
    })
  } catch (error) {
    next(error)
  }
}

export const getHabitLogs = async (req, res, next) => {
  try {
    const habitId = validateHabitIdParam(req.params.habitId)
    const { from, to } = validateDateRangeQuery(req.query)
    const result = await habitCheckinService.getHabitLogs({
      userId: req.user._id,
      habitId,
      userTimeZone: req.user.timezone,
      from,
      to
    })

    return res.status(200).json({
      success: true,
      data: result
    })
  } catch (error) {
    next(error)
  }
}

export const getHabitStats = async (req, res, next) => {
  try {
    const habitId = validateHabitIdParam(req.params.habitId)
    const { from, to } = validateDateRangeQuery(req.query)
    const result = await habitCheckinService.getHabitStats({
      userId: req.user._id,
      habitId,
      userTimeZone: req.user.timezone,
      from,
      to
    })

    return res.status(200).json({
      success: true,
      data: result
    })
  } catch (error) {
    next(error)
  }
}

export default {
  createHabit,
  getUserHabits,
  getHabitById,
  updateHabit,
  pauseHabit,
  resumeHabit,
  archiveHabit,
  recordCheckIn,
  updateCheckIn,
  undoCheckIn,
  getHabitLogs,
  getHabitStats
}

import taskService from '../services/task.service.js'
import {
  validateCreateTaskBody,
  validateListTasksQuery,
  validateTaskIdParam,
  validateUpdateTaskBody
} from '../validators/task.validator.js'

export const createTask = async (req, res, next) => {
  try {
    const payload = validateCreateTaskBody(req.body)
    const task = await taskService.createTask({
      userId: req.user._id,
      userTimeZone: req.user.timezone,
      payload
    })

    return res.status(201).json({
      success: true,
      message: 'Task created successfully',
      data: { task }
    })
  } catch (error) {
    next(error)
  }
}

export const getUserTasks = async (req, res, next) => {
  try {
    const filters = validateListTasksQuery(req.query, req.user.timezone)
    const result = await taskService.getUserTasks({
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

export const getTaskStats = async (req, res, next) => {
  try {
    const stats = await taskService.getTaskStats({
      userId: req.user._id,
      userTimeZone: req.user.timezone
    })

    return res.status(200).json({
      success: true,
      data: stats
    })
  } catch (error) {
    next(error)
  }
}

export const getTaskById = async (req, res, next) => {
  try {
    const taskId = validateTaskIdParam(req.params.taskId)
    const task = await taskService.getTaskById({
      userId: req.user._id,
      taskId,
      userTimeZone: req.user.timezone
    })

    return res.status(200).json({
      success: true,
      data: { task }
    })
  } catch (error) {
    next(error)
  }
}

export const updateTask = async (req, res, next) => {
  try {
    const taskId = validateTaskIdParam(req.params.taskId)
    const payload = validateUpdateTaskBody(req.body)
    const task = await taskService.updateTask({
      userId: req.user._id,
      taskId,
      payload,
      userTimeZone: req.user.timezone
    })

    return res.status(200).json({
      success: true,
      message: 'Task updated successfully',
      data: { task }
    })
  } catch (error) {
    next(error)
  }
}

export const deleteTask = async (req, res, next) => {
  try {
    const taskId = validateTaskIdParam(req.params.taskId)
    const result = await taskService.deleteTask({
      userId: req.user._id,
      taskId
    })

    return res.status(200).json({
      success: true,
      message: 'Task deleted successfully',
      data: result
    })
  } catch (error) {
    next(error)
  }
}

export const completeTask = async (req, res, next) => {
  try {
    const taskId = validateTaskIdParam(req.params.taskId)
    const result = await taskService.completeTask({
      userId: req.user._id,
      taskId,
      userTimeZone: req.user.timezone
    })

    return res.status(200).json({
      success: true,
      message: 'Task completed',
      data: result
    })
  } catch (error) {
    next(error)
  }
}

export const reopenTask = async (req, res, next) => {
  try {
    const taskId = validateTaskIdParam(req.params.taskId)
    const result = await taskService.reopenTask({
      userId: req.user._id,
      taskId,
      userTimeZone: req.user.timezone
    })

    return res.status(200).json({
      success: true,
      message: 'Task reopened',
      data: result
    })
  } catch (error) {
    next(error)
  }
}

export default {
  createTask,
  getUserTasks,
  getTaskStats,
  getTaskById,
  updateTask,
  deleteTask,
  completeTask,
  reopenTask
}

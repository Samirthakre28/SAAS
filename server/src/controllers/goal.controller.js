import goalService from '../services/goal.service.js'
import {
  validateCreateGoalBody,
  validateGoalIdParam,
  validateListGoalsQuery,
  validateUpdateGoalBody
} from '../validators/goal.validator.js'

export const createGoal = async (req, res, next) => {
  try {
    const payload = validateCreateGoalBody(req.body)
    const goal = await goalService.createGoal({
      userId: req.user._id,
      userTimeZone: req.user.timezone,
      payload
    })

    return res.status(201).json({
      success: true,
      message: 'Goal created successfully',
      data: { goal }
    })
  } catch (error) {
    next(error)
  }
}

export const listGoals = async (req, res, next) => {
  try {
    const status = validateListGoalsQuery(req.query)
    const goals = await goalService.getUserGoals({
      userId: req.user._id,
      status
    })

    return res.status(200).json({
      success: true,
      data: { goals }
    })
  } catch (error) {
    next(error)
  }
}

export const getGoal = async (req, res, next) => {
  try {
    const goalId = validateGoalIdParam(req.params.goalId)
    const result = await goalService.getGoalById({
      userId: req.user._id,
      goalId
    })

    return res.status(200).json({
      success: true,
      data: result
    })
  } catch (error) {
    next(error)
  }
}

export const updateGoal = async (req, res, next) => {
  try {
    const goalId = validateGoalIdParam(req.params.goalId)
    const updates = validateUpdateGoalBody(req.body)
    const goal = await goalService.updateGoal({
      userId: req.user._id,
      goalId,
      updates
    })

    return res.status(200).json({
      success: true,
      message: 'Goal updated successfully',
      data: { goal }
    })
  } catch (error) {
    next(error)
  }
}

export const deleteGoal = async (req, res, next) => {
  try {
    const goalId = validateGoalIdParam(req.params.goalId)
    const result = await goalService.deleteGoal({
      userId: req.user._id,
      goalId
    })

    return res.status(200).json({
      success: true,
      message: 'Goal deleted successfully',
      data: result
    })
  } catch (error) {
    next(error)
  }
}

export default {
  createGoal,
  listGoals,
  getGoal,
  updateGoal,
  deleteGoal
}

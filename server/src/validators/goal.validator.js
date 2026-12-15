import mongoose from 'mongoose'
import { isValidDateString } from '../utils/date.js'
import { AppError } from '../utils/errors.js'

const GOAL_CATEGORIES = ['study', 'fitness', 'skills', 'health', 'personal', 'custom']
const GOAL_STATUSES = ['active', 'completed', 'paused', 'archived']
const GOAL_DURATIONS = [30, 90, 180]

const ensurePlainObject = (val) => {
  if (!val || typeof val !== 'object' || Array.isArray(val)) {
    throw AppError.badRequest('Request body must be a JSON object.', 'VALIDATION_ERROR')
  }
}

export const validateGoalIdParam = (goalId) => {
  if (!goalId || typeof goalId !== 'string' || !mongoose.Types.ObjectId.isValid(goalId)) {
    throw AppError.badRequest('Invalid goalId parameter.', 'INVALID_GOAL_ID')
  }
  return goalId
}

export const validateListGoalsQuery = (query = {}) => {
  if (query.status === undefined) return 'all'
  if (typeof query.status !== 'string') {
    throw AppError.badRequest('Invalid goal status filter.', 'INVALID_STATUS')
  }
  const normalized = query.status.trim().toLowerCase()
  if (normalized !== 'all' && !GOAL_STATUSES.includes(normalized)) {
    throw AppError.badRequest(`Invalid goal status filter: ${normalized}`, 'INVALID_STATUS')
  }
  return normalized
}

export const validateCreateGoalBody = (body = {}) => {
  ensurePlainObject(body)
  const allowed = [
    'title',
    'description',
    'category',
    'durationDays',
    'startDate',
    'targetMetric',
    'currentMetric',
    'unit',
    'connectedHabits'
  ]
  const unexpected = Object.keys(body).filter((k) => !allowed.includes(k))
  if (unexpected.length > 0) {
    throw AppError.badRequest(`Unexpected goal fields: ${unexpected.join(', ')}`, 'UNEXPECTED_FIELDS')
  }

  const title = typeof body.title === 'string' ? body.title.trim() : ''
  if (!title || title.length > 150) {
    throw AppError.badRequest('Goal title must be between 1 and 150 characters.', 'INVALID_TITLE')
  }

  const description = typeof body.description === 'string' ? body.description.trim() : ''
  if (description.length > 1000) {
    throw AppError.badRequest('Goal description cannot exceed 1000 characters.', 'INVALID_DESCRIPTION')
  }

  const category = typeof body.category === 'string' ? body.category.trim().toLowerCase() : 'study'
  if (!GOAL_CATEGORIES.includes(category)) {
    throw AppError.badRequest(`Invalid goal category: ${category}`, 'INVALID_CATEGORY')
  }

  const durationDays = body.durationDays !== undefined ? Number(body.durationDays) : 30
  if (!GOAL_DURATIONS.includes(durationDays)) {
    throw AppError.badRequest('Goal durationDays must be 30, 90, or 180.', 'INVALID_DURATION')
  }

  let startDate = body.startDate
  if (startDate !== undefined && !isValidDateString(startDate)) {
    throw AppError.badRequest('startDate must be a valid YYYY-MM-DD calendar date.', 'INVALID_START_DATE')
  }

  const targetMetric = body.targetMetric !== undefined ? Number(body.targetMetric) : 1
  if (!Number.isFinite(targetMetric) || targetMetric < 1) {
    throw AppError.badRequest('targetMetric must be a finite number >= 1.', 'INVALID_TARGET_METRIC')
  }

  const currentMetric = body.currentMetric !== undefined ? Number(body.currentMetric) : 0
  if (!Number.isFinite(currentMetric) || currentMetric < 0) {
    throw AppError.badRequest('currentMetric must be a finite non-negative number.', 'INVALID_CURRENT_METRIC')
  }

  const unit = typeof body.unit === 'string' && body.unit.trim() ? body.unit.trim().toLowerCase() : 'count'
  if (unit.length > 30) {
    throw AppError.badRequest('Unit cannot exceed 30 characters.', 'INVALID_UNIT')
  }

  let connectedHabits = []
  if (Array.isArray(body.connectedHabits)) {
    for (const hId of body.connectedHabits) {
      if (!mongoose.Types.ObjectId.isValid(hId)) {
        throw AppError.badRequest('connectedHabits must contain valid habit IDs.', 'INVALID_HABIT_ID')
      }
      connectedHabits.push(hId)
    }
  }

  return {
    title,
    description,
    category,
    durationDays,
    startDate,
    targetMetric,
    currentMetric,
    unit,
    connectedHabits
  }
}

export const validateUpdateGoalBody = (body = {}) => {
  ensurePlainObject(body)
  const allowed = [
    'title',
    'description',
    'category',
    'durationDays',
    'startDate',
    'targetMetric',
    'currentMetric',
    'unit',
    'status',
    'connectedHabits'
  ]
  const unexpected = Object.keys(body).filter((k) => !allowed.includes(k))
  if (unexpected.length > 0) {
    throw AppError.badRequest(`Unexpected goal fields: ${unexpected.join(', ')}`, 'UNEXPECTED_FIELDS')
  }

  const updates = {}
  if (body.title !== undefined) {
    const title = typeof body.title === 'string' ? body.title.trim() : ''
    if (!title || title.length > 150) {
      throw AppError.badRequest('Goal title must be between 1 and 150 characters.', 'INVALID_TITLE')
    }
    updates.title = title
  }
  if (body.description !== undefined) {
    const description = typeof body.description === 'string' ? body.description.trim() : ''
    if (description.length > 1000) {
      throw AppError.badRequest('Goal description cannot exceed 1000 characters.', 'INVALID_DESCRIPTION')
    }
    updates.description = description
  }
  if (body.category !== undefined) {
    const category = String(body.category).trim().toLowerCase()
    if (!GOAL_CATEGORIES.includes(category)) {
      throw AppError.badRequest(`Invalid goal category: ${category}`, 'INVALID_CATEGORY')
    }
    updates.category = category
  }
  if (body.durationDays !== undefined) {
    const durationDays = Number(body.durationDays)
    if (!GOAL_DURATIONS.includes(durationDays)) {
      throw AppError.badRequest('Goal durationDays must be 30, 90, or 180.', 'INVALID_DURATION')
    }
    updates.durationDays = durationDays
  }
  if (body.startDate !== undefined) {
    if (!isValidDateString(body.startDate)) {
      throw AppError.badRequest('startDate must be a valid YYYY-MM-DD calendar date.', 'INVALID_START_DATE')
    }
    updates.startDate = body.startDate
  }
  if (body.targetMetric !== undefined) {
    const targetMetric = Number(body.targetMetric)
    if (!Number.isFinite(targetMetric) || targetMetric < 1) {
      throw AppError.badRequest('targetMetric must be a finite number >= 1.', 'INVALID_TARGET_METRIC')
    }
    updates.targetMetric = targetMetric
  }
  if (body.currentMetric !== undefined) {
    const currentMetric = Number(body.currentMetric)
    if (!Number.isFinite(currentMetric) || currentMetric < 0) {
      throw AppError.badRequest('currentMetric must be a finite non-negative number.', 'INVALID_CURRENT_METRIC')
    }
    updates.currentMetric = currentMetric
  }
  if (body.unit !== undefined) {
    const unit = typeof body.unit === 'string' ? body.unit.trim().toLowerCase() : ''
    if (!unit || unit.length > 30) {
      throw AppError.badRequest('Unit must be between 1 and 30 characters.', 'INVALID_UNIT')
    }
    updates.unit = unit
  }
  if (body.status !== undefined) {
    const status = String(body.status).trim().toLowerCase()
    if (!GOAL_STATUSES.includes(status)) {
      throw AppError.badRequest(`Invalid goal status: ${status}`, 'INVALID_STATUS')
    }
    updates.status = status
  }
  if (body.connectedHabits !== undefined) {
    if (!Array.isArray(body.connectedHabits)) {
      throw AppError.badRequest('connectedHabits must be an array.', 'INVALID_HABITS')
    }
    for (const hId of body.connectedHabits) {
      if (!mongoose.Types.ObjectId.isValid(hId)) {
        throw AppError.badRequest('connectedHabits must contain valid habit IDs.', 'INVALID_HABIT_ID')
      }
    }
    updates.connectedHabits = body.connectedHabits
  }

  return updates
}

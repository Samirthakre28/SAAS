import mongoose from 'mongoose'
import { isValidDateString, isValidTimeZone } from '../utils/date.js'
import { AppError } from '../utils/errors.js'

const ALLOWED_HABIT_FIELDS = new Set([
  'title',
  'description',
  'category',
  'scheduleType',
  'selectedWeekdays',
  'targetValue',
  'targetUnit',
  'startDate',
  'endDate',
  'reminderTime',
  'icon',
  'color',
  'goalId',
  'sortOrder'
])

const ALLOWED_STATUS_FILTERS = new Set(['active', 'paused', 'archived', 'all'])
const ALLOWED_CATEGORIES = new Set(['all', 'study', 'fitness', 'skills', 'health', 'personal', 'custom'])

const ensurePlainObject = (val) => {
  if (!val || typeof val !== 'object' || Array.isArray(val)) {
    throw AppError.badRequest('Request body must be a JSON object.')
  }
}

const rejectUnknownFields = (body) => {
  const unknownKeys = Object.keys(body).filter((key) => !ALLOWED_HABIT_FIELDS.has(key))
  if (unknownKeys.length > 0) {
    throw AppError.badRequest(`Unexpected request field(s): ${unknownKeys.join(', ')}`)
  }
}

const validateGoalIdIfPresent = (goalId) => {
  if (goalId !== undefined && goalId !== null && goalId !== '') {
    if (!mongoose.Types.ObjectId.isValid(goalId)) {
      throw AppError.badRequest('Invalid goalId format.')
    }
  }
}

const validateScheduleInput = (body, isPartial = false) => {
  if (body.scheduleType === 'custom_weekly') {
    if (!Array.isArray(body.selectedWeekdays) || body.selectedWeekdays.length === 0) {
      throw AppError.badRequest('custom_weekly schedule requires a non-empty selectedWeekdays array.')
    }
  } else if (!isPartial && body.selectedWeekdays !== undefined && !Array.isArray(body.selectedWeekdays)) {
    throw AppError.badRequest('selectedWeekdays must be an array of integers (0-6).')
  }
}

/**
 * Validates `:habitId` route parameter as a valid MongoDB ObjectId.
 *
 * @param {string} habitId
 * @returns {string}
 */
export const validateHabitIdParam = (habitId) => {
  if (!habitId || typeof habitId !== 'string' || !mongoose.Types.ObjectId.isValid(habitId)) {
    throw AppError.badRequest('Invalid habitId parameter.')
  }
  return habitId
}

/**
 * Validates `POST /api/habits` request body.
 * Rejects unexpected properties and validates required cross-field rules.
 *
 * @param {object} body
 * @returns {object}
 */
export const validateCreateHabitBody = (body) => {
  ensurePlainObject(body)
  rejectUnknownFields(body)

  if (typeof body.title !== 'string' || !body.title.trim()) {
    throw AppError.badRequest('Habit title is required.')
  }

  validateGoalIdIfPresent(body.goalId)
  validateScheduleInput(body, false)

  const sanitized = {}
  for (const key of Object.keys(body)) {
    if (body[key] !== undefined) {
      sanitized[key] = key === 'goalId' && body[key] === '' ? null : body[key]
    }
  }

  return sanitized
}

/**
 * Validates `PATCH /api/habits/:habitId` request body.
 * Requires at least one allowed field and rejects unexpected properties.
 *
 * @param {object} body
 * @returns {object}
 */
export const validateUpdateHabitBody = (body) => {
  ensurePlainObject(body)
  rejectUnknownFields(body)

  const keys = Object.keys(body).filter((k) => body[k] !== undefined)
  if (keys.length === 0) {
    throw AppError.badRequest('At least one updatable habit field is required.')
  }

  if (body.title !== undefined && (typeof body.title !== 'string' || !body.title.trim())) {
    throw AppError.badRequest('Habit title cannot be empty.')
  }

  validateGoalIdIfPresent(body.goalId)
  validateScheduleInput(body, true)

  const sanitized = {}
  for (const key of keys) {
    sanitized[key] = key === 'goalId' && body[key] === '' ? null : body[key]
  }

  return sanitized
}

/**
 * Validates query parameters for `GET /api/habits` and optional timezone override.
 *
 * @param {object} query
 * @param {string} [userTimeZone]
 * @returns {{ status: string, category: string, timeZone?: string }}
 */
export const validateListHabitsQuery = (query = {}, userTimeZone) => {
  const status = typeof query.status === 'string' ? query.status.trim().toLowerCase() : 'active'
  if (!ALLOWED_STATUS_FILTERS.has(status)) {
    throw AppError.badRequest(`Invalid status filter: ${query.status}`)
  }

  const category = typeof query.category === 'string' ? query.category.trim().toLowerCase() : 'all'
  if (!ALLOWED_CATEGORIES.has(category)) {
    throw AppError.badRequest(`Invalid category filter: ${query.category}`)
  }

  if (query.timezone !== undefined) {
    if (!isValidTimeZone(query.timezone)) {
      throw AppError.badRequest(`Invalid timezone identifier: ${query.timezone}`)
    }
  }

  if (userTimeZone !== undefined && userTimeZone !== null && !isValidTimeZone(userTimeZone)) {
    throw AppError.badRequest(`User profile has an invalid timezone: ${userTimeZone}`)
  }

  return {
    status,
    category,
    timeZone: query.timezone ? query.timezone.trim() : undefined
  }
}

/**
 * Validates pause/resume/archive action requests (ensures no unexpected body fields).
 *
 * @param {object} body
 */
export const validateLifecycleActionBody = (body) => {
  if (body === undefined || body === null) return
  ensurePlainObject(body)
  if (Object.keys(body).length > 0) {
    throw AppError.badRequest('Unexpected request body properties for habit lifecycle action.')
  }
}

const ALLOWED_CHECKIN_FIELDS = new Set(['scheduledDate', 'actualValue', 'note'])

/**
 * Validates `POST /api/habits/:habitId/checkin` and `PATCH /api/habits/:habitId/checkin`.
 * Rejects client-supplied userId, xp, status, completed, or unknown fields.
 *
 * @param {object} body
 * @param {{ requireUpdateField?: boolean }} [options]
 * @returns {{ scheduledDate?: string, actualValue?: number, note?: string }}
 */
export const validateCheckInBody = (body, { requireUpdateField = false } = {}) => {
  if (body === undefined || body === null) {
    if (requireUpdateField) {
      throw AppError.badRequest('Request body with actualValue or note is required.')
    }
    return {}
  }

  ensurePlainObject(body)

  const unknownKeys = Object.keys(body).filter((key) => !ALLOWED_CHECKIN_FIELDS.has(key))
  if (unknownKeys.length > 0) {
    throw AppError.badRequest(`Unexpected request field(s): ${unknownKeys.join(', ')}`)
  }

  if (requireUpdateField && body.actualValue === undefined && body.note === undefined) {
    throw AppError.badRequest('At least one of actualValue or note is required to update a check-in.')
  }

  const sanitized = {}

  if (body.scheduledDate !== undefined) {
    if (typeof body.scheduledDate !== 'string' || !isValidDateString(body.scheduledDate.trim())) {
      throw AppError.badRequest('scheduledDate must be a valid calendar date formatted YYYY-MM-DD.')
    }
    sanitized.scheduledDate = body.scheduledDate.trim()
  }

  if (body.actualValue !== undefined) {
    if (typeof body.actualValue !== 'number' || !Number.isFinite(body.actualValue) || body.actualValue < 0) {
      throw AppError.badRequest('actualValue must be a finite non-negative number.')
    }
    sanitized.actualValue = body.actualValue
  }

  if (body.note !== undefined) {
    if (typeof body.note !== 'string') {
      throw AppError.badRequest('note must be a string.')
    }
    if (body.note.trim().length > 1000) {
      throw AppError.badRequest('note cannot exceed 1000 characters.')
    }
    sanitized.note = body.note.trim()
  }

  return sanitized
}

/**
 * Validates `DELETE /api/habits/:habitId/checkin` date input (from query or body).
 *
 * @param {object} query
 * @param {object} body
 * @returns {{ scheduledDate?: string }}
 */
export const validateUndoCheckInInput = (query = {}, body = {}) => {
  if (body && typeof body === 'object' && !Array.isArray(body)) {
    const unknownBodyKeys = Object.keys(body).filter((k) => k !== 'scheduledDate')
    if (unknownBodyKeys.length > 0) {
      throw AppError.badRequest(`Unexpected request field(s): ${unknownBodyKeys.join(', ')}`)
    }
  }

  const rawDate = query?.scheduledDate ?? body?.scheduledDate
  if (rawDate === undefined) return {}

  if (typeof rawDate !== 'string' || !isValidDateString(rawDate.trim())) {
    throw AppError.badRequest('scheduledDate must be a valid calendar date formatted YYYY-MM-DD.')
  }

  return { scheduledDate: rawDate.trim() }
}

/**
 * Validates `from` and `to` query parameters for habit logs and stats endpoints.
 *
 * @param {object} query
 * @returns {{ from?: string, to?: string }}
 */
export const validateDateRangeQuery = (query = {}) => {
  const result = {}

  if (query.from !== undefined) {
    if (typeof query.from !== 'string' || !isValidDateString(query.from.trim())) {
      throw AppError.badRequest('Query parameter "from" must be a valid YYYY-MM-DD date.')
    }
    result.from = query.from.trim()
  }

  if (query.to !== undefined) {
    if (typeof query.to !== 'string' || !isValidDateString(query.to.trim())) {
      throw AppError.badRequest('Query parameter "to" must be a valid YYYY-MM-DD date.')
    }
    result.to = query.to.trim()
  }

  if (result.from && result.to && result.from > result.to) {
    throw AppError.badRequest('Query parameter "from" cannot be later than "to".')
  }

  return result
}

export default {
  validateHabitIdParam,
  validateCreateHabitBody,
  validateUpdateHabitBody,
  validateListHabitsQuery,
  validateLifecycleActionBody,
  validateCheckInBody,
  validateUndoCheckInInput,
  validateDateRangeQuery
}

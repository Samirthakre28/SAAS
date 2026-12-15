import mongoose from 'mongoose'
import { isValidDateString, isValidTimeZone } from '../utils/date.js'
import { AppError } from '../utils/errors.js'

const ALLOWED_TASK_FIELDS = new Set([
  'title',
  'notes',
  'description', // accepted alias mapped to notes
  'scheduledDate',
  'dueDate', // accepted alias mapped to scheduledDate
  'dueTime',
  'priority',
  'category',
  'estimatedDurationMinutes',
  'status',
  'goalId',
  'habitId'
])

const ALLOWED_PRIORITIES = new Set(['all', 'urgent_important', 'high', 'medium', 'low'])
const ALLOWED_CATEGORIES = new Set(['all', 'study', 'fitness', 'skills', 'health', 'personal', 'custom'])
const ALLOWED_STATUS_FILTERS = new Set(['all', 'pending', 'in_progress', 'completed', 'cancelled', 'overdue', 'upcoming'])
const TIME_HHMM_REGEX = /^([01]\d|2[0-3]):([0-5]\d)$/

const ensurePlainObject = (val) => {
  if (!val || typeof val !== 'object' || Array.isArray(val)) {
    throw AppError.badRequest('Request body must be a JSON object.')
  }
}

const rejectUnknownFields = (body) => {
  const unknownKeys = Object.keys(body).filter((key) => !ALLOWED_TASK_FIELDS.has(key))
  if (unknownKeys.length > 0) {
    throw AppError.badRequest(`Unexpected request field(s): ${unknownKeys.join(', ')}`)
  }
}

const validateOptionalObjectId = (val, fieldName) => {
  if (val !== undefined && val !== null && val !== '') {
    if (!mongoose.Types.ObjectId.isValid(val)) {
      throw AppError.badRequest(`Invalid ${fieldName} format.`)
    }
  }
}

/**
 * Validates `:taskId` route parameter as a valid MongoDB ObjectId.
 *
 * @param {string} taskId
 * @returns {string}
 */
export const validateTaskIdParam = (taskId) => {
  if (!taskId || typeof taskId !== 'string' || !mongoose.Types.ObjectId.isValid(taskId)) {
    throw AppError.badRequest('Invalid taskId parameter.')
  }
  return taskId
}

/**
 * Validates `POST /api/tasks` request body.
 *
 * @param {object} body
 * @returns {object}
 */
export const validateCreateTaskBody = (body) => {
  ensurePlainObject(body)
  rejectUnknownFields(body)

  if (typeof body.title !== 'string' || !body.title.trim()) {
    throw AppError.badRequest('Task title is required.')
  }

  const rawDate = body.scheduledDate ?? body.dueDate
  if (rawDate !== undefined) {
    if (typeof rawDate !== 'string' || !isValidDateString(rawDate.trim())) {
      throw AppError.badRequest('scheduledDate must be a valid YYYY-MM-DD calendar date.')
    }
  }

  if (body.dueTime !== undefined && body.dueTime !== null && body.dueTime !== '') {
    if (typeof body.dueTime !== 'string' || !TIME_HHMM_REGEX.test(body.dueTime.trim())) {
      throw AppError.badRequest('dueTime must be in HH:mm 24-hour format.')
    }
  }

  if (body.estimatedDurationMinutes !== undefined) {
    if (
      typeof body.estimatedDurationMinutes !== 'number' ||
      !Number.isFinite(body.estimatedDurationMinutes) ||
      body.estimatedDurationMinutes < 5 ||
      body.estimatedDurationMinutes > 720
    ) {
      throw AppError.badRequest('estimatedDurationMinutes must be between 5 and 720.')
    }
  }

  validateOptionalObjectId(body.goalId, 'goalId')
  validateOptionalObjectId(body.habitId, 'habitId')

  const sanitized = {
    title: body.title.trim()
  }

  const notesVal = body.notes !== undefined ? body.notes : body.description
  if (notesVal !== undefined) {
    if (typeof notesVal !== 'string') {
      throw AppError.badRequest('notes/description must be a string.')
    }
    sanitized.notes = notesVal.trim()
  }

  if (rawDate !== undefined) sanitized.scheduledDate = rawDate.trim()
  if (body.dueTime !== undefined) {
    sanitized.dueTime = body.dueTime === '' || body.dueTime === null ? null : body.dueTime.trim()
  }
  if (body.priority !== undefined) sanitized.priority = body.priority
  if (body.category !== undefined) sanitized.category = body.category
  if (body.estimatedDurationMinutes !== undefined) {
    sanitized.estimatedDurationMinutes = body.estimatedDurationMinutes
  }
  if (body.goalId !== undefined) {
    sanitized.goalId = body.goalId === '' ? null : body.goalId
  }
  if (body.habitId !== undefined) {
    sanitized.habitId = body.habitId === '' ? null : body.habitId
  }

  return sanitized
}

/**
 * Validates `PATCH /api/tasks/:taskId` request body.
 *
 * @param {object} body
 * @returns {object}
 */
export const validateUpdateTaskBody = (body) => {
  ensurePlainObject(body)
  rejectUnknownFields(body)

  const keys = Object.keys(body).filter((k) => body[k] !== undefined)
  if (keys.length === 0) {
    throw AppError.badRequest('At least one updatable task field is required.')
  }

  if (body.title !== undefined && (typeof body.title !== 'string' || !body.title.trim())) {
    throw AppError.badRequest('Task title cannot be empty.')
  }

  const rawDate = body.scheduledDate ?? body.dueDate
  if (rawDate !== undefined) {
    if (typeof rawDate !== 'string' || !isValidDateString(rawDate.trim())) {
      throw AppError.badRequest('scheduledDate must be a valid YYYY-MM-DD calendar date.')
    }
  }

  if (body.dueTime !== undefined && body.dueTime !== null && body.dueTime !== '') {
    if (typeof body.dueTime !== 'string' || !TIME_HHMM_REGEX.test(body.dueTime.trim())) {
      throw AppError.badRequest('dueTime must be in HH:mm 24-hour format.')
    }
  }

  if (body.estimatedDurationMinutes !== undefined) {
    if (
      typeof body.estimatedDurationMinutes !== 'number' ||
      !Number.isFinite(body.estimatedDurationMinutes) ||
      body.estimatedDurationMinutes < 5 ||
      body.estimatedDurationMinutes > 720
    ) {
      throw AppError.badRequest('estimatedDurationMinutes must be between 5 and 720.')
    }
  }

  validateOptionalObjectId(body.goalId, 'goalId')
  validateOptionalObjectId(body.habitId, 'habitId')

  const sanitized = {}
  if (body.title !== undefined) sanitized.title = body.title.trim()
  const notesVal = body.notes !== undefined ? body.notes : body.description
  if (notesVal !== undefined) {
    if (typeof notesVal !== 'string') {
      throw AppError.badRequest('notes/description must be a string.')
    }
    sanitized.notes = notesVal.trim()
  }
  if (rawDate !== undefined) sanitized.scheduledDate = rawDate.trim()
  if (body.dueTime !== undefined) {
    sanitized.dueTime = body.dueTime === '' || body.dueTime === null ? null : body.dueTime.trim()
  }
  if (body.priority !== undefined) sanitized.priority = body.priority
  if (body.category !== undefined) sanitized.category = body.category
  if (body.estimatedDurationMinutes !== undefined) {
    sanitized.estimatedDurationMinutes = body.estimatedDurationMinutes
  }
  if (body.status !== undefined) {
    if (!['pending', 'in_progress', 'cancelled'].includes(body.status)) {
      throw AppError.badRequest('Use /complete or /reopen endpoints to complete or reopen a task.')
    }
    sanitized.status = body.status
  }
  if (body.goalId !== undefined) sanitized.goalId = body.goalId === '' ? null : body.goalId
  if (body.habitId !== undefined) sanitized.habitId = body.habitId === '' ? null : body.habitId

  return sanitized
}

/**
 * Validates `GET /api/tasks` query parameters.
 *
 * @param {object} query
 * @param {string} [userTimeZone]
 * @returns {object}
 */
export const validateListTasksQuery = (query = {}, userTimeZone) => {
  const status = typeof query.status === 'string' ? query.status.trim().toLowerCase() : 'all'
  if (!ALLOWED_STATUS_FILTERS.has(status)) {
    throw AppError.badRequest(`Invalid status filter: ${query.status}`)
  }

  const category = typeof query.category === 'string' ? query.category.trim().toLowerCase() : 'all'
  if (!ALLOWED_CATEGORIES.has(category)) {
    throw AppError.badRequest(`Invalid category filter: ${query.category}`)
  }

  const priority = typeof query.priority === 'string' ? query.priority.trim().toLowerCase() : 'all'
  if (!ALLOWED_PRIORITIES.has(priority)) {
    throw AppError.badRequest(`Invalid priority filter: ${query.priority}`)
  }

  let date
  if (query.date !== undefined) {
    if (typeof query.date !== 'string' || !isValidDateString(query.date.trim())) {
      throw AppError.badRequest('Query parameter "date" must be a valid YYYY-MM-DD date.')
    }
    date = query.date.trim()
  }

  if (query.timezone !== undefined && !isValidTimeZone(query.timezone)) {
    throw AppError.badRequest(`Invalid timezone identifier: ${query.timezone}`)
  }
  if (userTimeZone !== undefined && userTimeZone !== null && !isValidTimeZone(userTimeZone)) {
    throw AppError.badRequest(`User profile has an invalid timezone: ${userTimeZone}`)
  }

  return {
    status,
    category,
    priority,
    date,
    search: typeof query.search === 'string' ? query.search.trim().slice(0, 100) : '',
    timeZone: query.timezone ? query.timezone.trim() : undefined
  }
}

export default {
  validateTaskIdParam,
  validateCreateTaskBody,
  validateUpdateTaskBody,
  validateListTasksQuery
}

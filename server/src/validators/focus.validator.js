import mongoose from 'mongoose'
import { AppError } from '../utils/errors.js'

const ALLOWED_MODES = new Set(['pomodoro_25', 'pomodoro_50', 'custom', 'stopwatch'])
const ALLOWED_START_FIELDS = new Set(['label', 'mode', 'targetMinutes', 'taskId'])
const ALLOWED_COMPLETE_FIELDS = new Set(['elapsedSeconds', 'label'])

const ensurePlainObject = (val) => {
  if (!val || typeof val !== 'object' || Array.isArray(val)) {
    throw AppError.badRequest('Request body must be a JSON object.')
  }
}

export const validateSessionIdParam = (sessionId) => {
  if (!sessionId || typeof sessionId !== 'string' || !mongoose.Types.ObjectId.isValid(sessionId)) {
    throw AppError.badRequest('Invalid sessionId parameter.')
  }
  return sessionId
}

export const validateStartFocusBody = (body = {}) => {
  ensurePlainObject(body)

  const unknownKeys = Object.keys(body).filter((k) => !ALLOWED_START_FIELDS.has(k))
  if (unknownKeys.length > 0) {
    throw AppError.badRequest(`Unexpected request field(s): ${unknownKeys.join(', ')}`)
  }

  const mode = typeof body.mode === 'string' ? body.mode.trim().toLowerCase() : 'pomodoro_25'
  if (!ALLOWED_MODES.has(mode)) {
    throw AppError.badRequest(`Invalid focus mode: ${body.mode}`)
  }

  let targetMinutes = mode === 'pomodoro_50' ? 50 : 25
  if (body.targetMinutes !== undefined) {
    if (
      typeof body.targetMinutes !== 'number' ||
      !Number.isFinite(body.targetMinutes) ||
      body.targetMinutes < 3 ||
      body.targetMinutes > 180
    ) {
      throw AppError.badRequest('targetMinutes must be a finite number between 3 and 180.')
    }
    targetMinutes = Math.round(body.targetMinutes)
  }

  const label = typeof body.label === 'string' && body.label.trim() ? body.label.trim() : 'Deep Work'
  if (label.length > 100) {
    throw AppError.badRequest('Session label cannot exceed 100 characters.')
  }

  let taskId = null
  if (body.taskId !== undefined && body.taskId !== null && body.taskId !== '') {
    if (!mongoose.Types.ObjectId.isValid(body.taskId)) {
      throw AppError.badRequest('Invalid taskId format.')
    }
    taskId = body.taskId
  }

  return { label, mode, targetMinutes, taskId }
}

export const validateCompleteFocusBody = (body = {}) => {
  if (body === undefined || body === null) return {}
  ensurePlainObject(body)

  const unknownKeys = Object.keys(body).filter((k) => !ALLOWED_COMPLETE_FIELDS.has(k))
  if (unknownKeys.length > 0) {
    throw AppError.badRequest(`Unexpected request field(s): ${unknownKeys.join(', ')}`)
  }

  const sanitized = {}
  if (body.elapsedSeconds !== undefined) {
    if (
      typeof body.elapsedSeconds !== 'number' ||
      !Number.isFinite(body.elapsedSeconds) ||
      body.elapsedSeconds < 0 ||
      body.elapsedSeconds > 10800
    ) {
      throw AppError.badRequest('elapsedSeconds must be a finite number between 0 and 10800.')
    }
    sanitized.elapsedSeconds = Math.floor(body.elapsedSeconds)
  }

  if (body.label !== undefined) {
    if (typeof body.label !== 'string' || !body.label.trim()) {
      throw AppError.badRequest('Session label cannot be empty.')
    }
    if (body.label.trim().length > 100) {
      throw AppError.badRequest('Session label cannot exceed 100 characters.')
    }
    sanitized.label = body.label.trim()
  }

  return sanitized
}

export default {
  validateSessionIdParam,
  validateStartFocusBody,
  validateCompleteFocusBody
}

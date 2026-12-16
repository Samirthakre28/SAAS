import { maskMongoUri } from '../config/db.js'
import { config } from '../config/env.js'
import { AppError } from '../utils/errors.js'

const FILESYSTEM_PATH_REGEX =
  /([A-Za-z]:\\[^\s)'"`]+|\/(?:opt|home|usr|var|app|srv|etc|Users|tmp)\/[^\s)'"`]+)/g

const sanitizeProductionText = (value) => {
  if (typeof value !== 'string') return ''
  return maskMongoUri(value)
    .replace(FILESYSTEM_PATH_REGEX, '[internal-path]')
    .trim()
}

const sanitizeProductionDetails = (details) => {
  if (!details) return null
  if (typeof details === 'string') return sanitizeProductionText(details)
  if (Array.isArray(details)) {
    return details.map((item) => {
      if (!item || typeof item !== 'object') return item
      return {
        ...(item.field !== undefined && { field: String(item.field) }),
        ...(item.message !== undefined && { message: sanitizeProductionText(String(item.message)) })
      }
    })
  }
  if (typeof details === 'object') {
    const cleaned = {}
    if (details.code !== undefined) cleaned.code = details.code
    return Object.keys(cleaned).length > 0 ? cleaned : null
  }
  return null
}

const getSafeRequestPath = (req) => {
  const raw = req?.originalUrl || req?.url || ''
  return String(raw).split('?')[0].slice(0, 160)
}

export const notFoundHandler = (req, res, next) => {
  const safePath = getSafeRequestPath(req)
  const error = new AppError(`Resource not found - ${safePath}`, 404)
  next(error)
}

export const errorHandler = (err, req, res, _next) => {
  const rawStatus = err?.statusCode || (res.statusCode >= 400 ? res.statusCode : 500)
  let statusCode = rawStatus >= 400 && rawStatus <= 599 ? rawStatus : 500
  let message = err?.message || 'Internal Server Error'
  let details = err?.details || null

  // 0. Express body-parser oversized payload or malformed JSON
  if (err?.type === 'entity.too.large' || err?.status === 413) {
    statusCode = 413
    message = 'Request payload exceeds the maximum allowed size.'
    details = null
  } else if (err instanceof SyntaxError && err.status === 400 && 'body' in err) {
    statusCode = 400
    message = 'Malformed JSON request payload.'
    details = null
  }

  // 1. MongoDB Duplicate Key Error (Code 11000)
  if (err?.code === 11000) {
    statusCode = 409
    const keyPattern = err.keyPattern || {}
    if (keyPattern.email) {
      message = 'An account with this email address already exists.'
    } else if (keyPattern.username) {
      message = 'This username is already taken. Please choose another.'
    } else {
      const field = Object.keys(keyPattern)[0] || 'field'
      message = `Duplicate value entered for ${field}.`
    }
  }

  // 2. Mongoose Schema Validation Error
  if (err?.name === 'ValidationError') {
    statusCode = 400
    message = 'Validation Error'
    if (err.errors) {
      details = Object.keys(err.errors).map((key) => ({
        field: key,
        message: err.errors[key].message
      }))
    }
  }

  // 3. Mongoose Cast Error (Invalid ObjectId or type cast)
  if (err?.name === 'CastError') {
    statusCode = 400
    message = `Invalid format for resource identifier: ${err.path}`
  }

  // 4. JWT Verification Errors
  if (err?.name === 'JsonWebTokenError') {
    statusCode = 401
    message = 'Invalid authentication token. Please log in again.'
  }

  if (err?.name === 'TokenExpiredError') {
    statusCode = 401
    message = 'Your session has expired. Please log in again.'
  }

  if (err?.name === 'NotBeforeError') {
    statusCode = 401
    message = 'Authentication token is not yet active.'
  }

  const normalizedEnv = String(config.env || process.env.NODE_ENV || '')
    .trim()
    .toLowerCase()
  const isDev = process.env.RENDER !== 'true' && normalizedEnv === 'development'

  // Preserve detailed stack logging on the server side while masking sensitive DB credentials
  if (statusCode >= 500 || !err?.isOperational) {
    const safeReqPath = getSafeRequestPath(req)
    const serverTrace = maskMongoUri(err?.stack || err?.message || 'Unknown error')
    console.error(`[API Error ${statusCode}] ${req?.method || 'REQ'} ${safeReqPath}\n${serverTrace}`)
  }

  // In non-development environments, strip stack traces, paths, and internal 500 details from HTTP responses
  if (!isDev) {
    if (statusCode >= 500 && (!err?.isOperational || statusCode === 500)) {
      message = 'An internal server error occurred. Please try again later.'
      details = null
    } else {
      message = sanitizeProductionText(message) || 'Request failed.'
      details = sanitizeProductionDetails(details)
    }
  }

  const response = {
    success: false,
    message,
    ...(details && { details }),
    ...(isDev && {
      errorName: err?.name || 'Error',
      stack: maskMongoUri(err?.stack || '')
    })
  }

  res.status(statusCode).json(response)
}

export default errorHandler

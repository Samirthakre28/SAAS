import { config } from '../config/env.js'
import { AppError } from '../utils/errors.js'

export const notFoundHandler = (req, res, next) => {
  const error = new AppError(`Resource not found - ${req.originalUrl}`, 404)
  next(error)
}

export const errorHandler = (err, req, res, _next) => {
  let statusCode = err.statusCode || (res.statusCode >= 400 ? res.statusCode : 500)
  let message = err.message || 'Internal Server Error'
  let details = err.details || null

  // 1. MongoDB Duplicate Key Error (Code 11000)
  if (err.code === 11000) {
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
  if (err.name === 'ValidationError') {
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
  if (err.name === 'CastError') {
    statusCode = 400
    message = `Invalid format for resource identifier: ${err.path}`
  }

  // 4. JWT Verification Errors
  if (err.name === 'JsonWebTokenError') {
    statusCode = 401
    message = 'Invalid authentication token. Please log in again.'
  }

  if (err.name === 'TokenExpiredError') {
    statusCode = 401
    message = 'Your session has expired. Please log in again.'
  }

  if (err.name === 'NotBeforeError') {
    statusCode = 401
    message = 'Authentication token is not yet active.'
  }

  const isDev = config.env === 'development'

  // Construct safe response payload
  const response = {
    success: false,
    message,
    ...(details && { details }),
    ...(isDev && {
      errorName: err.name,
      stack: err.stack
    })
  }

  res.status(statusCode).json(response)
}

export default errorHandler

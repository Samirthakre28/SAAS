/**
 * Operational application error with specific HTTP status codes and user-safe messages.
 */
export class AppError extends Error {
  /**
   * @param {string} message
   * @param {number} statusCode
   * @param {any} [details]
   */
  constructor(message, statusCode = 500, details = null) {
    super(message)
    this.name = this.constructor.name
    this.statusCode = statusCode
    this.isOperational = true
    this.details = details
    Error.captureStackTrace(this, this.constructor)
  }

  static badRequest(msg = 'Invalid input data', details = null) {
    return new AppError(msg, 400, details)
  }

  static unauthorized(msg = 'Authentication required', details = null) {
    return new AppError(msg, 401, details)
  }

  static forbidden(msg = 'Access denied. Insufficient permissions', details = null) {
    return new AppError(msg, 403, details)
  }

  static notFound(msg = 'Resource not found', details = null) {
    return new AppError(msg, 404, details)
  }

  static conflict(msg = 'Resource conflict', details = null) {
    return new AppError(msg, 409, details)
  }

  static tooManyRequests(msg = 'Too many requests. Please try again later', details = null) {
    return new AppError(msg, 429, details)
  }

  static internal(msg = 'Internal server error', details = null) {
    return new AppError(msg, 500, details)
  }
}

export default AppError


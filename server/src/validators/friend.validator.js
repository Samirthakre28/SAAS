import mongoose from 'mongoose'
import { AppError } from '../utils/errors.js'

export const validateFriendshipIdParam = (req, res, next) => {
  const { friendshipId } = req.params
  if (!friendshipId || !mongoose.Types.ObjectId.isValid(friendshipId)) {
    return next(new AppError('Invalid friendship ID parameter', 400, 'INVALID_FRIENDSHIP_ID'))
  }
  return next()
}

export const validateFriendRequestBody = (req, res, next) => {
  if (!req.body || typeof req.body !== 'object' || Array.isArray(req.body)) {
    return next(new AppError('Request body must be a JSON object', 400, 'VALIDATION_ERROR'))
  }
  const body = req.body
  const allowedKeys = ['addresseeId', 'username']
  const unexpectedKeys = Object.keys(body).filter((k) => !allowedKeys.includes(k))
  if (unexpectedKeys.length > 0) {
    return next(
      new AppError(
        `Unexpected request fields: ${unexpectedKeys.join(', ')}`,
        400,
        'UNEXPECTED_FIELDS'
      )
    )
  }

  if (!body.addresseeId && !body.username) {
    return next(
      new AppError('Either addresseeId or username is required', 400, 'VALIDATION_ERROR')
    )
  }

  if (body.addresseeId !== undefined && !mongoose.Types.ObjectId.isValid(body.addresseeId)) {
    return next(new AppError('Invalid addresseeId', 400, 'INVALID_USER_ID'))
  }

  if (body.username !== undefined && (typeof body.username !== 'string' || !body.username.trim())) {
    return next(new AppError('Username must be a non-empty string', 400, 'VALIDATION_ERROR'))
  }

  return next()
}

export default {
  validateFriendshipIdParam,
  validateFriendRequestBody
}

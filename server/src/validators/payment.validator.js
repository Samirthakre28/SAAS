import { AppError } from '../utils/errors.js'
import { PAID_PLAN_CODES } from '../services/subscription.service.js'

export const validateCreateOrderBody = (req, res, next) => {
  const body = req.body || {}
  const allowedKeys = ['planCode']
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

  if (!body.planCode || !PAID_PLAN_CODES.includes(body.planCode)) {
    return next(
      new AppError(
        'planCode must be one of: 1_month, 3_month, 6_month',
        400,
        'INVALID_PLAN_CODE'
      )
    )
  }

  return next()
}

export const validateVerifyPaymentBody = (req, res, next) => {
  const body = req.body || {}
  const allowedKeys = ['razorpayOrderId', 'razorpayPaymentId', 'razorpaySignature']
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

  if (
    typeof body.razorpayOrderId !== 'string' ||
    !body.razorpayOrderId.trim() ||
    typeof body.razorpayPaymentId !== 'string' ||
    !body.razorpayPaymentId.trim() ||
    typeof body.razorpaySignature !== 'string' ||
    !body.razorpaySignature.trim()
  ) {
    return next(
      new AppError(
        'razorpayOrderId, razorpayPaymentId, and razorpaySignature are required',
        400,
        'VALIDATION_ERROR'
      )
    )
  }

  return next()
}

export default {
  validateCreateOrderBody,
  validateVerifyPaymentBody
}

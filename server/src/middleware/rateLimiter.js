import rateLimit from 'express-rate-limit'

/**
 * NOTE ON HORIZONTAL SCALING (Render Multi-Instance):
 * These limiters use express-rate-limit's default MemoryStore, which is effective for
 * single-instance deployments with `app.set('trust proxy', 1)`. When scaling to
 * multiple Render instances behind the load balancer, plug a shared Redis store
 * (e.g., `rate-limit-redis` connected via REDIS_URL) into each limiter's `store` option.
 */

const makeLimiter = ({ max, message }) =>
  rateLimit({
    windowMs: 15 * 60 * 1000,
    max,
    standardHeaders: true,
    legacyHeaders: false,
    message: {
      success: false,
      message
    }
  })

/**
 * General rate limiter applied across all `/api` endpoints.
 * Allows up to 300 requests per 15 minutes per IP.
 */
export const apiRateLimiter = makeLimiter({
  max: 300,
  message: 'Too many requests from this IP, please try again after 15 minutes.'
})

/**
 * Dedicated strict rate limiter for login and registration endpoints.
 */
export const authRateLimiter = makeLimiter({
  max: 10,
  message: 'Too many authentication attempts. Please try again after 15 minutes.'
})

/**
 * Dedicated strict rate limiters per password-reset / verification flow so
 * independent user actions (forgot -> reset -> verify) do not starve each other.
 */
export const forgotPasswordRateLimiter = makeLimiter({
  max: 8,
  message: 'Too many password reset requests. Please try again after 15 minutes.'
})

export const resetPasswordRateLimiter = makeLimiter({
  max: 8,
  message: 'Too many password reset attempts. Please try again after 15 minutes.'
})

export const verifyEmailRateLimiter = makeLimiter({
  max: 10,
  message: 'Too many email verification attempts. Please try again after 15 minutes.'
})

export const passwordResetRateLimiter = forgotPasswordRateLimiter

/**
 * Strict rate limiter for sensitive authenticated account security actions
 * (change password, deactivate account, permanent account deletion).
 */
export const sensitiveAccountRateLimiter = makeLimiter({
  max: 10,
  message: 'Too many sensitive account requests. Please try again after 15 minutes.'
})

/**
 * Dedicated rate limiter for checkout order creation & payment verification.
 */
export const paymentRateLimiter = makeLimiter({
  max: 15,
  message: 'Too many payment requests. Please wait a few minutes and try again.'
})

/**
 * Rate limiter for social user discovery and friend request actions.
 */
export const socialSearchRateLimiter = makeLimiter({
  max: 40,
  message: 'Too many friend search or request actions. Please slow down briefly.'
})

export default {
  apiRateLimiter,
  authRateLimiter,
  forgotPasswordRateLimiter,
  resetPasswordRateLimiter,
  verifyEmailRateLimiter,
  passwordResetRateLimiter,
  sensitiveAccountRateLimiter,
  paymentRateLimiter,
  socialSearchRateLimiter
}

import rateLimit from 'express-rate-limit'
import { config } from '../config/env.js'

/**
 * Validates REDIS_URL safely without ever logging credentials.
 * Multi-instance horizontal scaling requires attaching a shared Redis store
 * (e.g. `rate-limit-redis` connected via REDIS_URL) instead of MemoryStore.
 */
const validateRedisUrl = (rawUrl) => {
  if (!rawUrl || typeof rawUrl !== 'string') return { configured: false, valid: false }
  const trimmed = rawUrl.trim()
  if (!trimmed) return { configured: false, valid: false }
  try {
    const parsed = new URL(trimmed)
    const valid = parsed.protocol === 'redis:' || parsed.protocol === 'rediss:'
    if (!valid) {
      throw new Error('REDIS_URL must use redis:// or rediss:// protocol.')
    }
    return { configured: true, valid: true }
  } catch {
    throw new Error('INVALID_REDIS_URL: REDIS_URL is configured but cannot be parsed safely.')
  }
}

const redisStatus = validateRedisUrl(config.redisUrl)
if (redisStatus.configured) {
  console.warn(
    '⚠️  RATE_LIMIT_NOTICE: REDIS_URL is configured, but shared Redis store adapter is not yet wired. ' +
      'Single-instance MemoryStore remains active until rate-limit-redis is enabled.'
  )
}

export const rateLimiterStatus = {
  mode: 'memory_single_instance',
  redisConfigured: redisStatus.configured,
  horizontallyScalable: false
}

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
 * Dedicated strict rate limiter for email verification requests.
 */
export const verifyEmailRateLimiter = makeLimiter({
  max: 10,
  message: 'Too many email verification attempts. Please try again after 15 minutes.'
})

/**
 * Strict rate limiter for sensitive authenticated account security actions
 * (deactivate account, permanent account deletion).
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
  verifyEmailRateLimiter,
  sensitiveAccountRateLimiter,
  paymentRateLimiter,
  socialSearchRateLimiter
}

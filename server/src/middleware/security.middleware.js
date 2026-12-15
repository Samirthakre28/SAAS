import jwt from 'jsonwebtoken'
import { config } from '../config/env.js'
import { AppError } from '../utils/errors.js'
import { AUTH_COOKIE_NAME, verifyCsrfToken } from '../utils/token.js'

const FORBIDDEN_KEYS = new Set(['__proto__', 'constructor', 'prototype'])
const SAFE_METHODS = new Set(['GET', 'HEAD', 'OPTIONS'])

/**
 * Recursively inspects parsed request objects for MongoDB operator keys (`$...`),
 * dot-notation path keys (`a.b`), null-byte keys, and prototype-pollution keys.
 */
const assertSafeObjectKeys = (value, depth = 0) => {
  if (depth > 15 || value === null || value === undefined) return
  if (typeof value !== 'object' || Buffer.isBuffer(value)) return

  if (Array.isArray(value)) {
    for (const item of value) {
      assertSafeObjectKeys(item, depth + 1)
    }
    return
  }

  for (const key of Object.keys(value)) {
    if (
      FORBIDDEN_KEYS.has(key) ||
      key.startsWith('$') ||
      key.includes('\0') ||
      key.includes('.')
    ) {
      throw AppError.badRequest(
        'Request contains disallowed property key format.',
        'DISALLOWED_INPUT_KEY'
      )
    }
    assertSafeObjectKeys(value[key], depth + 1)
  }
}

/**
 * Middleware blocking NoSQL operator injection (`$ne`, `$gt`, `$where`, etc.)
 * and prototype pollution keys across request body, query parameters, and route params.
 */
export const sanitizeInputs = (req, res, next) => {
  try {
    assertSafeObjectKeys(req.body)
    assertSafeObjectKeys(req.query)
    assertSafeObjectKeys(req.params)
    return next()
  } catch (error) {
    return next(error)
  }
}

const extractOriginFromReferer = (refererHeader) => {
  if (!refererHeader || typeof refererHeader !== 'string') return null
  try {
    return new URL(refererHeader).origin
  } catch {
    return null
  }
}

const extractSessionSeedFromRequest = (req) => {
  const token = req.cookies?.[AUTH_COOKIE_NAME]
  if (!token || !config.jwtSecret) return 'guest'
  try {
    const decoded = jwt.verify(token, config.jwtSecret, {
      algorithms: ['HS256'],
      issuer: 'student-os-api',
      audience: 'student-os-client'
    })
    return decoded?.userId ? String(decoded.userId) : 'guest'
  } catch {
    return 'guest'
  }
}

/**
 * Origin + HMAC-signed X-CSRF-Token middleware for cookie-authenticated mutations.
 * Protects against cross-site form submissions, opaque-origin iframes (`Origin: null`),
 * and unauthorized cross-origin requests even when COOKIE_SAME_SITE='none'.
 */
export const createCsrfProtection = (allowedOrigins = []) => {
  const allowedSet = new Set(allowedOrigins)

  return (req, res, next) => {
    if (SAFE_METHODS.has(req.method)) {
      return next()
    }

    // Server-to-server Razorpay webhooks are verified using rawBody HMAC signatures
    if (req.originalUrl === '/api/payments/webhook' || req.path === '/api/payments/webhook') {
      return next()
    }

    const originHeader = req.headers.origin
    const refererHeader = req.headers.referer
    const fetchSite = req.headers['sec-fetch-site']
    const csrfHeader = req.headers['x-csrf-token']
    const sessionSeed = extractSessionSeedFromRequest(req)

    // Always validate provided X-CSRF-Token header if present
    if (csrfHeader !== undefined) {
      const tokenStr = Array.isArray(csrfHeader) ? csrfHeader[0] : csrfHeader
      if (!verifyCsrfToken(tokenStr, sessionSeed)) {
        return next(AppError.forbidden('Invalid or expired CSRF security token.', 'INVALID_CSRF_TOKEN'))
      }
    }

    // Enforce Origin / Referer matching whenever browser origin headers exist
    if (originHeader !== undefined) {
      if (!allowedSet.has(originHeader)) {
        return next(AppError.forbidden('Request origin is not authorized.', 'CSRF_ORIGIN_FORBIDDEN'))
      }
    } else if (refererHeader !== undefined) {
      const refOrigin = extractOriginFromReferer(refererHeader)
      if (!refOrigin || !allowedSet.has(refOrigin)) {
        return next(AppError.forbidden('Request referer origin is not authorized.', 'CSRF_ORIGIN_FORBIDDEN'))
      }
    }

    // When a browser carries session cookies (or cross-site fetch metadata), require verified X-CSRF-Token
    const hasAuthCookie = Boolean(req.cookies?.[AUTH_COOKIE_NAME])
    const isBrowserContext =
      originHeader !== undefined ||
      refererHeader !== undefined ||
      fetchSite !== undefined

    if (hasAuthCookie && isBrowserContext) {
      const tokenStr = Array.isArray(csrfHeader) ? csrfHeader[0] : csrfHeader
      if (!tokenStr || !verifyCsrfToken(tokenStr, sessionSeed)) {
        return next(
          AppError.forbidden('Missing or invalid CSRF token for authenticated request.', 'CSRF_TOKEN_REQUIRED')
        )
      }
    }

    return next()
  }
}

export default {
  sanitizeInputs,
  createCsrfProtection
}

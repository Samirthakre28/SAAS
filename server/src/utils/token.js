import crypto from 'node:crypto'
import jwt from 'jsonwebtoken'
import { config, validateAuthConfig } from '../config/env.js'

export const AUTH_COOKIE_NAME = 'student_os_token'
export const DEFAULT_TOKEN_EXPIRES_IN = process.env.JWT_EXPIRES_IN || '7d'
const ALLOWED_SAME_SITE = new Set(['lax', 'strict', 'none'])

// Default to 7 days in milliseconds
export const COOKIE_MAX_AGE_MS = 7 * 24 * 60 * 60 * 1000

/**
 * Returns standardized cookie options ensuring high security across environments.
 * Path is explicitly set to '/' to ensure consistent handling during set and clear operations.
 *
 * @returns {import('express').CookieOptions}
 */
export const getAuthCookieOptions = () => {
  const isProd = config.env === 'production'
  const rawSameSite = process.env.COOKIE_SAME_SITE
    ? process.env.COOKIE_SAME_SITE.trim().toLowerCase()
    : isProd
    ? 'none'
    : 'lax'
  const sameSite = ALLOWED_SAME_SITE.has(rawSameSite) ? rawSameSite : isProd ? 'none' : 'lax'

  return {
    httpOnly: true,
    secure: isProd || sameSite === 'none',
    sameSite,
    maxAge: COOKIE_MAX_AGE_MS,
    expires: new Date(Date.now() + COOKIE_MAX_AGE_MS),
    path: '/'
  }
}

/**
 * Generates a signed JWT containing minimal, safe identity claims: user ID, role, and tokenVersion.
 * Pins HS256 to prevent algorithm confusion. Never includes sensitive data like passwordHash.
 *
 * @param {{ _id: any, role: string, tokenVersion?: number }} user
 * @param {string|number} [expiresIn]
 * @returns {string}
 */
export const generateToken = (user, expiresIn = DEFAULT_TOKEN_EXPIRES_IN) => {
  validateAuthConfig()

  if (!user || (!user._id && !user.id)) {
    throw new Error('TOKEN_GENERATION_ERROR: Valid user object with _id or id is required')
  }

  const userId = user._id ? user._id.toString() : user.id.toString()
  const role = user.role || 'student'
  const tv = Number.isInteger(user.tokenVersion) ? user.tokenVersion : 0

  const payload = {
    userId,
    role,
    tv
  }

  return jwt.sign(payload, config.jwtSecret, {
    algorithm: 'HS256',
    expiresIn,
    issuer: 'student-os-api',
    audience: 'student-os-client'
  })
}

/**
 * Verifies and decodes a signed JWT with strict HS256 algorithm pinning.
 * Throws specific JWT errors on expiration or malformed tokens.
 *
 * @param {string} token
 * @returns {{ userId: string, role: string, tv?: number, iat: number, exp: number }}
 */
export const verifyToken = (token) => {
  validateAuthConfig()

  if (!token || typeof token !== 'string') {
    throw new Error('TOKEN_VERIFICATION_ERROR: Token string is required')
  }

  return jwt.verify(token, config.jwtSecret, {
    algorithms: ['HS256'],
    issuer: 'student-os-api',
    audience: 'student-os-client'
  })
}

/**
 * Generates a short-lived HMAC-signed CSRF token bound to the current session identifier or guest context.
 * Uses a domain-separated key derived from JWT_SECRET so frontend and cross-origin APIs can verify
 * mutating requests without storing server state.
 */
export const generateCsrfToken = (sessionSeed = 'guest') => {
  validateAuthConfig()
  const issuedAt = Math.floor(Date.now() / 1000).toString(36)
  const nonce = crypto.randomBytes(12).toString('hex')
  const seedHash = crypto
    .createHash('sha256')
    .update(String(sessionSeed || 'guest'))
    .digest('hex')
    .slice(0, 16)
  const payload = `${issuedAt}.${nonce}.${seedHash}`
  const sig = crypto
    .createHmac('sha256', `${config.jwtSecret}:csrf`)
    .update(payload)
    .digest('hex')
  return `${payload}.${sig}`
}

export const verifyCsrfToken = (token, sessionSeed = 'guest', maxAgeSeconds = 7 * 24 * 3600) => {
  if (!config.jwtSecret || !token || typeof token !== 'string') return false
  const parts = token.trim().split('.')
  if (parts.length !== 4) return false

  const [issuedAtB36, nonce, seedHash, sigHex] = parts
  if (!issuedAtB36 || !nonce || !seedHash || !sigHex) return false

  const issuedAtSec = Number.parseInt(issuedAtB36, 36)
  if (!Number.isFinite(issuedAtSec)) return false
  const ageSec = Math.floor(Date.now() / 1000) - issuedAtSec
  if (ageSec < -60 || ageSec > maxAgeSeconds) return false

  const expectedSeedHash = crypto
    .createHash('sha256')
    .update(String(sessionSeed || 'guest'))
    .digest('hex')
    .slice(0, 16)

  // Allow matching current session seed OR guest bootstrap token during login/register transition
  const guestSeedHash = crypto
    .createHash('sha256')
    .update('guest')
    .digest('hex')
    .slice(0, 16)

  if (seedHash !== expectedSeedHash && seedHash !== guestSeedHash) return false

  const payload = `${issuedAtB36}.${nonce}.${seedHash}`
  const expectedSig = crypto
    .createHmac('sha256', `${config.jwtSecret}:csrf`)
    .update(payload)
    .digest('hex')

  const expectedBuf = Buffer.from(expectedSig, 'utf8')
  const providedBuf = Buffer.from(sigHex.toLowerCase(), 'utf8')
  if (expectedBuf.length !== providedBuf.length) return false
  return crypto.timingSafeEqual(expectedBuf, providedBuf)
}

/**
 * Sets the HttpOnly session cookie on the Express response.
 *
 * @param {import('express').Response} res
 * @param {string} token
 */
export const setAuthCookie = (res, token) => {
  if (!res || typeof res.cookie !== 'function') {
    throw new Error('COOKIE_ERROR: Valid Express response object required')
  }
  res.cookie(AUTH_COOKIE_NAME, token, getAuthCookieOptions())
}

/**
 * Clears the HttpOnly session cookie using exact matching path and security attributes.
 *
 * @param {import('express').Response} res
 */
export const clearAuthCookie = (res) => {
  if (!res || typeof res.clearCookie !== 'function') {
    throw new Error('COOKIE_ERROR: Valid Express response object required')
  }
  const options = getAuthCookieOptions()
  // Explicitly clear with maxAge: 0, epoch expires, and path: '/'
  res.clearCookie(AUTH_COOKIE_NAME, {
    ...options,
    maxAge: 0,
    expires: new Date(0)
  })
}

export default {
  AUTH_COOKIE_NAME,
  DEFAULT_TOKEN_EXPIRES_IN,
  COOKIE_MAX_AGE_MS,
  getAuthCookieOptions,
  generateToken,
  verifyToken,
  generateCsrfToken,
  verifyCsrfToken,
  setAuthCookie,
  clearAuthCookie
}


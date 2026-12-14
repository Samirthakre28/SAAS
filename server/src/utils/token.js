import jwt from 'jsonwebtoken'
import { config, validateAuthConfig } from '../config/env.js'

export const AUTH_COOKIE_NAME = 'student_os_token'
export const DEFAULT_TOKEN_EXPIRES_IN = process.env.JWT_EXPIRES_IN || '7d'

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
  const sameSite = process.env.COOKIE_SAME_SITE
    ? process.env.COOKIE_SAME_SITE.trim().toLowerCase()
    : isProd
    ? 'none'
    : 'lax'

  return {
    httpOnly: true,
    secure: isProd || sameSite === 'none',
    sameSite,
    maxAge: COOKIE_MAX_AGE_MS,
    path: '/'
  }
}

/**
 * Generates a signed JWT containing minimal, safe identity claims: user ID and role.
 * Never includes sensitive data like passwordHash.
 *
 * @param {{ _id: any, role: string }} user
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

  const payload = {
    userId,
    role
  }

  return jwt.sign(payload, config.jwtSecret, {
    expiresIn,
    issuer: 'student-os-api',
    audience: 'student-os-client'
  })
}

/**
 * Verifies and decodes a signed JWT.
 * Throws specific JWT errors on expiration or malformed tokens.
 *
 * @param {string} token
 * @returns {{ userId: string, role: string, iat: number, exp: number }}
 */
export const verifyToken = (token) => {
  validateAuthConfig()

  if (!token || typeof token !== 'string') {
    throw new Error('TOKEN_VERIFICATION_ERROR: Token string is required')
  }

  return jwt.verify(token, config.jwtSecret, {
    issuer: 'student-os-api',
    audience: 'student-os-client'
  })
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
  // Explicitly clear with maxAge: 0 and path: '/'
  res.clearCookie(AUTH_COOKIE_NAME, {
    ...options,
    maxAge: 0
  })
}

export default {
  AUTH_COOKIE_NAME,
  DEFAULT_TOKEN_EXPIRES_IN,
  COOKIE_MAX_AGE_MS,
  getAuthCookieOptions,
  generateToken,
  verifyToken,
  setAuthCookie,
  clearAuthCookie
}


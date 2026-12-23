/**
 * Test-Only Authentication & Environment Safety Helper for EUPRESIA Suites.
 *
 * 1. assertSafeTestEnvironment() fails closed unless running in a non-production
 *    environment against an explicitly isolated local MongoDB *_test or *_qa DB.
 * 2. createTestUserSession() creates real MongoDB User records backed by synthetic
 *    test Google identities and issues real HS256 JWT HttpOnly cookies + HMAC CSRF
 *    tokens so integration tests exercise real Express auth, CSRF, ownership, and
 *    RBAC middleware without depending on removed password endpoints.
 *
 * NEVER import this file from production routes, controllers, or services.
 */

import { config } from '../config/env.js'
import { User } from '../models/index.js'
import { sanitizeUser } from '../services/auth.service.js'
import {
  AUTH_COOKIE_NAME,
  generateCsrfToken,
  generateToken
} from '../utils/token.js'

const ALLOWED_LOCAL_HOSTS = new Set(['localhost', '127.0.0.1'])
const SAFE_TEST_DB_SUFFIX = /_(test|qa)$/i
const BLOCKED_DB_NAMES = new Set(['student_os', 'eupresia', 'habitflow', 'prod', 'production', 'admin', 'local', 'config'])
const PROD_DB_PATTERN = /(^|_)prod(uction)?($|_)/i

/**
 * Fails closed unless execution is strictly local, non-production, and targeting
 * an explicitly isolated database whose name ends in `_test` or `_qa`.
 * Never prints URI credentials or environment secret values in error messages.
 */
export const assertSafeTestEnvironment = ({
  env = process.env,
  mongoUri = config.mongoUri,
  configEnv = config.env
} = {}) => {
  const nodeEnv = String(env?.NODE_ENV || '').trim().toLowerCase()
  if (nodeEnv === 'production') {
    throw new Error('TEST_SAFETY_BLOCK: Refusing to run test suite when NODE_ENV=production.')
  }

  if (String(env?.RENDER || '').trim().toLowerCase() === 'true') {
    throw new Error('TEST_SAFETY_BLOCK: Refusing to run test suite when RENDER=true.')
  }

  if (String(configEnv || '').trim().toLowerCase() === 'production') {
    throw new Error('TEST_SAFETY_BLOCK: Refusing to run test suite when app config env is production.')
  }

  const rawUri = typeof mongoUri === 'string' ? mongoUri.trim() : ''
  if (!rawUri) {
    throw new Error('TEST_SAFETY_BLOCK: MONGO_URI is missing. Provide an explicit local *_test or *_qa URI.')
  }

  let parsed
  try {
    parsed = new URL(rawUri)
  } catch {
    throw new Error('TEST_SAFETY_BLOCK: Invalid MONGO_URI format. Unable to parse URI safely.')
  }

  if (parsed.protocol !== 'mongodb:') {
    throw new Error(
      `TEST_SAFETY_BLOCK: Unsupported MongoDB protocol "${parsed.protocol}". Only local mongodb:// URIs are allowed.`
    )
  }

  const hostname = String(parsed.hostname || '').trim().toLowerCase()
  if (!ALLOWED_LOCAL_HOSTS.has(hostname)) {
    throw new Error(
      `TEST_SAFETY_BLOCK: Refusing non-local MongoDB host "${hostname || 'unknown'}". Only localhost or 127.0.0.1 is allowed.`
    )
  }

  const rawPath = String(parsed.pathname || '').replace(/^\/+/, '').trim()
  if (!rawPath || rawPath.includes('/')) {
    throw new Error('TEST_SAFETY_BLOCK: MongoDB database name is missing or ambiguous in MONGO_URI.')
  }

  const dbName = decodeURIComponent(rawPath)
  const lowerDb = dbName.toLowerCase()
  if (BLOCKED_DB_NAMES.has(lowerDb) || PROD_DB_PATTERN.test(lowerDb)) {
    throw new Error(
      `TEST_SAFETY_BLOCK: Refusing to run against protected/production database "${dbName}".`
    )
  }

  if (!SAFE_TEST_DB_SUFFIX.test(dbName)) {
    throw new Error(
      `TEST_SAFETY_BLOCK: Database "${dbName}" must explicitly end with "_test" or "_qa".`
    )
  }

  return { hostname, dbName }
}

export const createTestUserSession = async ({
  username,
  email,
  displayName,
  role = 'student',
  timezone = 'Asia/Kolkata',
  profileCompleted = true,
  onboardingCompleted = true,
  isEmailVerified = true,
  isActive = true,
  provider = 'google',
  providerSubject = undefined
} = {}) => {
  // Always verify environment safety before writing any test user document
  assertSafeTestEnvironment()

  const normalizedUsername = String(username).trim().toLowerCase()
  const normalizedEmail = String(email).trim().toLowerCase()
  const subject =
    provider === 'google'
      ? providerSubject || `test-sub-${normalizedUsername}-${Date.now().toString(36)}`
      : null

  const userDoc = await User.create({
    username: normalizedUsername,
    email: normalizedEmail,
    displayName: displayName || normalizedUsername,
    name: displayName || normalizedUsername,
    role,
    timezone,
    provider,
    providerSubject: subject,
    providerEmail: provider === 'google' ? normalizedEmail : null,
    passwordHash: null,
    isActive,
    isEmailVerified,
    profileCompleted,
    onboardingCompleted
  })

  const token = generateToken({
    id: userDoc._id,
    role: userDoc.role,
    tokenVersion: userDoc.tokenVersion ?? 0
  })
  const cookie = `${AUTH_COOKIE_NAME}=${token}`
  const csrfToken = generateCsrfToken(userDoc._id.toString())

  return {
    userDoc,
    user: sanitizeUser(userDoc),
    id: userDoc._id.toString(),
    token,
    cookie,
    csrfToken
  }
}

export default { assertSafeTestEnvironment, createTestUserSession }

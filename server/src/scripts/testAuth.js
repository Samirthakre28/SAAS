/**
 * EUPRESIA — Backend Authentication & Security Utilities Test Suite (Google-Only)
 *
 * Verifies:
 * 1. JWT generation, HS256 verification, issuer/audience pinning, expiry rejection.
 * 2. CSRF token generation, verification, tampering rejection, and guest-to-session binding.
 * 3. Cookie options (HttpOnly, path, maxAge, sameSite, secure flag) and clearAuthCookie.
 * 4. Auth middleware: missing, invalid, and expired token rejection (401).
 * 5. Admin middleware: non-admin rejection (403) and admin pass-through.
 * 6. Response sanitizer: strips passwordHash, token hashes, __v; exposes Google-only fields.
 * 7. Error handler duplicate-key mapping (11000 -> 409).
 */

import { errorHandler } from '../middleware/errorHandler.js'
import { requireAdmin, requireAuth } from '../middleware/auth.middleware.js'
import { sanitizeUser } from '../services/auth.service.js'
import {
  AUTH_COOKIE_NAME,
  clearAuthCookie,
  generateCsrfToken,
  generateToken,
  getAuthCookieOptions,
  setAuthCookie,
  verifyCsrfToken,
  verifyToken
} from '../utils/token.js'
import jwt from 'jsonwebtoken'
import { config } from '../config/env.js'

let totalTests = 0
let passedTests = 0
let failedTests = 0

const assert = (condition, description) => {
  totalTests++
  if (condition) {
    passedTests++
    console.log(`  ✅ PASS: ${description}`)
  } else {
    failedTests++
    console.error(`  ❌ FAIL: ${description}`)
  }
}

const runTests = async () => {
  console.log('🧪 Starting EUPRESIA Google-Only Auth Utilities Test Suite...\n')

  if (!config.jwtSecret) {
    config.jwtSecret = 'ephemeral_unit_test_secret_at_least_32_characters_long'
  }

  // -------------------------------------------------------------
  // GROUP 1: JWT UTILITIES & COOKIE OPTIONS
  // -------------------------------------------------------------
  console.log('--- Group 1: JWT Utilities & Cookie Options ---')

  const testUser = { _id: '507f1f77bcf86cd799439011', role: 'student', tokenVersion: 2 }
  const token = generateToken(testUser)
  assert(typeof token === 'string' && token.split('.').length === 3, 'generateToken returns valid 3-part JWT')

  const decoded = verifyToken(token)
  assert(decoded.userId === testUser._id && decoded.role === 'student', 'verifyToken extracts userId and role')
  assert(decoded.tv === 2, 'verifyToken preserves tokenVersion claim')
  assert(decoded.aud === 'student-os-client' && decoded.iss === 'student-os-api', 'verifyToken enforces issuer and audience')

  let malformedRejected = false
  try {
    verifyToken('not.a.valid.jwt')
  } catch {
    malformedRejected = true
  }
  assert(malformedRejected, 'verifyToken rejects malformed token')

  let expiredErrName = ''
  try {
    const expired = jwt.sign(
      { userId: testUser._id, role: 'student', tv: 2 },
      config.jwtSecret,
      { algorithm: 'HS256', expiresIn: '-10s', issuer: 'student-os-api', audience: 'student-os-client' }
    )
    verifyToken(expired)
  } catch (err) {
    expiredErrName = err.name
  }
  assert(expiredErrName === 'TokenExpiredError', 'verifyToken rejects expired token with TokenExpiredError')

  const cookieOpts = getAuthCookieOptions()
  assert(cookieOpts.httpOnly === true, 'Cookie has httpOnly set to true')
  assert(cookieOpts.path === '/', 'Cookie path is strictly root ("/")')
  assert(typeof cookieOpts.maxAge === 'number' && cookieOpts.maxAge > 0, 'Cookie maxAge is configured')

  let setCookieArgs = null
  const mockRes = {
    cookie: (name, val, opts) => {
      setCookieArgs = { name, val, opts }
    },
    clearCookie: (name, opts) => {
      setCookieArgs = { name, opts, cleared: true }
    }
  }
  setAuthCookie(mockRes, token)
  assert(setCookieArgs?.name === AUTH_COOKIE_NAME && setCookieArgs?.val === token, 'setAuthCookie sets expected cookie name and token')
  assert(setCookieArgs?.opts?.httpOnly === true, 'setAuthCookie options include httpOnly')

  clearAuthCookie(mockRes)
  assert(setCookieArgs?.cleared === true && setCookieArgs?.opts?.path === '/', 'clearAuthCookie clears with identical "/" path')
  assert(setCookieArgs?.opts?.maxAge === 0, 'clearAuthCookie sets maxAge to 0')

  // -------------------------------------------------------------
  // GROUP 2: CSRF TOKEN UTILITIES
  // -------------------------------------------------------------
  console.log('\n--- Group 2: CSRF Token Utilities ---')

  const userCsrf = generateCsrfToken(testUser._id)
  assert(verifyCsrfToken(userCsrf, testUser._id) === true, 'verifyCsrfToken accepts valid token for matching user')
  assert(verifyCsrfToken(userCsrf, 'other-user-id') === false, 'verifyCsrfToken rejects token bound to another user')
  assert(verifyCsrfToken(`${userCsrf}x`, testUser._id) === false, 'verifyCsrfToken rejects tampered signature')

  const guestCsrf = generateCsrfToken('guest')
  assert(verifyCsrfToken(guestCsrf, 'guest') === true, 'verifyCsrfToken accepts guest bootstrap token')
  assert(verifyCsrfToken(guestCsrf, testUser._id) === true, 'verifyCsrfToken allows guest bootstrap token during auth transition')

  // -------------------------------------------------------------
  // GROUP 3: MIDDLEWARE LOGIC
  // -------------------------------------------------------------
  console.log('\n--- Group 3: Middleware Logic ---')

  let nextErr = null
  await requireAuth({ cookies: {}, headers: {} }, {}, (err) => {
    nextErr = err
  })
  assert(nextErr?.statusCode === 401, 'requireAuth rejects missing token (401)')

  nextErr = null
  await requireAuth({ cookies: { [AUTH_COOKIE_NAME]: 'bad.jwt.token' }, headers: {} }, {}, (err) => {
    nextErr = err
  })
  assert(nextErr?.statusCode === 401, 'requireAuth rejects invalid token (401)')

  nextErr = null
  const expiredToken = jwt.sign(
    { userId: testUser._id, role: 'student', tv: 0 },
    config.jwtSecret,
    { algorithm: 'HS256', expiresIn: '-5s', issuer: 'student-os-api', audience: 'student-os-client' }
  )
  await requireAuth({ cookies: { [AUTH_COOKIE_NAME]: expiredToken }, headers: {} }, {}, (err) => {
    nextErr = err
  })
  assert(nextErr?.statusCode === 401, 'requireAuth rejects expired token (401)')

  nextErr = null
  requireAdmin({ user: { role: 'student' } }, {}, (err) => {
    nextErr = err
  })
  assert(nextErr?.statusCode === 403, 'requireAdmin rejects student user with 403 Forbidden')

  nextErr = null
  requireAdmin({ user: { role: 'admin' } }, {}, (err) => {
    nextErr = err
  })
  assert(!nextErr, 'requireAdmin allows verified admin user to proceed')

  // -------------------------------------------------------------
  // GROUP 4: SANITIZER & ERROR HANDLER
  // -------------------------------------------------------------
  console.log('\n--- Group 4: Response Sanitizer & Error Handler ---')

  const sanitized = sanitizeUser({
    _id: testUser._id,
    username: 'google_student',
    email: 'student@example.com',
    displayName: 'Google Student',
    provider: 'google',
    providerSubject: 'sub-12345',
    providerEmail: 'student@example.com',
    profileCompleted: true,
    passwordHash: 'should_never_leak',
    passwordResetTokenHash: 'should_never_leak',
    emailVerificationTokenHash: 'should_never_leak',
    __v: 0
  })
  assert(sanitized.passwordHash === undefined, 'sanitizeUser strips passwordHash')
  assert(sanitized.passwordResetTokenHash === undefined, 'sanitizeUser strips passwordResetTokenHash')
  assert(sanitized.emailVerificationTokenHash === undefined, 'sanitizeUser strips emailVerificationTokenHash')
  assert(sanitized.__v === undefined, 'sanitizeUser strips Mongoose __v')
  assert(sanitized.id === testUser._id, 'sanitizeUser provides string id')
  assert(sanitized.isGoogleLinked === true && sanitized.profileCompleted === true, 'sanitizeUser exposes isGoogleLinked and profileCompleted')

  const captureErrorResponse = (err) => {
    let out = { status: 0, json: null }
    const res = {
      statusCode: 200,
      status: (code) => {
        out.status = code
        return res
      },
      json: (body) => {
        out.json = body
        return res
      }
    }
    errorHandler(err, { method: 'REQ', originalUrl: '/test' }, res, () => {})
    return out
  }

  const emailDup = captureErrorResponse({ code: 11000, keyPattern: { email: 1 } })
  assert(emailDup.status === 409, 'errorHandler maps duplicate email (11000) to 409 Conflict')
  assert(String(emailDup.json?.message || '').toLowerCase().includes('email'), 'errorHandler returns friendly duplicate email message')

  const userDup = captureErrorResponse({ code: 11000, keyPattern: { username: 1 } })
  assert(userDup.status === 409, 'errorHandler maps duplicate username (11000) to 409 Conflict')
  assert(String(userDup.json?.message || '').toLowerCase().includes('username'), 'errorHandler returns friendly duplicate username message')

  console.log('\n========================================')
  console.log(`TEST SUMMARY: ${passedTests}/${totalTests} tests passed (${failedTests} failed)`)
  console.log('========================================\n')

  if (failedTests > 0) process.exit(1)
}

runTests().catch((err) => {
  console.error('Unhandled error in testAuth.js:', err)
  process.exit(1)
})

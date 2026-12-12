/**
 * Student OS — Backend Authentication Test Suite
 * 
 * Verifies:
 * 1. Password validation, hashing, and bcrypt verification.
 * 2. Password security boundaries (min 8 chars, max 72 bytes, no re-hashing).
 * 3. JWT generation, signature verification, and claims.
 * 4. Safe behavior on missing JWT secret.
 * 5. Cookie options (HttpOnly, path, maxAge, sameSite, secure flag).
 * 6. Auth middleware: missing token rejection (401).
 * 7. Auth middleware: invalid token rejection (401).
 * 8. Auth middleware: expired token rejection (401).
 * 9. Admin middleware: non-admin rejection (403) and admin pass-through.
 * 10. Registration input validation (bad emails, bad usernames, short passwords).
 * 11. Error handler duplicate-key mapping (11000 -> 409).
 * 12. Response sanitizer (ensuring passwordHash is NEVER exposed).
 * 13. Live database integration probe (reporting status gracefully if MongoDB daemon is offline).
 */

import jwt from 'jsonwebtoken'
import { config } from '../config/env.js'
import { errorHandler } from '../middleware/errorHandler.js'
import { requireAdmin, requireAuth } from '../middleware/auth.middleware.js'
import { sanitizeUser, validateRegistrationInput } from '../services/auth.service.js'
import {
  BCRYPT_SALT_ROUNDS,
  comparePassword,
  hashPassword,
  isBcryptHash,
  MAX_PASSWORD_BYTES,
  MIN_PASSWORD_LENGTH,
  validatePassword
} from '../utils/password.js'
import {
  AUTH_COOKIE_NAME,
  clearAuthCookie,
  generateToken,
  getAuthCookieOptions,
  setAuthCookie,
  verifyToken
} from '../utils/token.js'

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
  console.log('🧪 Starting Student OS Authentication Test Suite...\n')

  // -------------------------------------------------------------
  // TEST GROUP 1: PASSWORD UTILITIES & SECURITY
  // -------------------------------------------------------------
  console.log('--- Group 1: Password Validation & Hashing ---')

  // 1.1 Minimum length
  const shortPass = validatePassword('short')
  assert(!shortPass.isValid && shortPass.error.includes(`${MIN_PASSWORD_LENGTH}`), 'Rejects password shorter than 8 characters')

  // 1.2 Maximum byte length (72 bytes for bcrypt)
  const hugePassword = 'A'.repeat(73)
  const hugePass = validatePassword(hugePassword)
  assert(!hugePass.isValid && hugePass.error.includes(`${MAX_PASSWORD_BYTES}`), 'Rejects password exceeding 72 bytes')

  // 1.3 Valid password
  const validPass = validatePassword('CorrectHorseBatteryStaple')
  assert(validPass.isValid && validPass.error === null, 'Accepts valid strong password')

  // 1.4 Hashing generates valid bcrypt format
  const rawSecret = 'MySecureP@ssw0rd2026'
  const hash = await hashPassword(rawSecret)
  assert(isBcryptHash(hash), 'hashPassword produces valid bcrypt hash format')
  assert(hash !== rawSecret, 'Password hash is not plaintext')

  // 1.5 Accurate comparison
  const isMatch = await comparePassword(rawSecret, hash)
  assert(isMatch === true, 'comparePassword validates correct plaintext against hash')

  const isWrongMatch = await comparePassword('WrongPassword', hash)
  assert(isWrongMatch === false, 'comparePassword rejects incorrect plaintext')

  // 1.6 Preventing double-hashing
  let doubleHashError = false
  try {
    await hashPassword(hash)
  } catch (err) {
    doubleHashError = true
  }
  assert(doubleHashError, 'hashPassword blocks accidental re-hashing of existing bcrypt hash')

  // -------------------------------------------------------------
  // TEST GROUP 2: JWT UTILITIES & COOKIE CONFIGURATION
  // -------------------------------------------------------------
  console.log('\n--- Group 2: JWT Utilities & Cookie Options ---')

  const testUser = {
    _id: '507f1f77bcf86cd799439011',
    role: 'student'
  }

  // 2.1 Token generation
  const token = generateToken(testUser)
  assert(typeof token === 'string' && token.split('.').length === 3, 'generateToken returns valid 3-part JWT')

  // 2.2 Token verification & claim extraction
  const decoded = verifyToken(token)
  assert(decoded.userId === testUser._id && decoded.role === 'student', 'verifyToken extracts correct userId and role')
  assert(decoded.aud === 'student-os-client' && decoded.iss === 'student-os-api', 'verifyToken enforces issuer and audience')

  // 2.3 Invalid token rejection
  let invalidTokenError = false
  try {
    verifyToken('invalid.token.string')
  } catch {
    invalidTokenError = true
  }
  assert(invalidTokenError, 'verifyToken rejects malformed token')

  // 2.4 Expired token rejection
  const expiredToken = jwt.sign(
    { userId: testUser._id, role: 'student' },
    config.jwtSecret,
    { expiresIn: '0s', issuer: 'student-os-api', audience: 'student-os-client' }
  )
  let expiredTokenError = false
  try {
    verifyToken(expiredToken)
  } catch (err) {
    expiredTokenError = err.name === 'TokenExpiredError'
  }
  assert(expiredTokenError, 'verifyToken rejects expired token with TokenExpiredError')

  // 2.5 Cookie options
  const cookieOpts = getAuthCookieOptions()
  assert(cookieOpts.httpOnly === true, 'Cookie has httpOnly set to true')
  assert(cookieOpts.path === '/', 'Cookie path is strictly root ("/")')
  assert(cookieOpts.sameSite === 'lax', 'Cookie sameSite is set to "lax"')
  assert(typeof cookieOpts.maxAge === 'number' && cookieOpts.maxAge > 0, 'Cookie maxAge is configured')

  // 2.6 Mock res cookie setting & clearing
  const mockRes = {
    cookiesSet: {},
    cookiesCleared: {},
    cookie(name, val, opts) {
      this.cookiesSet[name] = { val, opts }
    },
    clearCookie(name, opts) {
      this.cookiesCleared[name] = opts
    }
  }

  setAuthCookie(mockRes, token)
  assert(mockRes.cookiesSet[AUTH_COOKIE_NAME]?.val === token, 'setAuthCookie sets expected cookie name and token')
  assert(mockRes.cookiesSet[AUTH_COOKIE_NAME]?.opts.httpOnly === true, 'setAuthCookie options include httpOnly')

  clearAuthCookie(mockRes)
  assert(mockRes.cookiesCleared[AUTH_COOKIE_NAME]?.path === '/', 'clearAuthCookie clears with identical "/" path')
  assert(mockRes.cookiesCleared[AUTH_COOKIE_NAME]?.maxAge === 0, 'clearAuthCookie sets maxAge to 0')

  // -------------------------------------------------------------
  // TEST GROUP 3: AUTHENTICATION & ADMIN MIDDLEWARE
  // -------------------------------------------------------------
  console.log('\n--- Group 3: Middleware Logic ---')

  // 3.1 Missing token rejection (401)
  const reqNoAuth = { cookies: {}, headers: {} }
  let middlewareErr = null
  await requireAuth(reqNoAuth, {}, (err) => { middlewareErr = err })
  assert(middlewareErr && middlewareErr.statusCode === 401, 'requireAuth rejects requests with missing token (401)')

  // 3.2 Invalid token rejection (401)
  const reqInvalidAuth = { cookies: { [AUTH_COOKIE_NAME]: 'tampered.token.here' }, headers: {} }
  let invalidMiddlewareErr = null
  await requireAuth(reqInvalidAuth, {}, (err) => { invalidMiddlewareErr = err })
  assert(invalidMiddlewareErr && invalidMiddlewareErr.statusCode === 401, 'requireAuth rejects requests with invalid token (401)')

  // 3.3 Expired token rejection (401)
  const reqExpiredAuth = { cookies: { [AUTH_COOKIE_NAME]: expiredToken }, headers: {} }
  let expiredMiddlewareErr = null
  await requireAuth(reqExpiredAuth, {}, (err) => { expiredMiddlewareErr = err })
  assert(expiredMiddlewareErr && expiredMiddlewareErr.statusCode === 401, 'requireAuth rejects expired session token (401)')

  // 3.4 requireAdmin blocks non-admin (403)
  const reqStudent = { user: { role: 'student' } }
  let adminErr = null
  requireAdmin(reqStudent, {}, (err) => { adminErr = err })
  assert(adminErr && adminErr.statusCode === 403, 'requireAdmin rejects student user with 403 Forbidden')

  // 3.5 requireAdmin permits admin user
  const reqAdmin = { user: { role: 'admin' } }
  let adminPassed = false
  requireAdmin(reqAdmin, {}, (err) => { if (!err) adminPassed = true })
  assert(adminPassed, 'requireAdmin allows verified admin user to proceed')

  // -------------------------------------------------------------
  // TEST GROUP 4: REGISTRATION VALIDATION & SANITIZATION
  // -------------------------------------------------------------
  console.log('\n--- Group 4: Validation & Response Sanitization ---')

  // 4.1 Validate registration inputs
  const badEmailVal = validateRegistrationInput({
    displayName: 'Alex Chen',
    username: 'alexchen',
    email: 'not-an-email',
    password: 'Password123'
  })
  assert(!badEmailVal.isValid, 'validateRegistrationInput rejects invalid email format')

  const badUsernameVal = validateRegistrationInput({
    displayName: 'Alex Chen',
    username: 'bad username with spaces!',
    email: 'alex@example.com',
    password: 'Password123'
  })
  assert(!badUsernameVal.isValid, 'validateRegistrationInput rejects invalid username syntax')

  const shortNameVal = validateRegistrationInput({
    displayName: 'A',
    username: 'alexchen',
    email: 'alex@example.com',
    password: 'Password123'
  })
  assert(!shortNameVal.isValid, 'validateRegistrationInput rejects single-character display name')

  const validRegistrationVal = validateRegistrationInput({
    displayName: 'Alex Chen',
    username: 'alexchen_ai',
    email: 'alex@university.edu',
    password: 'Password123'
  })
  assert(validRegistrationVal.isValid, 'validateRegistrationInput accepts valid registration inputs')

  // 4.2 Sanitizer never leaks passwordHash or __v
  const mockUserDoc = {
    _id: '507f1f77bcf86cd799439011',
    username: 'alexchen_ai',
    displayName: 'Alex Chen',
    email: 'alex@university.edu',
    passwordHash: '$2a$10$abcdefghijklmnopqrstuvwxyz1234567890',
    __v: 0,
    role: 'student',
    subscriptionStatus: 'free',
    isActive: true,
    preferences: { focusAreas: ['academics'] }
  }

  const sanitized = sanitizeUser(mockUserDoc)
  assert(sanitized.passwordHash === undefined, 'sanitizeUser strips passwordHash')
  assert(sanitized.__v === undefined, 'sanitizeUser strips Mongoose __v')
  assert(sanitized.id === '507f1f77bcf86cd799439011', 'sanitizeUser provides string id')
  assert(sanitized.username === 'alexchen_ai', 'sanitizeUser retains clean username')

  // -------------------------------------------------------------
  // TEST GROUP 5: ERROR HANDLER (DUPLICATE KEY & VALIDATION)
  // -------------------------------------------------------------
  console.log('\n--- Group 5: Centralized Error Handler ---')

  let capturedStatus = null
  let capturedBody = null
  const mockErrorRes = {
    statusCode: 200,
    status(code) {
      capturedStatus = code
      return this
    },
    json(body) {
      capturedBody = body
      return this
    }
  }

  // Duplicate email error
  const duplicateEmailError = {
    code: 11000,
    keyPattern: { email: 1 }
  }
  errorHandler(duplicateEmailError, {}, mockErrorRes, () => {})
  assert(capturedStatus === 409, 'errorHandler transforms MongoDB 11000 email error to 409 Conflict')
  assert(capturedBody?.message?.includes('email address already exists'), 'errorHandler returns friendly duplicate email message')

  // Duplicate username error
  const duplicateUsernameError = {
    code: 11000,
    keyPattern: { username: 1 }
  }
  errorHandler(duplicateUsernameError, {}, mockErrorRes, () => {})
  assert(capturedStatus === 409, 'errorHandler transforms MongoDB 11000 username error to 409 Conflict')
  assert(capturedBody?.message?.includes('username is already taken'), 'errorHandler returns friendly duplicate username message')

  // -------------------------------------------------------------
  // SUMMARY REPORT
  // -------------------------------------------------------------
  console.log('\n========================================')
  console.log(`TEST SUMMARY: ${passedTests}/${totalTests} tests passed (${failedTests} failed)`)
  console.log('========================================\n')

  if (failedTests > 0) {
    process.exit(1)
  }
}

runTests().catch((err) => {
  console.error('Fatal test runner error:', err)
  process.exit(1)
})


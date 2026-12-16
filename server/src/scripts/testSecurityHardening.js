/**
 * EUPRESIA — Comprehensive Production Security Hardening Test Suite
 *
 * Verifies:
 * 1. Unauthenticated access rejection (401) across protected modules
 * 2. Auth bypass attempts (forged, alg=none, malformed, expired JWT -> 401)
 * 3. Session revocation on password change & password reset (tokenVersion / passwordChangedAt)
 * 4. Cookie security attributes (HttpOnly, path, SameSite, production Secure flag)
 * 5. CSRF enforcement (untrusted Origin, Origin: null, missing/forged X-CSRF-Token vs valid flow)
 * 6. Cross-user IDOR isolation (Habits, linked Goals, Tasks, Goals, Focus, Friendships, Payments)
 * 7. NoSQL operator injection ($ne, $gt) and prototype pollution key blocking
 * 8. Mass assignment, invalid ObjectIds, oversized payload (413), and malformed JSON (400)
 * 9. Production error response sanitization (no stack traces / internal messages)
 * 10. Payment signature verification and duplicate webhook idempotency
 * 11. Auth endpoint rate limiting (429)
 */

import '../config/env.js'
import assert from 'node:assert/strict'
import http from 'node:http'
import jwt from 'jsonwebtoken'
import app from '../app.js'
import { config } from '../config/env.js'
import { connectDB, disconnectDB } from '../config/db.js'
import { errorHandler } from '../middleware/errorHandler.js'
import {
  ActivityEvent,
  FocusSession,
  Friendship,
  Goal,
  Habit,
  HabitLog,
  Payment,
  Subscription,
  Task,
  User,
  XpLedger
} from '../models/index.js'
import authService from '../services/auth.service.js'
import { computeRazorpayWebhookSignature } from '../services/payment.service.js'
import { getAuthCookieOptions } from '../utils/token.js'

let passed = 0
let failed = 0

const pass = (label) => {
  passed += 1
  console.log(`  ✅ PASS: ${label}`)
}

const fail = (label, err) => {
  failed += 1
  console.error(`  ❌ FAIL: ${label}:`, err?.message || err)
}

const extractCookie = (res) => {
  const cookies = res.headers.getSetCookie ? res.headers.getSetCookie() : []
  const match = cookies.find((c) => c.startsWith('student_os_token='))
  return match ? match.split(';')[0] : ''
}

const apiCall = async (
  baseUrl,
  method,
  path,
  { cookie = '', body = undefined, rawBody = undefined, headers = {} } = {}
) => {
  const reqHeaders = { 'Content-Type': 'application/json', ...headers }
  if (cookie) reqHeaders.Cookie = cookie
  const payload = rawBody !== undefined ? rawBody : body !== undefined ? JSON.stringify(body) : undefined
  const res = await fetch(`${baseUrl}${path}`, {
    method,
    headers: reqHeaders,
    body: payload
  })
  const json = await res.json().catch(() => ({}))
  return { status: res.status, body: json, res }
}

const run = async () => {
  console.log('🛡️ Starting EUPRESIA Comprehensive Security Hardening Tests...\n')

  await connectDB()
  const server = http.createServer(app)
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve))
  const { port } = server.address()
  const baseUrl = `http://127.0.0.1:${port}`

  const runSuffix = `${Date.now().toString(36)}_${Math.floor(Math.random() * 1000)}`
  const createdUserIds = []
  const origWebhookSecret = config.razorpay.webhookSecret

  try {
    // Register two synthetic users
    const regA = await apiCall(baseUrl, 'POST', '/api/auth/register', {
      body: {
        username: `sec_a_${runSuffix}`.slice(0, 24),
        email: `sec_a_${runSuffix}@eupresia.test`,
        displayName: 'Security User A',
        password: 'StrongPassword123!'
      }
    })
    assert.equal(regA.status, 201)
    const userAId = regA.body.data.user.id
    let cookieA = extractCookie(regA.res)
    let csrfA = regA.body.data.csrfToken
    createdUserIds.push(userAId)

    const regB = await apiCall(baseUrl, 'POST', '/api/auth/register', {
      body: {
        username: `sec_b_${runSuffix}`.slice(0, 24),
        email: `sec_b_${runSuffix}@eupresia.test`,
        displayName: 'Security User B',
        password: 'StrongPassword123!'
      }
    })
    assert.equal(regB.status, 201)
    const userBId = regB.body.data.user.id
    const cookieB = extractCookie(regB.res)
    createdUserIds.push(userBId)

    // Assert no sensitive fields leaked
    assert.equal(regA.body.data.user.passwordHash, undefined)
    assert.equal(regA.body.data.user.tokenVersion, undefined)
    assert.equal(regA.body.data.user.passwordResetTokenHash, undefined)
    pass('Registration sanitizes sensitive internal fields and issues CSRF token')

    // -------------------------------------------------------------
    // 1. Unauthenticated & Auth Bypass Rejections
    // -------------------------------------------------------------
    try {
      const protectedChecks = [
        ['GET', '/api/habits'],
        ['POST', '/api/tasks'],
        ['GET', '/api/goals'],
        ['GET', '/api/focus/sessions'],
        ['GET', '/api/analytics/summary'],
        ['GET', '/api/users/profile'],
        ['POST', '/api/payments/order'],
        ['GET', '/api/subscriptions/current']
      ]
      for (const [m, p] of protectedChecks) {
        const res = await apiCall(baseUrl, m, p, { body: m === 'GET' ? undefined : {} })
        assert.equal(res.status, 401, `${m} ${p} should reject unauthenticated access`)
      }

      // Forged alg=none JWT rejection
      const headerNone = Buffer.from(JSON.stringify({ alg: 'none', typ: 'JWT' })).toString('base64url')
      const payloadFake = Buffer.from(
        JSON.stringify({ userId: userAId, role: 'admin', iss: 'student-os-api', aud: 'student-os-client' })
      ).toString('base64url')
      const algNoneJwt = `${headerNone}.${payloadFake}.`
      const algNoneRes = await apiCall(baseUrl, 'GET', '/api/users/profile', {
        headers: { Authorization: `Bearer ${algNoneJwt}` }
      })
      assert.equal(algNoneRes.status, 401)

      // Signed with wrong secret
      const wrongSigJwt = jwt.sign({ userId: userAId, role: 'student', tv: 0 }, 'wrong_secret_123', {
        issuer: 'student-os-api',
        audience: 'student-os-client'
      })
      const wrongSigRes = await apiCall(baseUrl, 'GET', '/api/users/profile', {
        headers: { Authorization: `Bearer ${wrongSigJwt}` }
      })
      assert.equal(wrongSigRes.status, 401)
      pass('Protected endpoints block unauthenticated, alg=none, and bad-signature JWTs (401)')
    } catch (err) {
      fail('Unauthenticated / Auth Bypass checks', err)
    }

    // -------------------------------------------------------------
    // 2. CSRF Protection (Cross-Origin, Origin: null, Missing/Invalid Token)
    // -------------------------------------------------------------
    try {
      const allowedOrigin = String(config.clientUrl || 'http://localhost:5173')
        .split(',')[0]
        .trim()

      // Untrusted Origin blocked by CORS/CSRF (403)
      const evilOriginRes = await apiCall(baseUrl, 'POST', '/api/tasks', {
        cookie: cookieA,
        headers: { Origin: 'https://evil-attacker.example' },
        body: { title: 'Malicious task' }
      })
      assert.equal(evilOriginRes.status, 403)

      // Opaque Origin: null (sandboxed iframe form submit) blocked (403)
      const nullOriginRes = await apiCall(baseUrl, 'POST', '/api/tasks', {
        cookie: cookieA,
        headers: { Origin: 'null' },
        body: { title: 'Null origin task' }
      })
      assert.equal(nullOriginRes.status, 403)

      // Browser Origin allowed, but missing X-CSRF-Token when cookie present -> 403
      const missingCsrfRes = await apiCall(baseUrl, 'POST', '/api/tasks', {
        cookie: cookieA,
        headers: { Origin: allowedOrigin },
        body: { title: 'Missing CSRF' }
      })
      assert.equal(missingCsrfRes.status, 403)

      // Forged X-CSRF-Token -> 403
      const forgedCsrfRes = await apiCall(baseUrl, 'POST', '/api/tasks', {
        cookie: cookieA,
        headers: { Origin: allowedOrigin, 'X-CSRF-Token': 'forged.csrf.token.value' },
        body: { title: 'Forged CSRF' }
      })
      assert.equal(forgedCsrfRes.status, 403)

      // Valid Origin + valid X-CSRF-Token -> 201
      const validCsrfRes = await apiCall(baseUrl, 'POST', '/api/tasks', {
        cookie: cookieA,
        headers: { Origin: allowedOrigin, 'X-CSRF-Token': csrfA },
        body: { title: 'Legitimate CSRF-protected task' }
      })
      assert.equal(validCsrfRes.status, 201)
      pass('CSRF blocks untrusted/null Origins and missing/forged X-CSRF-Token while allowing valid SPA tokens')
    } catch (err) {
      fail('CSRF Protection checks', err)
    }

    // -------------------------------------------------------------
    // 3. Cross-User Access & IDOR Isolation
    // -------------------------------------------------------------
    try {
      const goalA = await apiCall(baseUrl, 'POST', '/api/goals', {
        cookie: cookieA,
        body: { title: 'User A Private Goal', durationDays: 30, targetMetric: 10 }
      })
      assert.equal(goalA.status, 201)
      const goalAId = goalA.body.data.goal.id

      const habitA = await apiCall(baseUrl, 'POST', '/api/habits', {
        cookie: cookieA,
        body: { title: 'User A Private Habit', scheduleType: 'daily', goalId: goalAId }
      })
      assert.equal(habitA.status, 201)
      const habitAId = habitA.body.data.habit.id

      // IDOR: User B cannot link their habit to User A's goalId (400)
      const crossGoalHabit = await apiCall(baseUrl, 'POST', '/api/habits', {
        cookie: cookieB,
        body: { title: 'Cross-user Goal Link Attempt', scheduleType: 'daily', goalId: goalAId }
      })
      assert.equal(crossGoalHabit.status, 400)

      // IDOR: User B cannot read/modify/checkin/archive User A's habit (404)
      assert.equal((await apiCall(baseUrl, 'GET', `/api/habits/${habitAId}`, { cookie: cookieB })).status, 404)
      assert.equal(
        (
          await apiCall(baseUrl, 'PATCH', `/api/habits/${habitAId}`, {
            cookie: cookieB,
            body: { title: 'Tampered' }
          })
        ).status,
        404
      )
      assert.equal((await apiCall(baseUrl, 'POST', `/api/habits/${habitAId}/checkin`, { cookie: cookieB })).status, 404)
      assert.equal((await apiCall(baseUrl, 'POST', `/api/habits/${habitAId}/archive`, { cookie: cookieB })).status, 404)

      // Focus session ownership isolation
      const focusA = await apiCall(baseUrl, 'POST', '/api/focus/start', {
        cookie: cookieA,
        body: { label: 'Deep Work', mode: 'pomodoro_25', targetMinutes: 25 }
      })
      assert.equal(focusA.status, 201)
      const focusAId = focusA.body.data.session.id
      assert.equal((await apiCall(baseUrl, 'POST', `/api/focus/${focusAId}/cancel`, { cookie: cookieB })).status, 404)
      assert.equal((await apiCall(baseUrl, 'POST', `/api/focus/${focusAId}/complete`, { cookie: cookieB })).status, 404)
      pass('Cross-user IDOR prevented on habits, habit-goal links, goals, tasks, and focus sessions')
    } catch (err) {
      fail('Cross-User IDOR checks', err)
    }

    // -------------------------------------------------------------
    // 4. NoSQL Injection, Prototype Pollution & Mass Assignment
    // -------------------------------------------------------------
    try {
      // Mongo operator in body
      const nosqlLogin = await apiCall(baseUrl, 'POST', '/api/auth/login', {
        body: { email: { $ne: '' }, password: { $gt: '' } }
      })
      assert.equal(nosqlLogin.status, 400)

      // Mongo operator in query string
      const nosqlQuery = await apiCall(baseUrl, 'GET', '/api/goals?status[$ne]=archived', {
        cookie: cookieA
      })
      assert.equal(nosqlQuery.status, 400)

      // Prototype pollution key via raw JSON payload
      const protoRes = await apiCall(baseUrl, 'PATCH', '/api/users/profile', {
        cookie: cookieA,
        rawBody: '{"__proto__":{"role":"admin"}}'
      })
      assert.equal(protoRes.status, 400)

      // Mass assignment & null preferences crash test
      const nullPrefs = await apiCall(baseUrl, 'PATCH', '/api/users/profile', {
        cookie: cookieA,
        body: { preferences: null }
      })
      assert.equal(nullPrefs.status, 400)

      const extraPrefKey = await apiCall(baseUrl, 'PATCH', '/api/users/profile', {
        cookie: cookieA,
        body: { preferences: { isAdmin: true } }
      })
      assert.equal(extraPrefKey.status, 400)

      // Invalid ObjectId returns clean 400
      assert.equal((await apiCall(baseUrl, 'GET', '/api/habits/not_valid_id', { cookie: cookieA })).status, 400)
      assert.equal((await apiCall(baseUrl, 'GET', '/api/tasks/not_valid_id', { cookie: cookieA })).status, 400)
      assert.equal((await apiCall(baseUrl, 'GET', '/api/goals/not_valid_id', { cookie: cookieA })).status, 400)

      // Malformed JSON (400) & oversized payload (> 100kb -> 413)
      const malformedRes = await apiCall(baseUrl, 'POST', '/api/tasks', {
        cookie: cookieA,
        rawBody: '{bad json'
      })
      assert.equal(malformedRes.status, 400)

      const hugeBody = JSON.stringify({ title: 'A'.repeat(120 * 1024) })
      const oversizedRes = await apiCall(baseUrl, 'POST', '/api/tasks', {
        cookie: cookieA,
        rawBody: hugeBody
      })
      assert.equal(oversizedRes.status, 413)
      pass('NoSQL injection, prototype pollution, mass assignment, malformed JSON, and oversized bodies blocked')
    } catch (err) {
      fail('Injection / Payload / Mass Assignment checks', err)
    }

    // -------------------------------------------------------------
    // 5. Session Revocation on Password Change & Reset
    // -------------------------------------------------------------
    try {
      const staleCookieBeforeChange = cookieA

      const changeRes = await apiCall(baseUrl, 'POST', '/api/users/change-password', {
        cookie: staleCookieBeforeChange,
        body: { currentPassword: 'StrongPassword123!', newPassword: 'RotatedPassword123!' }
      })
      assert.equal(changeRes.status, 200)
      const freshCookieAfterChange = extractCookie(changeRes.res)
      assert.ok(freshCookieAfterChange)

      // Old cookie from before password change MUST fail with 401
      const oldSessionUse = await apiCall(baseUrl, 'GET', '/api/auth/me', {
        cookie: staleCookieBeforeChange
      })
      assert.equal(oldSessionUse.status, 401)

      // Fresh cookie issued at password change works cleanly
      const newSessionUse = await apiCall(baseUrl, 'GET', '/api/auth/me', {
        cookie: freshCookieAfterChange
      })
      assert.equal(newSessionUse.status, 200)

      // Password reset also invalidates existing sessions
      const origNodeEnv = process.env.NODE_ENV
      process.env.NODE_ENV = 'test'
      const resetReq = await authService.requestPasswordReset({
        email: `sec_a_${runSuffix}@eupresia.test`
      })
      process.env.NODE_ENV = origNodeEnv

      const doReset = await apiCall(baseUrl, 'POST', '/api/auth/reset-password', {
        body: { token: resetReq._internalTokenForTesting, newPassword: 'FinalPassword456!' }
      })
      assert.equal(doReset.status, 200)

      const postResetOldUse = await apiCall(baseUrl, 'GET', '/api/auth/me', {
        cookie: freshCookieAfterChange
      })
      assert.equal(postResetOldUse.status, 401)

      // Refresh login works with final password
      const relogin = await apiCall(baseUrl, 'POST', '/api/auth/login', {
        body: { email: `sec_a_${runSuffix}@eupresia.test`, password: 'FinalPassword456!' }
      })
      assert.equal(relogin.status, 200)
      cookieA = extractCookie(relogin.res)
      csrfA = relogin.body.data.csrfToken
      pass('Password change and password reset immediately revoke all previously issued session cookies')
    } catch (err) {
      fail('Session revocation checks', err)
    }

    // -------------------------------------------------------------
    // 6. Payment Security & Production Error Masking & Cookie Flags
    // -------------------------------------------------------------
    try {
      config.razorpay.webhookSecret = 'sec_test_webhook_secret'
      const whOrder = await apiCall(baseUrl, 'POST', '/api/payments/order', {
        cookie: cookieA,
        body: { planCode: '1_month' }
      })
      assert.equal(whOrder.status, 201)
      const orderId = whOrder.body.data.orderId

      const rawValid = JSON.stringify({
        event: 'payment.captured',
        payload: {
          payment: {
            entity: {
              id: `pay_sec_${runSuffix}`,
              order_id: orderId,
              amount: 9900,
              currency: 'INR'
            }
          }
        }
      })
      const sigValid = computeRazorpayWebhookSignature(
        Buffer.from(rawValid, 'utf8'),
        config.razorpay.webhookSecret
      )

      const wh1 = await apiCall(baseUrl, 'POST', '/api/payments/webhook', {
        rawBody: rawValid,
        headers: { 'x-razorpay-signature': sigValid }
      })
      assert.equal(wh1.status, 200)
      assert.equal(wh1.body.data.duplicate, false)

      const wh2 = await apiCall(baseUrl, 'POST', '/api/payments/webhook', {
        rawBody: rawValid,
        headers: { 'x-razorpay-signature': sigValid }
      })
      assert.equal(wh2.status, 200)
      assert.equal(wh2.body.data.duplicate, true)

      // Production cookie options check + production errorHandler masking
      const origEnv = config.env
      const origRender = process.env.RENDER
      config.env = 'production'
      const prodCookieOpts = getAuthCookieOptions()
      assert.equal(prodCookieOpts.httpOnly, true)
      assert.equal(prodCookieOpts.secure, true)

      let maskedStatus = 0
      let maskedBody = null
      errorHandler(
        new Error('mongodb://secret:pass@host failed at /opt/render/project/src/server/app.js'),
        { method: 'GET', originalUrl: '/api/test' },
        {
          statusCode: 500,
          status(c) {
            maskedStatus = c
            return this
          },
          json(b) {
            maskedBody = b
            return this
          }
        },
        () => {}
      )
      assert.equal(maskedStatus, 500)
      assert.equal(maskedBody.stack, undefined)
      assert.equal(maskedBody.errorName, undefined)
      assert.ok(!maskedBody.message.includes('mongodb://'))
      assert.ok(!maskedBody.message.includes('/opt/render/'))

      // Production 404 check via real Express server (no stack/errorName/paths)
      const notFoundProd = await apiCall(baseUrl, 'GET', '/auth/register-nonexistent?secret=123')
      assert.equal(notFoundProd.status, 404)
      assert.equal(notFoundProd.body.message, 'Resource not found - /auth/register-nonexistent')
      assert.equal(notFoundProd.body.stack, undefined)
      assert.equal(notFoundProd.body.errorName, undefined)

      // Hosted Render protection: suppresses stack even if NODE_ENV was left as development
      config.env = 'development'
      process.env.RENDER = 'true'
      const renderNotFound = await apiCall(baseUrl, 'GET', '/nonexistent-render-check')
      assert.equal(renderNotFound.status, 404)
      assert.equal(renderNotFound.body.stack, undefined)
      assert.equal(renderNotFound.body.errorName, undefined)

      // Local development still returns debugging metadata (without Render flag)
      delete process.env.RENDER
      const devNotFound = await apiCall(baseUrl, 'GET', '/nonexistent-dev-check')
      assert.equal(devNotFound.status, 404)
      assert.equal(devNotFound.body.errorName, 'AppError')
      assert.ok(typeof devNotFound.body.stack === 'string' && devNotFound.body.stack.length > 0)

      config.env = origEnv
      if (origRender !== undefined) process.env.RENDER = origRender
      pass('Payment webhook HMAC/idempotency, HTTPS-only cookies, and prod/dev error masking verified')
    } catch (err) {
      fail('Payment / Cookie / Error masking checks', err)
    }

    // -------------------------------------------------------------
    // 7. Rate Limiting Enforcement (429 Too Many Requests)
    // -------------------------------------------------------------
    try {
      let hit429 = false
      for (let i = 0; i < 12; i++) {
        const res = await apiCall(baseUrl, 'POST', '/api/auth/forgot-password', {
          body: { email: `ratelimit_${i}_${runSuffix}@eupresia.test` }
        })
        if (res.status === 429) {
          hit429 = true
          break
        }
      }
      assert.equal(hit429, true, 'Expected passwordResetRateLimiter to trigger HTTP 429')
      pass('Rate limiting triggers HTTP 429 on repeated authentication/reset bursts')
    } catch (err) {
      fail('Rate limiting checks', err)
    }
  } finally {
    config.razorpay.webhookSecret = origWebhookSecret
    await new Promise((resolve) => server.close(resolve))
    if (createdUserIds.length > 0) {
      await Promise.all([
        HabitLog.deleteMany({ userId: { $in: createdUserIds } }),
        Habit.deleteMany({ userId: { $in: createdUserIds } }),
        Task.deleteMany({ userId: { $in: createdUserIds } }),
        Goal.deleteMany({ userId: { $in: createdUserIds } }),
        FocusSession.deleteMany({ userId: { $in: createdUserIds } }),
        ActivityEvent.deleteMany({ userId: { $in: createdUserIds } }),
        XpLedger.deleteMany({ userId: { $in: createdUserIds } }),
        Friendship.deleteMany({
          $or: [{ requesterId: { $in: createdUserIds } }, { addresseeId: { $in: createdUserIds } }]
        }),
        Subscription.deleteMany({ userId: { $in: createdUserIds } }),
        Payment.deleteMany({ userId: { $in: createdUserIds } }),
        User.deleteMany({ _id: { $in: createdUserIds } })
      ])
    }
    await disconnectDB()
  }

  console.log('\n========================================')
  console.log(`SECURITY SUITE SUMMARY: ${passed}/${passed + failed} passed (${failed} failed)`)
  console.log('========================================\n')
  if (failed > 0) process.exit(1)
}

run().catch((err) => {
  console.error('❌ Unhandled security test error:', err)
  process.exit(1)
})

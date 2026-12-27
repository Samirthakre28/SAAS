/**
 * EUPRESIA — Multi-Account Data Isolation & Separate Login/Sign-Up Test Suite
 *
 * Verifies acceptance scenarios A–K against isolated local MongoDB *_qa DB:
 * - Separate mode='signup' vs mode='login' enforcement
 * - Account A signup -> profile complete -> create habit & task -> logout
 * - Account B signup on same browser flow -> sees zero Account A data -> create own records
 * - Direct cross-account IDOR attempt (Account A -> Account B habit/task) returns 404
 * - Account A re-login -> sees only original Account A records intact
 * - Cache-Control: no-store header enforced on /api responses
 *
 * NOTE: OAuth2Client.verifyIdToken is mocked in-process strictly for test subjects.
 */

import '../config/env.js'
import assert from 'node:assert/strict'
import http from 'node:http'
import app from '../app.js'
import { connectDB, disconnectDB } from '../config/db.js'
import { config } from '../config/env.js'
import { ActivityEvent, Habit, HabitLog, Task, User, XpLedger } from '../models/index.js'
import { getGoogleOAuthClient } from '../utils/googleAuth.js'
import { assertSafeTestEnvironment } from './testAuthHelper.js'

let passed = 0
let failed = 0
let ipSeq = 1

const pass = (label) => {
  passed += 1
  console.log(`  PASS: ${label}`)
}

const fail = (label, err) => {
  failed += 1
  console.error(`  FAIL: ${label}:`, err?.message || err)
}

const extractCookie = (res) => {
  const cookies = res.headers.getSetCookie ? res.headers.getSetCookie() : []
  const match = cookies.find((c) => c.startsWith('student_os_token='))
  return match ? match.split(';')[0] : ''
}

const apiCall = async (baseUrl, method, path, { cookie = '', body = undefined, headers = {} } = {}) => {
  const clientIp = `198.51.100.${(ipSeq++ % 200) + 1}`
  const reqHeaders = { 'Content-Type': 'application/json', 'X-Forwarded-For': clientIp, ...headers }
  if (cookie) reqHeaders.Cookie = cookie
  const res = await fetch(`${baseUrl}${path}`, {
    method,
    headers: reqHeaders,
    body: body !== undefined ? JSON.stringify(body) : undefined
  })
  const json = await res.json().catch(() => ({}))
  const csrfToken = res.headers.get('x-csrf-token') || json?.data?.csrfToken || ''
  return { status: res.status, body: json, res, csrfToken }
}

const run = async () => {
  console.log('Starting EUPRESIA Multi-Account Isolation & Login/Sign-Up Tests...\n')

  if (!config.jwtSecret) {
    config.jwtSecret = 'ephemeral_isolation_test_secret_at_least_32_chars'
  }
  const origClientId = config.google.clientId
  const testClientId = 'test-isolation-client.apps.googleusercontent.com'
  config.google.clientId = testClientId

  assertSafeTestEnvironment()
  await connectDB()

  const server = http.createServer(app)
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve))
  const { port } = server.address()
  const baseUrl = `http://127.0.0.1:${port}`
  const origin = String(config.clientUrl || 'http://localhost:5173').split(',')[0].trim().replace(/\/+$/, '')

  const oauthClient = getGoogleOAuthClient()
  const origVerify = oauthClient.verifyIdToken.bind(oauthClient)
  const suffix = Date.now().toString(36)
  const nowSec = Math.floor(Date.now() / 1000)

  const tokenA = `tok-acc-a-${suffix}`
  const tokenB = `tok-acc-b-${suffix}`
  const emailA = `iso_a_${suffix}@eupresia.test`
  const emailB = `iso_b_${suffix}@eupresia.test`
  const subA = `sub-iso-a-${suffix}`
  const subB = `sub-iso-b-${suffix}`
  const createdUserIds = []

  const payloads = new Map([
    [
      tokenA,
      { iss: 'https://accounts.google.com', aud: testClientId, exp: nowSec + 3600, sub: subA, email: emailA, email_verified: true, name: 'Account Alpha' }
    ],
    [
      tokenB,
      { iss: 'https://accounts.google.com', aud: testClientId, exp: nowSec + 3600, sub: subB, email: emailB, email_verified: true, name: 'Account Beta' }
    ]
  ])

  oauthClient.verifyIdToken = async ({ idToken }) => {
    if (!payloads.has(idToken)) throw new Error('Invalid token')
    return { getPayload: () => payloads.get(idToken) }
  }

  try {
    // Scenario 1: Login mode MUST NOT create new account (404 ACCOUNT_NOT_FOUND)
    try {
      const loginUnknown = await apiCall(baseUrl, 'POST', '/api/auth/google', {
        body: { idToken: tokenA, mode: 'login' }
      })
      assert.equal(loginUnknown.status, 404)
      assert.equal(loginUnknown.body?.details, 'ACCOUNT_NOT_FOUND')
      assert.equal(extractCookie(loginUnknown.res), '')
      pass('Login mode rejects unregistered Google user with 404 ACCOUNT_NOT_FOUND')
    } catch (err) {
      fail('Login mode unknown user check', err)
    }

    // Scenario A + K: Sign up Account A + complete profile
    let cookieA = ''
    let csrfA = ''
    let idA = ''
    let habitAId = ''
    let taskAId = ''
    try {
      const signUpA = await apiCall(baseUrl, 'POST', '/api/auth/google', {
        body: { idToken: tokenA, mode: 'signup' }
      })
      assert.equal(signUpA.status, 201)
      assert.match(signUpA.res.headers.get('cache-control') || '', /no-store/)
      cookieA = extractCookie(signUpA.res)
      csrfA = signUpA.csrfToken
      idA = signUpA.body.data.user.id
      createdUserIds.push(idA)
      assert.equal(signUpA.body.data.needsProfileCompletion, true)

      const compA = await apiCall(baseUrl, 'POST', '/api/auth/complete-profile', {
        cookie: cookieA,
        body: { displayName: 'Alpha Student', username: `alpha_${suffix}`.slice(0, 24) },
        headers: { Origin: origin, 'X-CSRF-Token': csrfA }
      })
      assert.equal(compA.status, 200)
      assert.equal(compA.body.data.user.profileCompleted, true)

      // Duplicate signup for Account A MUST return 409 ACCOUNT_ALREADY_EXISTS
      const dupSignUpA = await apiCall(baseUrl, 'POST', '/api/auth/google', {
        body: { idToken: tokenA, mode: 'signup' }
      })
      assert.equal(dupSignUpA.status, 409)
      assert.equal(dupSignUpA.body?.details, 'ACCOUNT_ALREADY_EXISTS')
      pass('Sign Up creates Account A, completes profile, and blocks duplicate signup (409)')
    } catch (err) {
      fail('Account A signup and duplicate block', err)
    }

    // Scenario B + C: Create habit & task under Account A, then log out
    try {
      const habA = await apiCall(baseUrl, 'POST', '/api/habits', {
        cookie: cookieA,
        body: { title: 'Alpha Private Habit', scheduleType: 'daily' },
        headers: { Origin: origin, 'X-CSRF-Token': csrfA }
      })
      assert.equal(habA.status, 201)
      habitAId = habA.body.data.habit.id

      const tskA = await apiCall(baseUrl, 'POST', '/api/tasks', {
        cookie: cookieA,
        body: { title: 'Alpha Private Task', priority: 'high' },
        headers: { Origin: origin, 'X-CSRF-Token': csrfA }
      })
      assert.equal(tskA.status, 201)
      taskAId = tskA.body.data.task.id

      const outA = await apiCall(baseUrl, 'POST', '/api/auth/logout', {
        cookie: cookieA,
        headers: { Origin: origin, 'X-CSRF-Token': csrfA }
      })
      assert.equal(outA.status, 200)
      pass('Account A created habit + task and logged out cleanly')
    } catch (err) {
      fail('Account A records & logout', err)
    }

    // Scenario D + E + F: Sign up Account B, verify zero Account A data, create Account B records
    let cookieB = ''
    let csrfB = ''
    let idB = ''
    let habitBId = ''
    let taskBId = ''
    try {
      const signUpB = await apiCall(baseUrl, 'POST', '/api/auth/google', {
        body: { idToken: tokenB, mode: 'signup' }
      })
      assert.equal(signUpB.status, 201)
      cookieB = extractCookie(signUpB.res)
      csrfB = signUpB.csrfToken
      idB = signUpB.body.data.user.id
      createdUserIds.push(idB)
      assert.notEqual(idA, idB)

      const compB = await apiCall(baseUrl, 'POST', '/api/auth/complete-profile', {
        cookie: cookieB,
        body: { displayName: 'Beta Student', username: `beta_${suffix}`.slice(0, 24) },
        headers: { Origin: origin, 'X-CSRF-Token': csrfB }
      })
      assert.equal(compB.status, 200)

      const bHabits = await apiCall(baseUrl, 'GET', '/api/habits', { cookie: cookieB })
      assert.equal(bHabits.status, 200)
      assert.equal(bHabits.body.data.habits.length, 0)

      const bTasks = await apiCall(baseUrl, 'GET', '/api/tasks', { cookie: cookieB })
      assert.equal(bTasks.status, 200)
      assert.equal(bTasks.body.data.tasks.length, 0)

      const habB = await apiCall(baseUrl, 'POST', '/api/habits', {
        cookie: cookieB,
        body: { title: 'Beta Private Habit', scheduleType: 'daily' },
        headers: { Origin: origin, 'X-CSRF-Token': csrfB }
      })
      assert.equal(habB.status, 201)
      habitBId = habB.body.data.habit.id

      const tskB = await apiCall(baseUrl, 'POST', '/api/tasks', {
        cookie: cookieB,
        body: { title: 'Beta Private Task', priority: 'medium' },
        headers: { Origin: origin, 'X-CSRF-Token': csrfB }
      })
      assert.equal(tskB.status, 201)
      taskBId = tskB.body.data.task.id
      pass('Account B sees zero Account A data and creates independent records')
    } catch (err) {
      fail('Account B isolation & record creation', err)
    }

    // Scenario G + H + I + J: Switch back to Account A via mode='login', verify isolation & IDOR protection
    try {
      const loginA = await apiCall(baseUrl, 'POST', '/api/auth/google', {
        body: { idToken: tokenA, mode: 'login' }
      })
      assert.equal(loginA.status, 200)
      assert.equal(loginA.body.data.isNewUser, false)
      assert.equal(loginA.body.data.user.id, idA)
      cookieA = extractCookie(loginA.res)
      csrfA = loginA.csrfToken

      const aHabits = await apiCall(baseUrl, 'GET', '/api/habits', { cookie: cookieA })
      assert.equal(aHabits.body.data.habits.length, 1)
      assert.equal(aHabits.body.data.habits[0].title, 'Alpha Private Habit')

      const aTasks = await apiCall(baseUrl, 'GET', '/api/tasks', { cookie: cookieA })
      assert.equal(aTasks.body.data.tasks.length, 1)
      assert.equal(aTasks.body.data.tasks[0].title, 'Alpha Private Task')

      // Direct cross-account IDOR checks (Account A trying to read/modify Account B's records)
      const idorHabitGet = await apiCall(baseUrl, 'GET', `/api/habits/${habitBId}`, { cookie: cookieA })
      assert.equal(idorHabitGet.status, 404)
      const idorTaskGet = await apiCall(baseUrl, 'GET', `/api/tasks/${taskBId}`, { cookie: cookieA })
      assert.equal(idorTaskGet.status, 404)
      const idorTaskPatch = await apiCall(baseUrl, 'PATCH', `/api/tasks/${taskBId}`, {
        cookie: cookieA,
        body: { title: 'Hacked Title' },
        headers: { Origin: origin, 'X-CSRF-Token': csrfA }
      })
      assert.equal(idorTaskPatch.status, 404)
      pass('Account A re-login preserves own data, excludes Account B, and blocks cross-account IDOR (404)')
    } catch (err) {
      fail('Account A re-login & IDOR protection', err)
    }

    // Confirm no-store header on authenticated /api/auth/me
    try {
      const meA = await apiCall(baseUrl, 'GET', '/api/auth/me', { cookie: cookieA })
      assert.equal(meA.status, 200)
      assert.equal(meA.body.data.user.id, idA)
      assert.match(meA.res.headers.get('cache-control') || '', /no-store/)
      pass('Authenticated /api/auth/me returns no-store header and exact active user')
    } catch (err) {
      fail('Cache-Control no-store verification', err)
    }
  } finally {
    oauthClient.verifyIdToken = origVerify
    config.google.clientId = origClientId
    if (createdUserIds.length > 0) {
      await Promise.all([
        ActivityEvent.deleteMany({ userId: { $in: createdUserIds } }),
        XpLedger.deleteMany({ userId: { $in: createdUserIds } }),
        HabitLog.deleteMany({ userId: { $in: createdUserIds } }),
        Habit.deleteMany({ userId: { $in: createdUserIds } }),
        Task.deleteMany({ userId: { $in: createdUserIds } }),
        User.deleteMany({ _id: { $in: createdUserIds } })
      ]).catch(() => {})
    }
    await new Promise((resolve) => server.close(resolve))
    await disconnectDB()
  }

  console.log(`\nMULTI-ACCOUNT ISOLATION SUMMARY: ${passed}/${passed + failed} passed (${failed} failed)`)
  process.exit(failed > 0 ? 1 : 0)
}

run().catch((err) => {
  console.error('Fatal isolation test error:', err)
  process.exit(1)
})

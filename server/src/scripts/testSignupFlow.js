/**
 * EUPRESIA — Complete Google Sign-Up -> Profile Completion -> Dashboard Flow Tests
 *
 * Verifies all 7 required scenarios against an isolated local *_qa MongoDB database:
 * 1. Brand-new Google account -> Signup (mode='signup') -> Profile completion -> Authenticated dashboard check.
 * 2. Refresh during profile completion (GET /api/auth/session) preserves session & incomplete status.
 * 3. Logout -> Login using same Google account (mode='login') -> Completed profile, no onboarding loop.
 * 4. Existing Google account attempting Signup (mode='signup') -> 409 ACCOUNT_ALREADY_EXISTS, no duplicate.
 * 5. New Google account attempting Login (mode='login') -> 404 ACCOUNT_NOT_FOUND, no account created.
 * 6. Two different Google accounts -> separate user records & isolated data.
 * 7. Existing legacy local account -> 409 ACCOUNT_EXISTS_LINK_REQUIRED, zero mutation to its record.
 *
 * NOTE: OAuth2Client.verifyIdToken is mocked in-process for deterministic test identities.
 */

import '../config/env.js'
import assert from 'node:assert/strict'
import http from 'node:http'
import app from '../app.js'
import { connectDB, disconnectDB } from '../config/db.js'
import { config } from '../config/env.js'
import { Habit, User } from '../models/index.js'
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
  console.log('Starting EUPRESIA Complete Google Sign-Up Flow Test Suite...\n')

  if (!config.jwtSecret) {
    config.jwtSecret = 'ephemeral_signup_flow_secret_at_least_32_chars_min'
  }
  const origClientId = config.google.clientId
  const testClientId = 'test-signup-flow-client.apps.googleusercontent.com'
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

  const tok1 = `tok-s1-${suffix}`
  const tok2 = `tok-s2-${suffix}`
  const tokUnreg = `tok-unreg-${suffix}`
  const tokLegacy = `tok-leg-${suffix}`

  const email1 = `sflow1_${suffix}@eupresia.test`
  const email2 = `sflow2_${suffix}@eupresia.test`
  const emailUnreg = `sflow_unreg_${suffix}@eupresia.test`
  const emailLegacy = `sflow_leg_${suffix}@eupresia.test`

  const createdUserIds = []
  const payloads = new Map([
    [tok1, { iss: 'https://accounts.google.com', aud: testClientId, exp: nowSec + 3600, sub: `sub-s1-${suffix}`, email: email1, email_verified: true, name: 'Flow One' }],
    [tok2, { iss: 'https://accounts.google.com', aud: testClientId, exp: nowSec + 3600, sub: `sub-s2-${suffix}`, email: email2, email_verified: true, name: 'Flow Two' }],
    [tokUnreg, { iss: 'https://accounts.google.com', aud: testClientId, exp: nowSec + 3600, sub: `sub-unreg-${suffix}`, email: emailUnreg, email_verified: true, name: 'Never Created' }],
    [tokLegacy, { iss: 'https://accounts.google.com', aud: testClientId, exp: nowSec + 3600, sub: `sub-leg-${suffix}`, email: emailLegacy, email_verified: true, name: 'Legacy Match' }]
  ])

  oauthClient.verifyIdToken = async ({ idToken }) => {
    if (!payloads.has(idToken)) throw new Error('Invalid token')
    return { getPayload: () => payloads.get(idToken) }
  }

  try {
    let cookie1 = ''
    let csrf1 = ''
    let userId1 = ''

    // Scenario 1 + 2: Brand-new Google signup -> refresh during onboarding -> profile completion -> authenticated dashboard
    try {
      const signUpRes = await apiCall(baseUrl, 'POST', '/api/auth/google', {
        body: { idToken: tok1, mode: 'signup' }
      })
      assert.equal(signUpRes.status, 201)
      assert.equal(signUpRes.body.data.isNewUser, true)
      assert.equal(signUpRes.body.data.needsProfileCompletion, true)
      assert.equal(signUpRes.body.data.user.profileCompleted, false)
      cookie1 = extractCookie(signUpRes.res)
      csrf1 = signUpRes.csrfToken
      userId1 = signUpRes.body.data.user.id
      createdUserIds.push(userId1)
      assert.ok(cookie1 && userId1)

      // Simulate browser refresh on /complete-profile
      const refreshSession = await apiCall(baseUrl, 'GET', '/api/auth/session', { cookie: cookie1 })
      assert.equal(refreshSession.status, 200)
      assert.equal(refreshSession.body.data.authenticated, true)
      assert.equal(refreshSession.body.data.user.id, userId1)
      assert.equal(refreshSession.body.data.user.profileCompleted, false)

      // Complete profile updates the SAME user
      const chosenHandle = `flowone_${suffix}`.slice(0, 24)
      const compRes = await apiCall(baseUrl, 'POST', '/api/auth/complete-profile', {
        cookie: cookie1,
        body: { displayName: 'Flow One Final', username: chosenHandle },
        headers: { Origin: origin, 'X-CSRF-Token': refreshSession.csrfToken || csrf1 }
      })
      assert.equal(compRes.status, 200)
      assert.equal(compRes.body.data.user.id, userId1)
      assert.equal(compRes.body.data.user.profileCompleted, true)
      assert.equal(compRes.body.data.user.username, chosenHandle)

      // Dashboard data endpoint accepts authenticated user immediately (no Login required)
      const habitsRes = await apiCall(baseUrl, 'GET', '/api/habits', { cookie: cookie1 })
      assert.equal(habitsRes.status, 200)
      pass('Scenario 1 & 2: New signup -> refresh on /complete-profile -> complete profile -> dashboard access')
    } catch (err) {
      fail('Scenario 1 & 2', err)
    }

    // Scenario 3: Logout -> Login with same Google account -> completed profile (no onboarding)
    try {
      const logoutRes = await apiCall(baseUrl, 'POST', '/api/auth/logout', {
        cookie: cookie1,
        headers: { Origin: origin, 'X-CSRF-Token': csrf1 }
      })
      assert.equal(logoutRes.status, 200)

      const loginAgain = await apiCall(baseUrl, 'POST', '/api/auth/google', {
        body: { idToken: tok1, mode: 'login' }
      })
      assert.equal(loginAgain.status, 200)
      assert.equal(loginAgain.body.data.isNewUser, false)
      assert.equal(loginAgain.body.data.needsProfileCompletion, false)
      assert.equal(loginAgain.body.data.user.id, userId1)
      assert.equal(loginAgain.body.data.user.profileCompleted, true)
      pass('Scenario 3: Logout -> Login returns completed existing user without onboarding')
    } catch (err) {
      fail('Scenario 3', err)
    }

    // Scenario 4: Existing Google account attempting Signup -> 409, no duplicate
    try {
      const dupRes = await apiCall(baseUrl, 'POST', '/api/auth/google', {
        body: { idToken: tok1, mode: 'signup' }
      })
      assert.equal(dupRes.status, 409)
      assert.equal(dupRes.body.details, 'ACCOUNT_ALREADY_EXISTS')
      assert.equal(await User.countDocuments({ email: email1 }), 1)
      pass('Scenario 4: Existing Google account attempting Signup returns 409 with no duplicate')
    } catch (err) {
      fail('Scenario 4', err)
    }

    // Scenario 5: New Google account attempting Login -> 404, no user created
    try {
      const missRes = await apiCall(baseUrl, 'POST', '/api/auth/google', {
        body: { idToken: tokUnreg, mode: 'login' }
      })
      assert.equal(missRes.status, 404)
      assert.equal(missRes.body.details, 'ACCOUNT_NOT_FOUND')
      assert.equal(await User.countDocuments({ email: emailUnreg }), 0)
      pass('Scenario 5: New Google account attempting Login returns 404 without creating account')
    } catch (err) {
      fail('Scenario 5', err)
    }

    // Scenario 6: Two different Google accounts -> separate user records & isolated data
    try {
      const s2 = await apiCall(baseUrl, 'POST', '/api/auth/google', {
        body: { idToken: tok2, mode: 'signup' }
      })
      assert.equal(s2.status, 201)
      const userId2 = s2.body.data.user.id
      const cookie2 = extractCookie(s2.res)
      createdUserIds.push(userId2)
      assert.notEqual(userId1, userId2)

      await Habit.create({
        userId: userId1,
        title: 'User 1 Only Habit',
        scheduleType: 'daily',
        startDate: new Date().toISOString().slice(0, 10)
      })
      const h2 = await apiCall(baseUrl, 'GET', '/api/habits', { cookie: cookie2 })
      assert.equal(h2.status, 200)
      assert.equal(h2.body.data.habits.length, 0)
      pass('Scenario 6: Two different Google accounts stay completely isolated')
    } catch (err) {
      fail('Scenario 6', err)
    }

    // Scenario 7: Existing legacy local account -> 409, zero modification
    try {
      const legacyDoc = await User.create({
        username: `leg_${suffix}`.slice(0, 24),
        email: emailLegacy,
        displayName: 'Untouched Legacy',
        provider: 'local',
        providerSubject: null,
        passwordHash: '$2b$10$legacyunchanged0000000000000000000000000000000000000'
      })
      createdUserIds.push(legacyDoc._id.toString())

      const legAttempt = await apiCall(baseUrl, 'POST', '/api/auth/google', {
        body: { idToken: tokLegacy, mode: 'signup' }
      })
      assert.equal(legAttempt.status, 409)
      assert.equal(legAttempt.body.details, 'ACCOUNT_EXISTS_LINK_REQUIRED')

      const after = await User.findById(legacyDoc._id).select('+passwordHash').lean()
      assert.equal(after.provider, 'local')
      assert.equal(after.providerSubject, null)
      assert.equal(after.displayName, 'Untouched Legacy')
      assert.equal(after.passwordHash, '$2b$10$legacyunchanged0000000000000000000000000000000000000')
      pass('Scenario 7: Existing legacy local account is blocked from auto-merge and completely untouched')
    } catch (err) {
      fail('Scenario 7', err)
    }
  } finally {
    oauthClient.verifyIdToken = origVerify
    config.google.clientId = origClientId
    if (createdUserIds.length > 0) {
      await Promise.all([
        Habit.deleteMany({ userId: { $in: createdUserIds } }),
        User.deleteMany({ _id: { $in: createdUserIds } })
      ]).catch(() => {})
    }
    await new Promise((resolve) => server.close(resolve))
    await disconnectDB()
  }

  console.log(`\nSIGNUP FLOW TEST SUMMARY: ${passed}/${passed + failed} passed (${failed} failed)`)
  process.exit(failed > 0 ? 1 : 0)
}

run().catch((err) => {
  console.error('Fatal signup flow test error:', err)
  process.exit(1)
})

/**
 * EUPRESIA — Google-Only Authentication & Profile Completion Test Suite
 *
 * NOTE ON MOCKING:
 * Real Google cryptographic signature verification cannot mint signed Google ID tokens offline
 * without private Google keys. Therefore this suite:
 *   1. Verifies that unpatched google-auth-library OAuth2Client rejects malformed/forged tokens (401).
 *   2. Mocks OAuth2Client.verifyIdToken to return deterministic payloads while exercising ALL real
 *      backend logic: verifyGoogleIdToken() claim checks, Express validators, CORS/CSRF middleware,
 *      authRateLimiter, HttpOnly JWT cookie issuance, MongoDB User persistence & partial unique index,
 *      profile completion, returning user bypass, legacy account protection, safe linking, logout,
 *      inactive account handling, and removal of all password authentication routes.
 */

import '../config/env.js'
import assert from 'node:assert/strict'
import http from 'node:http'
import app from '../app.js'
import { config } from '../config/env.js'
import { connectDB, disconnectDB } from '../config/db.js'
import { User } from '../models/index.js'
import { getGoogleOAuthClient } from '../utils/googleAuth.js'
import { generateToken } from '../utils/token.js'
import { assertSafeTestEnvironment } from './testAuthHelper.js'

let passed = 0
let failed = 0

const pass = (label) => {
  passed += 1
  console.log(`  PASS: ${label}`)
}

const fail = (label, err) => {
  failed += 1
  console.error(`  FAIL: ${label}:`, err?.message || err)
}

const extractAuthCookie = (res) => {
  const cookies = res.headers.getSetCookie ? res.headers.getSetCookie() : []
  const match = cookies.find((c) => c.startsWith('student_os_token='))
  return match ? match.split(';')[0] : ''
}

const extractAuthCookieRaw = (res) => {
  const cookies = res.headers.getSetCookie ? res.headers.getSetCookie() : []
  return cookies.find((c) => c.startsWith('student_os_token=')) || ''
}

let ipCounter = 1
const apiCall = async (baseUrl, method, path, { cookie = '', body = undefined, headers = {}, ip = '' } = {}) => {
  const clientIp = ip || `198.51.100.${(ipCounter++ % 200) + 1}`
  const reqHeaders = {
    'Content-Type': 'application/json',
    'X-Forwarded-For': clientIp,
    ...headers
  }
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
  console.log('Starting EUPRESIA Google-Only Auth Test Suite...\n')

  if (!config.jwtSecret) {
    config.jwtSecret = 'ephemeral_test_jwt_secret_for_google_auth_suite_only'
  }
  const origGoogleClientId = config.google.clientId
  const testClientId = 'test-google-client-id.apps.googleusercontent.com'
  config.google.clientId = testClientId

  assertSafeTestEnvironment()
  await connectDB()
  await User.syncIndexes()

  const server = http.createServer(app)
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve))
  const { port } = server.address()
  const baseUrl = `http://127.0.0.1:${port}`
  const browserOrigin = String(config.clientUrl || 'http://localhost:5173')
    .split(',')[0]
    .trim()
    .replace(/\/+$/, '')

  const runSuffix = `${Date.now().toString(36)}_${Math.floor(Math.random() * 1000)}`
  const createdEmails = []

  const oauthClient = getGoogleOAuthClient()
  const origVerifyIdToken = oauthClient.verifyIdToken.bind(oauthClient)

  try {
    // 1. All password authentication routes are removed (404)
    try {
      for (const [m, p] of [
        ['POST', '/api/auth/register'],
        ['POST', '/api/auth/login'],
        ['POST', '/api/auth/forgot-password'],
        ['POST', '/api/auth/reset-password']
      ]) {
        const res = await apiCall(baseUrl, m, p, { body: {} })
        assert.equal(res.status, 404, `${m} ${p} must return 404`)
      }
      pass('Public password authentication routes strictly removed (all return 404)')
    } catch (err) {
      fail('Password auth routes removal check', err)
    }

    // 2. Unpatched OAuth2Client rejects forged/malformed ID token (real library check)
    try {
      const csrfBoot = await apiCall(baseUrl, 'GET', '/api/auth/csrf-token', {
        headers: { Origin: browserOrigin }
      })
      const forgedRes = await apiCall(baseUrl, 'POST', '/api/auth/google', {
        body: { idToken: 'not.a.real.google.jwt' },
        headers: {
          Origin: browserOrigin,
          'X-CSRF-Token': csrfBoot.csrfToken
        }
      })
      assert.equal(forgedRes.status, 401)
      assert.equal(forgedRes.body?.details, 'INVALID_GOOGLE_TOKEN')
      pass('Real OAuth2Client rejects forged/malformed Google ID token with 401')
    } catch (err) {
      fail('Real OAuth2Client rejection', err)
    }

    // Install deterministic mock verifier on the shared OAuth2Client instance
    const tokenPayloads = new Map()
    oauthClient.verifyIdToken = async ({ idToken }) => {
      if (!tokenPayloads.has(idToken)) {
        throw new Error('Token signature could not be verified')
      }
      const payload = tokenPayloads.get(idToken)
      return { getPayload: () => payload }
    }

    const nowSec = Math.floor(Date.now() / 1000)

    // 3. CSRF, Origin, and strict payload validation on /api/auth/google
    try {
      const badCsrf = await apiCall(baseUrl, 'POST', '/api/auth/google', {
        body: { idToken: 'token-valid-new-user' },
        headers: {
          Origin: browserOrigin,
          'X-CSRF-Token': 'forged-csrf-token'
        }
      })
      assert.equal(badCsrf.status, 403)

      const badOrigin = await apiCall(baseUrl, 'POST', '/api/auth/google', {
        body: { idToken: 'token-valid-new-user' },
        headers: { Origin: 'https://evil-attacker.example' }
      })
      assert.equal(badOrigin.status, 403)

      const extraField = await apiCall(baseUrl, 'POST', '/api/auth/google', {
        body: { idToken: 'token-valid-new-user', role: 'admin' }
      })
      assert.equal(extraField.status, 400)
      pass('CSRF, Origin, and strict payload validation enforced on POST /api/auth/google')
    } catch (err) {
      fail('CSRF and request validation on /api/auth/google', err)
    }

    // 4. New Google signup creates account with profileCompleted: false + HttpOnly cookie
    const googleNewEmail = `gnew_${runSuffix}@eupresia.test`
    const googleNewSub = `google-sub-new-${runSuffix}`
    createdEmails.push(googleNewEmail)
    tokenPayloads.set('token-valid-new-user', {
      iss: 'https://accounts.google.com',
      aud: testClientId,
      exp: nowSec + 3600,
      sub: googleNewSub,
      email: googleNewEmail,
      email_verified: true,
      name: 'Maya Verma',
      picture: 'https://lh3.googleusercontent.com/a/example-avatar'
    })

    let googleUserCookie = ''
    let googleUserCsrf = ''
    try {
      const csrfBoot = await apiCall(baseUrl, 'GET', '/api/auth/csrf-token', {
        headers: { Origin: browserOrigin }
      })
      const res = await apiCall(baseUrl, 'POST', '/api/auth/google', {
        body: { idToken: 'token-valid-new-user' },
        headers: {
          Origin: browserOrigin,
          'X-CSRF-Token': csrfBoot.csrfToken
        }
      })
      assert.equal(res.status, 201)
      assert.equal(res.body?.success, true)
      assert.equal(res.body?.data?.isNewUser, true)
      assert.equal(res.body?.data?.needsProfileCompletion, true)
      assert.equal(res.body?.data?.user?.profileCompleted, false)
      assert.equal(res.body?.data?.user?.provider, 'google')
      assert.equal(res.body?.data?.user?.isGoogleLinked, true)
      assert.equal(res.body?.data?.user?.isEmailVerified, true)
      assert.equal(res.body?.data?.user?.passwordHash, undefined)
      assert.equal(res.body?.data?.token, undefined)

      const rawCookie = extractAuthCookieRaw(res.res)
      assert.ok(rawCookie.includes('HttpOnly'), 'Auth cookie must be HttpOnly')
      googleUserCookie = extractAuthCookie(res.res)
      googleUserCsrf = res.csrfToken

      const dbUser = await User.findOne({ email: googleNewEmail }).select('+passwordHash').lean()
      assert.ok(dbUser)
      assert.equal(dbUser.provider, 'google')
      assert.equal(dbUser.providerSubject, googleNewSub)
      assert.equal(dbUser.passwordHash, null)
      assert.equal(dbUser.profileCompleted, false)
      pass('New Google signup creates user with profileCompleted: false and HttpOnly cookie')
    } catch (err) {
      fail('New Google signup', err)
    }

    // 5. Seed a legacy unlinked user to test username conflict & safe migration/linking
    const legacyEmail = `legacy_${runSuffix}@eupresia.test`
    const legacyUsername = `leg_${runSuffix}`.slice(0, 24)
    const legacyEmail2 = `legacy2_${runSuffix}@eupresia.test`
    const legacyUsername2 = `leg2_${runSuffix}`.slice(0, 24)
    createdEmails.push(legacyEmail, legacyEmail2)
    const legacyUser = await User.create({
      username: legacyUsername,
      email: legacyEmail,
      displayName: 'Legacy Student',
      provider: 'local',
      providerSubject: null,
      passwordHash: '$2b$10$legacyhashpreservedonlyneverusedforlogin0000000000000',
      onboardingCompleted: true,
      profileCompleted: true
    })
    await User.create({
      username: legacyUsername2,
      email: legacyEmail2,
      displayName: 'Legacy Student Two',
      provider: 'local',
      providerSubject: null,
      passwordHash: null
    })

    // 6. Profile completion enforces CSRF, username validation, conflict handling (409), and success
    const chosenUsername = `maya_${runSuffix}`.slice(0, 24)
    try {
      const noCsrf = await apiCall(baseUrl, 'POST', '/api/auth/complete-profile', {
        cookie: googleUserCookie,
        body: { displayName: 'Maya Verma', username: chosenUsername },
        headers: { Origin: browserOrigin }
      })
      assert.equal(noCsrf.status, 403)

      const badUsername = await apiCall(baseUrl, 'POST', '/api/auth/complete-profile', {
        cookie: googleUserCookie,
        body: { displayName: 'Maya Verma', username: 'ab' },
        headers: { Origin: browserOrigin, 'X-CSRF-Token': googleUserCsrf }
      })
      assert.equal(badUsername.status, 400)

      const conflict = await apiCall(baseUrl, 'POST', '/api/auth/complete-profile', {
        cookie: googleUserCookie,
        body: { displayName: 'Maya Verma', username: legacyUsername },
        headers: { Origin: browserOrigin, 'X-CSRF-Token': googleUserCsrf }
      })
      assert.equal(conflict.status, 409)
      assert.equal(conflict.body?.details, 'USERNAME_TAKEN')

      const ok = await apiCall(baseUrl, 'POST', '/api/auth/complete-profile', {
        cookie: googleUserCookie,
        body: { displayName: 'Maya K. Verma', username: chosenUsername },
        headers: { Origin: browserOrigin, 'X-CSRF-Token': googleUserCsrf }
      })
      assert.equal(ok.status, 200)
      assert.equal(ok.body?.data?.user?.profileCompleted, true)
      assert.equal(ok.body?.data?.user?.username, chosenUsername)
      assert.equal(ok.body?.data?.user?.displayName, 'Maya K. Verma')
      pass('Profile completion enforces CSRF, validation, username conflict (409), and sets profileCompleted: true')
    } catch (err) {
      fail('Profile completion', err)
    }

    // 7. Returning Google user with completed profile goes straight in (needsProfileCompletion: false)
    try {
      const loginAgain = await apiCall(baseUrl, 'POST', '/api/auth/google', {
        body: { idToken: 'token-valid-new-user' }
      })
      assert.equal(loginAgain.status, 200)
      assert.equal(loginAgain.body?.data?.isNewUser, false)
      assert.equal(loginAgain.body?.data?.needsProfileCompletion, false)
      assert.equal(loginAgain.body?.data?.user?.profileCompleted, true)
      assert.equal(await User.countDocuments({ providerSubject: googleNewSub }), 1)
      pass('Returning Google user bypasses profile completion without duplicates')
    } catch (err) {
      fail('Returning Google user sign-in', err)
    }

    // 8. Logout clears cookie and /api/auth/me rejects unauthenticated access
    try {
      const logoutRes = await apiCall(baseUrl, 'POST', '/api/auth/logout', {
        cookie: googleUserCookie,
        headers: { Origin: browserOrigin, 'X-CSRF-Token': googleUserCsrf }
      })
      assert.equal(logoutRes.status, 200)
      assert.ok(extractAuthCookieRaw(logoutRes.res).includes('student_os_token=;'))

      const meNoCookie = await apiCall(baseUrl, 'GET', '/api/auth/me')
      assert.equal(meNoCookie.status, 401)
      pass('Logout clears HttpOnly session cookie and unauthenticated /api/auth/me returns 401')
    } catch (err) {
      fail('Logout & unauthenticated /api/auth/me', err)
    }

    // 9. Claim validation: invalid issuer, wrong audience, expired, unverified email, missing sub
    try {
      tokenPayloads.set('token-bad-iss', {
        iss: 'https://fake-idp.example',
        aud: testClientId,
        exp: nowSec + 3600,
        sub: `sub-iss-${runSuffix}`,
        email: `iss_${runSuffix}@eupresia.test`,
        email_verified: true
      })
      tokenPayloads.set('token-bad-aud', {
        iss: 'https://accounts.google.com',
        aud: 'another-app.apps.googleusercontent.com',
        exp: nowSec + 3600,
        sub: `sub-aud-${runSuffix}`,
        email: `aud_${runSuffix}@eupresia.test`,
        email_verified: true
      })
      tokenPayloads.set('token-expired', {
        iss: 'https://accounts.google.com',
        aud: testClientId,
        exp: nowSec - 120,
        sub: `sub-exp-${runSuffix}`,
        email: `exp_${runSuffix}@eupresia.test`,
        email_verified: true
      })
      tokenPayloads.set('token-unverified', {
        iss: 'https://accounts.google.com',
        aud: testClientId,
        exp: nowSec + 3600,
        sub: `sub-unv-${runSuffix}`,
        email: `unv_${runSuffix}@eupresia.test`,
        email_verified: false
      })
      tokenPayloads.set('token-no-sub', {
        iss: 'https://accounts.google.com',
        aud: testClientId,
        exp: nowSec + 3600,
        sub: '',
        email: `nosub_${runSuffix}@eupresia.test`,
        email_verified: true
      })

      for (const [tok, expected] of [
        ['token-bad-iss', 'INVALID_GOOGLE_ISSUER'],
        ['token-bad-aud', 'INVALID_GOOGLE_AUDIENCE'],
        ['token-expired', 'EXPIRED_GOOGLE_TOKEN'],
        ['token-unverified', 'GOOGLE_EMAIL_UNVERIFIED'],
        ['token-no-sub', 'INVALID_GOOGLE_SUBJECT']
      ]) {
        const res = await apiCall(baseUrl, 'POST', '/api/auth/google', { body: { idToken: tok } })
        assert.equal(res.status, 401)
        assert.equal(res.body?.details, expected)
      }
      pass('Invalid issuer, wrong audience, expired token, unverified email, and missing sub rejected (401)')
    } catch (err) {
      fail('Token claim rejection cases', err)
    }

    // 10. Legacy account with matching email is preserved and never auto-merged (409)
    const legacySub = `google-sub-legacy-${runSuffix}`
    tokenPayloads.set('token-legacy-match', {
      iss: 'https://accounts.google.com',
      aud: testClientId,
      exp: nowSec + 3600,
      sub: legacySub,
      email: legacyEmail,
      email_verified: true,
      name: 'Legacy Student'
    })
    try {
      const collision = await apiCall(baseUrl, 'POST', '/api/auth/google', {
        body: { idToken: 'token-legacy-match' }
      })
      assert.equal(collision.status, 409)
      assert.equal(collision.body?.details, 'ACCOUNT_EXISTS_LINK_REQUIRED')
      assert.equal(extractAuthCookie(collision.res), '')

      // Authenticated linking with matching verified email succeeds without data loss
      const legacyJwt = generateToken({ id: legacyUser._id, role: legacyUser.role, tokenVersion: 0 })
      const legacyCookie = `student_os_token=${legacyJwt}`
      const meLegacy = await apiCall(baseUrl, 'GET', '/api/auth/me', { cookie: legacyCookie })
      assert.equal(meLegacy.status, 200)

      const linkWrongEmail = await apiCall(baseUrl, 'POST', '/api/auth/google/link', {
        cookie: legacyCookie,
        body: { idToken: 'token-valid-new-user' },
        headers: { Origin: browserOrigin, 'X-CSRF-Token': meLegacy.csrfToken }
      })
      assert.equal(linkWrongEmail.status, 409)

      const linkOk = await apiCall(baseUrl, 'POST', '/api/auth/google/link', {
        cookie: legacyCookie,
        body: { idToken: 'token-legacy-match' },
        headers: { Origin: browserOrigin, 'X-CSRF-Token': meLegacy.csrfToken }
      })
      assert.equal(linkOk.status, 200)
      assert.equal(linkOk.body?.data?.user?.isGoogleLinked, true)
      assert.equal(linkOk.body?.data?.user?.username, legacyUsername)

      const afterLinkSignIn = await apiCall(baseUrl, 'POST', '/api/auth/google', {
        body: { idToken: 'token-legacy-match' }
      })
      assert.equal(afterLinkSignIn.status, 200)
      assert.equal(afterLinkSignIn.body?.data?.user?.id, legacyUser._id.toString())
      pass('Legacy accounts never auto-merge and link safely via verified matching email')
    } catch (err) {
      fail('Legacy account migration & safe linking', err)
    }

    // 11. Duplicate providerSubject constraint enforced by partial unique index
    try {
      const duplicateGoogle = new User({
        displayName: 'Duplicate Google User',
        username: `dupg_${runSuffix}`.slice(0, 24),
        email: `dupg_${runSuffix}@eupresia.test`,
        provider: 'google',
        providerSubject: googleNewSub,
        passwordHash: null
      })
      await assert.rejects(() => duplicateGoogle.save(), (e) => e?.code === 11000)
      pass('Partial unique index blocks duplicate providerSubject across users')
    } catch (err) {
      fail('Duplicate providerSubject index check', err)
    }

    // 12. Deactivated / deleted account returns 403 ACCOUNT_DEACTIVATED on Google sign-in
    try {
      const gSignInRes = await apiCall(baseUrl, 'POST', '/api/auth/google', {
        body: { idToken: 'token-valid-new-user' }
      })
      assert.equal(gSignInRes.status, 200)
      const gCookie = extractAuthCookie(gSignInRes.res)
      const gCsrf = gSignInRes.csrfToken

      const changePwdRes = await apiCall(baseUrl, 'POST', '/api/users/change-password', {
        cookie: gCookie,
        body: { currentPassword: 'AnyPassword1!', newPassword: 'NewPassword123!' },
        headers: { Origin: browserOrigin, 'X-CSRF-Token': gCsrf }
      })
      assert.equal(changePwdRes.status, 404, 'Authenticated POST /api/users/change-password must return 404')

      const deleteRes = await apiCall(baseUrl, 'POST', '/api/users/delete-account', {
        cookie: gCookie,
        body: { confirmationText: 'DELETE' },
        headers: { Origin: browserOrigin, 'X-CSRF-Token': gCsrf }
      })
      assert.equal(deleteRes.status, 200)
      assert.equal(deleteRes.body?.data?.deleted, true)

      const postDeleteRes = await apiCall(baseUrl, 'POST', '/api/auth/google', {
        body: { idToken: 'token-valid-new-user' }
      })
      assert.equal(postDeleteRes.status, 403)
      assert.equal(postDeleteRes.body?.details, 'ACCOUNT_DEACTIVATED')
      pass('Deleted/deactivated account blocked with 403 ACCOUNT_DEACTIVATED on Google sign-in')
    } catch (err) {
      fail('Inactive/deleted account check', err)
    }
  } finally {
    oauthClient.verifyIdToken = origVerifyIdToken
    config.google.clientId = origGoogleClientId
    await User.deleteMany({ email: { $in: createdEmails } }).catch(() => {})
    await new Promise((resolve) => server.close(resolve))
    await disconnectDB()
  }

  console.log(`\nGoogle-Only Auth Suite Summary: ${passed} passed, ${failed} failed`)
  process.exit(failed > 0 ? 1 : 0)
}

run().catch((err) => {
  console.error('Fatal test suite error:', err)
  process.exit(1)
})

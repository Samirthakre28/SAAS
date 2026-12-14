import '../config/env.js'
import assert from 'node:assert/strict'
import http from 'node:http'
import app from '../app.js'
import { connectDB, disconnectDB } from '../config/db.js'
import { User } from '../models/index.js'

let passed = 0
let failed = 0

const testPass = (label) => {
  passed += 1
  console.log(`  ✅ PASS: ${label}`)
}

const testFail = (label, error) => {
  failed += 1
  console.error(`  ❌ FAIL: ${label}:`, error?.message || error)
}

const extractCookie = (res) => {
  const cookies = res.headers.getSetCookie ? res.headers.getSetCookie() : []
  const match = cookies.find((c) => c.startsWith('student_os_token='))
  return match ? match.split(';')[0] : ''
}

const apiCall = async (baseUrl, method, path, { cookie = '', body = undefined } = {}) => {
  const headers = { 'Content-Type': 'application/json' }
  if (cookie) headers.Cookie = cookie
  const res = await fetch(`${baseUrl}${path}`, {
    method,
    headers,
    body: body !== undefined ? JSON.stringify(body) : undefined
  })
  const json = await res.json().catch(() => ({}))
  return { status: res.status, body: json, res }
}

const run = async () => {
  console.log('🧪 Starting Profile, Settings & Hardening Integration Tests...\n')

  await connectDB()
  const server = http.createServer(app)
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve))
  const { port } = server.address()
  const baseUrl = `http://127.0.0.1:${port}`

  const runSuffix = `${Date.now().toString(36)}_${Math.floor(Math.random() * 1000)}`
  const createdUserIds = []

  try {
    // Health check
    const health = await apiCall(baseUrl, 'GET', '/api/health')
    assert.equal(health.status, 200)
    assert.equal(health.body.database.connected, true)
    testPass('GET /api/health reports connected MongoDB state (200)')

    const emailA = `hard_a_${runSuffix}@studentos.test`
    const regA = await apiCall(baseUrl, 'POST', '/api/auth/register', {
      body: {
        username: `hard_a_${runSuffix}`.slice(0, 24),
        email: emailA,
        displayName: 'Hardening User A',
        password: 'InitialPassword123!'
      }
    })
    assert.equal(regA.status, 201)
    const userAId = regA.body.data.user.id
    let cookieA = extractCookie(regA.res)
    createdUserIds.push(userAId)

    // Profile GET + PATCH
    const profRes = await apiCall(baseUrl, 'GET', '/api/users/profile', { cookie: cookieA })
    assert.equal(profRes.status, 200)
    assert.equal(profRes.body.data.user.email, emailA)

    const tamperRole = await apiCall(baseUrl, 'PATCH', '/api/users/profile', {
      cookie: cookieA,
      body: { role: 'admin', subscriptionStatus: 'premium' }
    })
    assert.equal(tamperRole.status, 400)

    const badTz = await apiCall(baseUrl, 'PATCH', '/api/users/profile', {
      cookie: cookieA,
      body: { timezone: 'Mars/Olympus' }
    })
    assert.equal(badTz.status, 400)

    const patchOk = await apiCall(baseUrl, 'PATCH', '/api/users/profile', {
      cookie: cookieA,
      body: {
        displayName: 'Updated Scholar',
        institution: 'NIT Trichy',
        timezone: 'Asia/Kolkata',
        visibility: 'friends',
        preferences: { weekStartsOn: 'sunday', leaderboardOptIn: false }
      }
    })
    assert.equal(patchOk.status, 200)
    assert.equal(patchOk.body.data.user.displayName, 'Updated Scholar')
    assert.equal(patchOk.body.data.user.institution, 'NIT Trichy')
    assert.equal(patchOk.body.data.user.preferences.weekStartsOn, 'sunday')
    assert.equal(patchOk.body.data.user.preferences.leaderboardOptIn, false)
    testPass('Profile GET/PATCH persists allowed fields and rejects role/timezone tampering (400)')

    // Change password
    const badChange = await apiCall(baseUrl, 'POST', '/api/users/change-password', {
      cookie: cookieA,
      body: { currentPassword: 'WrongPassword123!', newPassword: 'NewPassword456!' }
    })
    assert.equal(badChange.status, 401)

    const okChange = await apiCall(baseUrl, 'POST', '/api/users/change-password', {
      cookie: cookieA,
      body: { currentPassword: 'InitialPassword123!', newPassword: 'NewPassword456!' }
    })
    assert.equal(okChange.status, 200)

    const loginNew = await apiCall(baseUrl, 'POST', '/api/auth/login', {
      body: { email: emailA, password: 'NewPassword456!' }
    })
    assert.equal(loginNew.status, 200)
    cookieA = extractCookie(loginNew.res)
    testPass('Change password verifies current password, updates hash, and allows login with new password')

    // Deactivate account
    const badDeact = await apiCall(baseUrl, 'POST', '/api/users/deactivate', {
      cookie: cookieA,
      body: { password: 'WrongPassword!' }
    })
    assert.equal(badDeact.status, 401)

    const okDeact = await apiCall(baseUrl, 'POST', '/api/users/deactivate', {
      cookie: cookieA,
      body: { password: 'NewPassword456!' }
    })
    assert.equal(okDeact.status, 200)

    const loginAfterDeact = await apiCall(baseUrl, 'POST', '/api/auth/login', {
      body: { email: emailA, password: 'NewPassword456!' }
    })
    assert.ok(loginAfterDeact.status >= 400, 'Deactivated user must not be able to log in')
    testPass('Account deactivation requires password confirmation and blocks subsequent logins')
  } catch (err) {
    testFail('Profile & Hardening Suite', err)
  } finally {
    await new Promise((resolve) => server.close(resolve))
    if (createdUserIds.length > 0) {
      await User.deleteMany({ _id: { $in: createdUserIds } })
    }
    await disconnectDB()
  }

  console.log(`\n========================================`)
  console.log(`HARDENING TEST SUMMARY: ${passed}/${passed + failed} passed (${failed} failed)`)
  console.log(`========================================`)
  if (failed > 0) process.exit(1)
}

run().catch((err) => {
  console.error('❌ Unhandled test error:', err)
  process.exit(1)
})

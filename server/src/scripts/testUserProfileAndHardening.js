import '../config/env.js'
import assert from 'node:assert/strict'
import http from 'node:http'
import app from '../app.js'
import { connectDB, disconnectDB } from '../config/db.js'
import { Goal, Habit, Task, User } from '../models/index.js'
import { assertSafeTestEnvironment, createTestUserSession } from './testAuthHelper.js'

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

  assertSafeTestEnvironment()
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
    const sessionA = await createTestUserSession({
      username: `hard_a_${runSuffix}`.slice(0, 24),
      email: emailA,
      displayName: 'Hardening User A'
    })
    const userAId = sessionA.id
    let cookieA = sessionA.cookie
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

    // Regression: Saturday weekStartsOn persists cleanly without 400 validation mismatch
    const patchSat = await apiCall(baseUrl, 'PATCH', '/api/users/profile', {
      cookie: cookieA,
      body: { preferences: { weekStartsOn: 'saturday' } }
    })
    assert.equal(patchSat.status, 200)
    assert.equal(patchSat.body.data.user.preferences.weekStartsOn, 'saturday')
    testPass('Profile GET/PATCH persists allowed fields (including saturday weekStartsOn) and rejects tampering (400)')

    // Regression: JSON account export includes real user-owned habits, goals, tasks without leaking passwordHash
    const createdHabit = await apiCall(baseUrl, 'POST', '/api/habits', {
      cookie: cookieA,
      body: { title: 'Exported Habit', scheduleType: 'daily' }
    })
    assert.equal(createdHabit.status, 201)
    const createdGoal = await apiCall(baseUrl, 'POST', '/api/goals', {
      cookie: cookieA,
      body: { title: 'Exported Goal', durationDays: 30, targetMetric: 5 }
    })
    assert.equal(createdGoal.status, 201)
    const createdTask = await apiCall(baseUrl, 'POST', '/api/tasks', {
      cookie: cookieA,
      body: { title: 'Exported Task', goalId: createdGoal.body.data.goal.id }
    })
    assert.equal(createdTask.status, 201)

    const exportRes = await apiCall(baseUrl, 'GET', '/api/users/export', { cookie: cookieA })
    assert.equal(exportRes.status, 200)
    assert.equal(exportRes.body.data.user.email, emailA)
    assert.equal(exportRes.body.data.user.passwordHash, undefined)
    assert.equal(exportRes.body.data.habits.length, 1)
    assert.equal(exportRes.body.data.goals.length, 1)
    assert.equal(exportRes.body.data.tasks.length, 1)
    testPass('GET /api/users/export returns real user productivity records safely')

    // Verify obsolete password-change endpoint is removed (404)
    const removedChangePwd = await apiCall(baseUrl, 'POST', '/api/users/change-password', {
      cookie: cookieA,
      body: { currentPassword: 'AnyPassword1!', newPassword: 'NewPassword456!' }
    })
    assert.equal(removedChangePwd.status, 404)
    testPass('POST /api/users/change-password is strictly removed (404)')

    // Deactivate account (Google-only: no password required, revokes session immediately)
    const okDeact = await apiCall(baseUrl, 'POST', '/api/users/deactivate', {
      cookie: cookieA
    })
    assert.equal(okDeact.status, 200)

    const meAfterDeact = await apiCall(baseUrl, 'GET', '/api/auth/me', {
      cookie: cookieA
    })
    assert.equal(meAfterDeact.status, 401, 'Deactivated user session must be invalidated immediately')
    testPass('Account deactivation immediately revokes active session (401 on /api/auth/me)')
  } catch (err) {
    testFail('Profile & Hardening Suite', err)
  } finally {
    await new Promise((resolve) => server.close(resolve))
    if (createdUserIds.length > 0) {
      await Promise.all([
        Task.deleteMany({ userId: { $in: createdUserIds } }),
        Goal.deleteMany({ userId: { $in: createdUserIds } }),
        Habit.deleteMany({ userId: { $in: createdUserIds } }),
        User.deleteMany({ _id: { $in: createdUserIds } })
      ])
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

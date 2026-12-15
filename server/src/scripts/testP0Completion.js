import '../config/env.js'
import assert from 'node:assert/strict'
import http from 'node:http'
import app from '../app.js'
import { connectDB, disconnectDB } from '../config/db.js'
import { Goal, Habit, Payment, Subscription, Task, User } from '../models/index.js'
import authService from '../services/auth.service.js'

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
  console.log('🧪 Starting EUPRESIA P0 Feature Completion Integration Tests...\n')

  await connectDB()
  const server = http.createServer(app)
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve))
  const { port } = server.address()
  const baseUrl = `http://127.0.0.1:${port}`

  const runSuffix = `${Date.now().toString(36)}_${Math.floor(Math.random() * 1000)}`
  const createdUserIds = []

  try {
    const regA = await apiCall(baseUrl, 'POST', '/api/auth/register', {
      body: {
        username: `p0_a_${runSuffix}`.slice(0, 24),
        email: `p0_a_${runSuffix}@studentos.test`,
        displayName: 'P0 User A',
        password: 'StrongPassword123!'
      }
    })
    assert.equal(regA.status, 201)
    const userAId = regA.body.data.user.id
    let cookieA = extractCookie(regA.res)

    const regB = await apiCall(baseUrl, 'POST', '/api/auth/register', {
      body: {
        username: `p0_b_${runSuffix}`.slice(0, 24),
        email: `p0_b_${runSuffix}@studentos.test`,
        displayName: 'P0 User B',
        password: 'StrongPassword123!'
      }
    })
    assert.equal(regB.status, 201)
    const userBId = regB.body.data.user.id
    const cookieB = extractCookie(regB.res)

    createdUserIds.push(userAId, userBId)
    testPass('Setup two isolated synthetic users')

    // 1. Goals CRUD & Task Linking
    try {
      const unauth = await apiCall(baseUrl, 'GET', '/api/goals')
      assert.equal(unauth.status, 401)

      const badDur = await apiCall(baseUrl, 'POST', '/api/goals', {
        cookie: cookieA,
        body: { title: 'Invalid', durationDays: 45, targetMetric: 10 }
      })
      assert.equal(badDur.status, 400)

      const createGoal = await apiCall(baseUrl, 'POST', '/api/goals', {
        cookie: cookieA,
        body: {
          title: 'Solve 50 DSA Problems',
          category: 'skills',
          durationDays: 90,
          targetMetric: 50,
          unit: 'problems'
        }
      })
      assert.equal(createGoal.status, 201)
      const goalId = createGoal.body.data.goal.id

      const linkedTask = await apiCall(baseUrl, 'POST', '/api/tasks', {
        cookie: cookieA,
        body: { title: 'Solve Binary Search sheet', goalId, priority: 'high' }
      })
      assert.equal(linkedTask.status, 201)
      const taskId = linkedTask.body.data.task.id

      const crossUser = await apiCall(baseUrl, 'GET', `/api/goals/${goalId}`, { cookie: cookieB })
      assert.equal(crossUser.status, 404)

      const updGoal = await apiCall(baseUrl, 'PATCH', `/api/goals/${goalId}`, {
        cookie: cookieA,
        body: { currentMetric: 50 }
      })
      assert.equal(updGoal.status, 200)
      assert.equal(updGoal.body.data.goal.progressPercentage, 100)
      assert.equal(updGoal.body.data.goal.status, 'completed')

      const delGoal = await apiCall(baseUrl, 'DELETE', `/api/goals/${goalId}`, { cookie: cookieA })
      assert.equal(delGoal.status, 200)

      const taskAfter = await Task.findById(taskId).lean()
      assert.ok(taskAfter && taskAfter.goalId === null)
      testPass('Goals CRUD, 30/90/180 validation, cross-user isolation, and task unlinking on delete')
    } catch (err) {
      testFail('Goals CRUD', err)
    }

    // 2. Password Reset (No Enumeration + Hashed Single-Use Token)
    try {
      const unknownRes = await apiCall(baseUrl, 'POST', '/api/auth/forgot-password', {
        body: { email: `nonexistent_${runSuffix}@studentos.test` }
      })
      const knownRes = await apiCall(baseUrl, 'POST', '/api/auth/forgot-password', {
        body: { email: `p0_a_${runSuffix}@studentos.test` }
      })
      assert.equal(unknownRes.status, 200)
      assert.equal(knownRes.status, 200)
      assert.equal(unknownRes.body.message, knownRes.body.message)

      const origNodeEnv = process.env.NODE_ENV
      process.env.NODE_ENV = 'test'
      const resetReq = await authService.requestPasswordReset({
        email: `p0_a_${runSuffix}@studentos.test`
      })
      process.env.NODE_ENV = origNodeEnv
      const rawResetToken = resetReq._internalTokenForTesting
      assert.ok(rawResetToken && rawResetToken.length >= 32)

      const dbUser = await User.findById(userAId).select('+passwordResetTokenHash').lean()
      assert.ok(dbUser.passwordResetTokenHash && dbUser.passwordResetTokenHash !== rawResetToken)

      const doReset = await apiCall(baseUrl, 'POST', '/api/auth/reset-password', {
        body: { token: rawResetToken, newPassword: 'NewStrongPassword456!' }
      })
      assert.equal(doReset.status, 200)

      const reuseReset = await apiCall(baseUrl, 'POST', '/api/auth/reset-password', {
        body: { token: rawResetToken, newPassword: 'AnotherPassword789!' }
      })
      assert.equal(reuseReset.status, 400)

      const loginNew = await apiCall(baseUrl, 'POST', '/api/auth/login', {
        body: { email: `p0_a_${runSuffix}@studentos.test`, password: 'NewStrongPassword456!' }
      })
      assert.equal(loginNew.status, 200)
      cookieA = extractCookie(loginNew.res)
      testPass('Password reset prevents email enumeration, hashes token, enforces single-use, and updates login')
    } catch (err) {
      testFail('Password Reset', err)
    }

    // 3. Email Verification
    try {
      const origNodeEnv = process.env.NODE_ENV
      process.env.NODE_ENV = 'test'
      const reqVer = await authService.requestEmailVerification(userAId)
      process.env.NODE_ENV = origNodeEnv
      const rawVerifyToken = reqVer._internalTokenForTesting
      assert.ok(rawVerifyToken)

      const verifyRes = await apiCall(baseUrl, 'POST', '/api/auth/verify-email', {
        body: { token: rawVerifyToken }
      })
      assert.equal(verifyRes.status, 200)
      assert.equal(verifyRes.body.data.user.isEmailVerified, true)

      const reuseVerify = await apiCall(baseUrl, 'POST', '/api/auth/verify-email', {
        body: { token: rawVerifyToken }
      })
      assert.equal(reuseVerify.status, 400)
      testPass('Email verification uses hashed single-use token and updates isEmailVerified')
    } catch (err) {
      testFail('Email Verification', err)
    }

    // 4. Onboarding Persistence
    try {
      const patchOnb = await apiCall(baseUrl, 'PATCH', '/api/users/profile', {
        cookie: cookieA,
        body: {
          onboardingCompleted: true,
          preferences: { focusAreas: ['academics', 'coding'] }
        }
      })
      assert.equal(patchOnb.status, 200)
      assert.equal(patchOnb.body.data.user.onboardingCompleted, true)

      const meRes = await apiCall(baseUrl, 'GET', '/api/auth/me', { cookie: cookieA })
      assert.equal(meRes.status, 200)
      assert.equal(meRes.body.data.user.onboardingCompleted, true)
      testPass('Onboarding completion persists on User and survives /api/auth/me reload')
    } catch (err) {
      testFail('Onboarding Persistence', err)
    }

    // 5. Account Deletion Workflow (Deletes personal records, preserves Payment/Subscription & User B)
    try {
      await Habit.create({
        userId: userAId,
        title: 'User A Habit',
        startDate: '2026-12-01'
      })
      await Habit.create({
        userId: userBId,
        title: 'User B Habit',
        startDate: '2026-12-01'
      })
      await Payment.create({
        userId: userAId,
        razorpayOrderId: `order_del_${runSuffix}`,
        planCode: '1_month',
        amount: 9900,
        currency: 'INR',
        status: 'captured'
      })

      const badDel = await apiCall(baseUrl, 'POST', '/api/users/delete-account', {
        cookie: cookieA,
        body: { password: 'NewStrongPassword456!', confirmationText: 'WRONG' }
      })
      assert.equal(badDel.status, 400)

      const delRes = await apiCall(baseUrl, 'POST', '/api/users/delete-account', {
        cookie: cookieA,
        body: { password: 'NewStrongPassword456!', confirmationText: 'DELETE' }
      })
      assert.equal(delRes.status, 200)
      assert.equal(delRes.body.data.deleted, true)

      const [userAHabits, userBHabits, userAPayments] = await Promise.all([
        Habit.countDocuments({ userId: userAId }),
        Habit.countDocuments({ userId: userBId }),
        Payment.countDocuments({ userId: userAId })
      ])
      assert.equal(userAHabits, 0)
      assert.equal(userBHabits, 1)
      assert.equal(userAPayments, 1)
      testPass('Account deletion requires confirmation, deletes personal data, preserves Payment records & User B')
    } catch (err) {
      testFail('Account Deletion', err)
    }
  } finally {
    await new Promise((resolve) => server.close(resolve))
    if (createdUserIds.length > 0) {
      await Promise.all([
        Task.deleteMany({ userId: { $in: createdUserIds } }),
        Goal.deleteMany({ userId: { $in: createdUserIds } }),
        Habit.deleteMany({ userId: { $in: createdUserIds } }),
        Payment.deleteMany({ userId: { $in: createdUserIds } }),
        Subscription.deleteMany({ userId: { $in: createdUserIds } }),
        User.deleteMany({ _id: { $in: createdUserIds } })
      ])
    }
    await disconnectDB()
  }

  console.log(`\n========================================`)
  console.log(`P0 COMPLETION TEST SUMMARY: ${passed}/${passed + failed} passed (${failed} failed)`)
  console.log(`========================================`)
  if (failed > 0) process.exit(1)
}

run().catch((err) => {
  console.error('❌ Unhandled test error:', err)
  process.exit(1)
})

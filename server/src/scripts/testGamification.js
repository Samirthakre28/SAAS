import '../config/env.js'
import assert from 'node:assert/strict'
import http from 'node:http'
import app from '../app.js'
import { connectDB, disconnectDB } from '../config/db.js'
import {
  ActivityEvent,
  FocusSession,
  Friendship,
  Habit,
  HabitLog,
  Task,
  User,
  UserAchievement,
  XpLedger
} from '../models/index.js'
import { computeLevelInfo, getWeekDateBounds } from '../services/xp.service.js'
import { evaluateAndGetAchievements } from '../services/achievement.service.js'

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

const registerAndLogin = async (
  baseUrl,
  { username, email, displayName, visibility = 'public', leaderboardOptIn = true }
) => {
  const password = 'StrongPassword123!'
  const reg = await apiCall(baseUrl, 'POST', '/api/auth/register', {
    body: { username, email, displayName, password }
  })
  assert.equal(reg.status, 201, `Register failed for ${username}: ${JSON.stringify(reg.body)}`)
  const userId = reg.body.data.user.id
  await User.findByIdAndUpdate(userId, {
    visibility,
    'preferences.leaderboardOptIn': leaderboardOptIn
  })
  const cookie = extractCookie(reg.res)
  return { userId, username, cookie }
}

const run = async () => {
  console.log('🧪 Starting Milestone 4 Gamification Integration Tests...\n')

  // Group 1: Pure Level & Week Bounds Unit Checks
  console.log('--- Group 1: Level Curve & Week Bounds ---')
  try {
    const l1 = computeLevelInfo(0)
    assert.equal(l1.level, 1)
    assert.equal(l1.xpToNextLevel, 200)
    const l2 = computeLevelInfo(200)
    assert.equal(l2.level, 2)
    assert.equal(l2.nextLevelCeil, 500)
    const clamped = computeLevelInfo(-50)
    assert.equal(clamped.totalXp, 0)
    assert.equal(clamped.level, 1)
    testPass('Level thresholds and negative-XP clamping compute accurately')

    const bounds = getWeekDateBounds('Asia/Kolkata', 'monday', new Date('2026-12-09T12:00:00Z'))
    assert.equal(bounds.weekStartDate, '2026-12-07')
    assert.equal(bounds.weekEndDate, '2026-12-13')
    testPass('Week boundaries compute Monday-Sunday in Asia/Kolkata')
  } catch (err) {
    testFail('Group 1 Level/Bounds', err)
  }

  await connectDB()
  const server = http.createServer(app)
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve))
  const { port } = server.address()
  const baseUrl = `http://127.0.0.1:${port}`

  const runSuffix = `${Date.now().toString(36)}_${Math.floor(Math.random() * 1000)}`
  const createdUserIds = []

  try {
    const userA = await registerAndLogin(baseUrl, {
      username: `gam_alpha_${runSuffix}`.slice(0, 24),
      email: `gam_alpha_${runSuffix}@studentos.test`,
      displayName: 'Alpha Student',
      visibility: 'public',
      leaderboardOptIn: true
    })
    const userB = await registerAndLogin(baseUrl, {
      username: `gam_beta_${runSuffix}`.slice(0, 24),
      email: `gam_beta_${runSuffix}@studentos.test`,
      displayName: 'Beta Student',
      visibility: 'public',
      leaderboardOptIn: true
    })
    const userPriv = await registerAndLogin(baseUrl, {
      username: `gam_priv_${runSuffix}`.slice(0, 24),
      email: `gam_priv_${runSuffix}@studentos.test`,
      displayName: 'Private Student',
      visibility: 'private',
      leaderboardOptIn: false
    })
    createdUserIds.push(userA.userId, userB.userId, userPriv.userId)
    testPass('Setup three isolated synthetic users (2 public, 1 private/opted-out)')

    // Group 2: XP Ledger Summary & Reversal Handling
    console.log('\n--- Group 2: XP Ledger, Reversals & Summaries ---')
    try {
      await XpLedger.create([
        {
          userId: userA.userId,
          sourceEventId: `test_gam_award1_${runSuffix}`,
          reason: 'habit_completion',
          xpDelta: 150
        },
        {
          userId: userA.userId,
          sourceEventId: `test_gam_award2_${runSuffix}`,
          reason: 'task_completion',
          xpDelta: 75
        },
        {
          userId: userA.userId,
          sourceEventId: `test_gam_rev2_${runSuffix}`,
          reason: 'task_reversal',
          xpDelta: -25
        }
      ])

      const xpRes = await apiCall(baseUrl, 'GET', '/api/xp/summary', { cookie: userA.cookie })
      assert.equal(xpRes.status, 200)
      assert.equal(xpRes.body.data.totalXp, 200)
      assert.equal(xpRes.body.data.dailyXp, 200)
      assert.equal(xpRes.body.data.weeklyXp, 200)
      assert.equal(xpRes.body.data.level, 2)
      assert.equal(xpRes.body.data.history.length, 3)
      testPass('GET /api/xp/summary aggregates awards and negative reversals accurately (200 XP -> Level 2)')
    } catch (err) {
      testFail('Group 2 XP Summary', err)
    }

    // Group 3: Achievements, Idempotency & Concurrent Unlocks
    console.log('\n--- Group 3: Achievements & Concurrent Unlock Protection ---')
    try {
      const today = getWeekDateBounds('Asia/Kolkata', 'monday').today
      const habit = await Habit.create({
        userId: userA.userId,
        title: 'Test Habit',
        habitType: 'boolean',
        scheduleType: 'daily',
        startDate: today,
        status: 'active'
      })
      await HabitLog.create({
        habitId: habit._id,
        userId: userA.userId,
        scheduledDate: today,
        completed: true,
        status: 'completed'
      })
      await Task.create({
        userId: userA.userId,
        title: 'Completed Task 1',
        scheduledDate: today,
        status: 'completed',
        completedAt: new Date()
      })

      const concurrentResults = await Promise.all([
        evaluateAndGetAchievements(userA.userId),
        evaluateAndGetAchievements(userA.userId),
        evaluateAndGetAchievements(userA.userId),
        evaluateAndGetAchievements(userA.userId),
        evaluateAndGetAchievements(userA.userId)
      ])
      assert.equal(concurrentResults.length, 5)

      const unlockDocs = await UserAchievement.find({ userId: userA.userId }).lean()
      assert.equal(unlockDocs.length, 2, `Expected 2 unlocked achievements, got ${unlockDocs.length}`)

      const ledgerBadges = await XpLedger.find({
        userId: userA.userId,
        reason: 'achievement_unlock'
      }).lean()
      assert.equal(ledgerBadges.length, 2, 'Concurrent evaluations must create exactly 2 XpLedger badge entries')

      const achRes = await apiCall(baseUrl, 'GET', '/api/achievements', { cookie: userA.cookie })
      assert.equal(achRes.status, 200)
      assert.equal(achRes.body.data.summary.unlockedCount, 2)
      assert.equal(achRes.body.data.summary.totalXpFromBadges, 100)
      testPass('Concurrent achievement unlocks are idempotent and award badge XP exactly once (+100 XP)')
    } catch (err) {
      testFail('Group 3 Achievements', err)
    }

    // Group 4: Friends Lifecycle, Privacy & Authorization
    console.log('\n--- Group 4: Friends Lifecycle, Search Privacy & Authorization ---')
    try {
      const searchPub = await apiCall(baseUrl, 'GET', '/api/friends/search?q=gam_beta', {
        cookie: userA.cookie
      })
      assert.equal(searchPub.status, 200)
      assert.ok(searchPub.body.data.users.some((u) => u.id === userB.userId))

      const searchPrivSub = await apiCall(baseUrl, 'GET', '/api/friends/search?q=gam_priv', {
        cookie: userA.cookie
      })
      assert.equal(searchPrivSub.status, 200)
      assert.equal(
        searchPrivSub.body.data.users.some((u) => u.id === userPriv.userId),
        false,
        'Private user must not appear in partial substring search'
      )
      testPass('Username search returns public users and hides private users from broad search')

      const selfReq = await apiCall(baseUrl, 'POST', '/api/friends/request', {
        cookie: userA.cookie,
        body: { addresseeId: userA.userId }
      })
      assert.equal(selfReq.status, 400)
      testPass('Rejects self-friendship (400)')

      const sendRes = await apiCall(baseUrl, 'POST', '/api/friends/request', {
        cookie: userA.cookie,
        body: { addresseeId: userB.userId }
      })
      assert.equal(sendRes.status, 201)
      const friendshipId = sendRes.body.data.friendshipId

      const dupRes = await apiCall(baseUrl, 'POST', '/api/friends/request', {
        cookie: userA.cookie,
        body: { addresseeId: userB.userId }
      })
      assert.equal(dupRes.status, 409)

      const forbiddenAccept = await apiCall(baseUrl, 'POST', `/api/friends/${friendshipId}/accept`, {
        cookie: userA.cookie
      })
      assert.equal(forbiddenAccept.status, 403)

      const outsiderAccept = await apiCall(baseUrl, 'POST', `/api/friends/${friendshipId}/accept`, {
        cookie: userPriv.cookie
      })
      assert.equal(outsiderAccept.status, 403)
      testPass('Prevents duplicate requests (409) and enforces cross-user authorization (403)')

      const acceptRes = await apiCall(baseUrl, 'POST', `/api/friends/${friendshipId}/accept`, {
        cookie: userB.cookie
      })
      assert.equal(acceptRes.status, 200)

      const listRes = await apiCall(baseUrl, 'GET', '/api/friends', { cookie: userA.cookie })
      assert.equal(listRes.status, 200)
      assert.equal(listRes.body.data.friends.length, 1)
      assert.equal(listRes.body.data.friends[0].email, undefined, 'Friend object must never expose email')
      testPass('Accepting request establishes friendship without leaking private email')

      const outRes = await apiCall(baseUrl, 'POST', '/api/friends/request', {
        cookie: userA.cookie,
        body: { username: userPriv.username }
      })
      assert.equal(outRes.status, 201)
      const cancelRes = await apiCall(
        baseUrl,
        'DELETE',
        `/api/friends/${outRes.body.data.friendshipId}/cancel`,
        { cookie: userA.cookie }
      )
      assert.equal(cancelRes.status, 200)
      testPass('Cancelling outgoing friend request deletes pending request cleanly')
    } catch (err) {
      testFail('Group 4 Friends', err)
    }

    // Group 5: Weekly Leaderboard, Tie-Breaking & Privacy
    console.log('\n--- Group 5: Weekly Leaderboard, Tie-Breaking & Privacy ---')
    try {
      await XpLedger.create({
        userId: userB.userId,
        sourceEventId: `test_gam_tie_${runSuffix}`,
        reason: 'habit_completion',
        xpDelta: 300
      })

      const lbFriends = await apiCall(baseUrl, 'GET', '/api/leaderboard?scope=friends', {
        cookie: userA.cookie
      })
      assert.equal(lbFriends.status, 200)
      assert.equal(lbFriends.body.data.entries.length, 2)
      assert.equal(lbFriends.body.data.entries[0].userId, userA.userId)
      assert.equal(lbFriends.body.data.entries[0].rank, 1)
      assert.equal(lbFriends.body.data.entries[1].userId, userB.userId)
      assert.equal(lbFriends.body.data.entries[1].rank, 2)
      assert.equal(lbFriends.body.data.currentUserRank, 1)
      assert.equal(lbFriends.body.data.entries[0].email, undefined)
      testPass('Friends leaderboard ranks deterministically on exact XP ties (username ascending)')

      const lbGlobal = await apiCall(baseUrl, 'GET', '/api/leaderboard?scope=global', {
        cookie: userA.cookie
      })
      assert.equal(lbGlobal.status, 200)
      assert.equal(
        lbGlobal.body.data.entries.some((e) => e.userId === userPriv.userId),
        false,
        'Private/opted-out user must not appear on global leaderboard'
      )
      testPass('Global leaderboard respects visibility and leaderboardOptIn privacy settings')

      const listA = await apiCall(baseUrl, 'GET', '/api/friends', { cookie: userA.cookie })
      const fId = listA.body.data.friends[0].friendshipId
      const delRes = await apiCall(baseUrl, 'DELETE', `/api/friends/${fId}`, { cookie: userA.cookie })
      assert.equal(delRes.status, 200)
      testPass('Removing accepted friend succeeds (200)')
    } catch (err) {
      testFail('Group 5 Leaderboard', err)
    }
  } finally {
    await new Promise((resolve) => server.close(resolve))
    if (createdUserIds.length > 0) {
      await Promise.all([
        XpLedger.deleteMany({ userId: { $in: createdUserIds } }),
        UserAchievement.deleteMany({ userId: { $in: createdUserIds } }),
        Friendship.deleteMany({
          $or: [{ requesterId: { $in: createdUserIds } }, { addresseeId: { $in: createdUserIds } }]
        }),
        ActivityEvent.deleteMany({ userId: { $in: createdUserIds } }),
        FocusSession.deleteMany({ userId: { $in: createdUserIds } }),
        HabitLog.deleteMany({ userId: { $in: createdUserIds } }),
        Habit.deleteMany({ userId: { $in: createdUserIds } }),
        Task.deleteMany({ userId: { $in: createdUserIds } }),
        User.deleteMany({ _id: { $in: createdUserIds } })
      ])
    }
    await disconnectDB()
  }

  console.log(`\n========================================`)
  console.log(`GAMIFICATION TEST SUMMARY: ${passed}/${passed + failed} passed (${failed} failed)`)
  console.log(`========================================`)
  if (failed > 0) process.exit(1)
}

run().catch((err) => {
  console.error('❌ Unhandled test error:', err)
  process.exit(1)
})

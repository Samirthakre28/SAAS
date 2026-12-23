/**
 * EUPRESIA — Milestone 3: Focus, Productivity Score & Yearly Heatmap Integration Tests
 *
 * Exercises real Express routes, auth middleware, MongoDB persistence,
 * server-side focus duration anti-cheat, +1 XP/5m & 60 XP daily cap,
 * Productivity Score formula + dynamic weight redistribution, and Yearly Heatmap.
 */

import http from 'node:http'
import app from '../app.js'
import { connectDB, disconnectDB } from '../config/db.js'
import { ActivityEvent, FocusSession, Habit, HabitLog, Task, User, XpLedger } from '../models/index.js'
import { computeWeightedProductivityScore } from '../services/analytics.service.js'
import { getTodayLocalDate } from '../utils/date.js'
import { assertSafeTestEnvironment, createTestUserSession } from './testAuthHelper.js'

let total = 0
let passed = 0
let failed = 0

const assert = (condition, label) => {
  total++
  if (condition) {
    passed++
    console.log(`  ✅ PASS: ${label}`)
  } else {
    failed++
    console.error(`  ❌ FAIL: ${label}`)
  }
}

const extractCookie = (res) => {
  const cookies = res.headers.getSetCookie ? res.headers.getSetCookie() : []
  const match = cookies.find((c) => c.startsWith('student_os_token='))
  return match ? match.split(';')[0] : ''
}

const run = async () => {
  console.log('🧪 Starting Tracking Engine Integration Tests...\n')

  // -------------------------------------------------------------
  // GROUP 1: PURE FORMULA & WEIGHT REDISTRIBUTION
  // -------------------------------------------------------------
  console.log('--- Group 1: Productivity Score Formula & Dynamic Redistribution ---')

  const fullScore = computeWeightedProductivityScore({
    habitCompleted: 4,
    habitEligible: 5, // H = 80
    taskCompleted: 1,
    taskEligible: 2, // T = 50
    focusMinutes: 200,
    focusTargetMinutes: 200, // F = 100
    focusSessionsCount: 4
  })
  assert(
    fullScore.score === 75 && fullScore.redistributed === false,
    'Standard formula 0.50(80) + 0.30(50) + 0.20(100) = 75'
  )

  const habitsOnly = computeWeightedProductivityScore({
    habitCompleted: 3,
    habitEligible: 3, // H = 100
    taskCompleted: 0,
    taskEligible: 0, // T = empty
    focusMinutes: 0,
    focusTargetMinutes: 200,
    focusSessionsCount: 0 // F = empty
  })
  assert(
    habitsOnly.score === 100 && habitsOnly.redistributed === true,
    'Redistributes weight to 100% Habits when Tasks and Focus are empty'
  )

  const habitsAndTasks = computeWeightedProductivityScore({
    habitCompleted: 2,
    habitEligible: 2, // H = 100
    taskCompleted: 1,
    taskEligible: 2, // T = 50
    focusMinutes: 0,
    focusTargetMinutes: 200,
    focusSessionsCount: 0 // F = empty
  })
  assert(
    habitsAndTasks.score === 81 && habitsAndTasks.redistributed === true,
    'Redistributes Focus 20% proportionally across Habits (62.5%) & Tasks (37.5%) -> 81'
  )

  const allEmpty = computeWeightedProductivityScore({
    habitCompleted: 0,
    habitEligible: 0,
    taskCompleted: 0,
    taskEligible: 0,
    focusMinutes: 0,
    focusTargetMinutes: 200,
    focusSessionsCount: 0
  })
  assert(allEmpty.score === 0 && allEmpty.isEmpty === true, 'All empty components returns score 0')

  // -------------------------------------------------------------
  // LIVE HTTP + MONGODB TESTS
  // -------------------------------------------------------------
  assertSafeTestEnvironment()
  const conn = await connectDB()
  if (!conn) {
    console.error('MongoDB unavailable.')
    process.exit(1)
  }

  const server = http.createServer(app)
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve))
  const { port } = server.address()
  const baseUrl = `http://127.0.0.1:${port}`

  const suffix = Date.now().toString(36)
  const userAEmail = `trk_a_${suffix}@example.test`
  const userAName = `trk_a_${suffix}`
  const userBEmail = `trk_b_${suffix}@example.test`
  const userBName = `trk_b_${suffix}`
  const password = `TrackPass!${suffix}`

  const today = getTodayLocalDate('Asia/Kolkata')
  const currentYear = Number(today.slice(0, 4))

  let userAId = null
  let userBId = null

  try {
    const sessionA = await createTestUserSession({
      displayName: 'Track User A',
      username: userAName,
      email: userAEmail
    })
    const cookieA = sessionA.cookie
    userAId = sessionA.id

    const sessionB = await createTestUserSession({
      displayName: 'Track User B',
      username: userBName,
      email: userBEmail
    })
    const cookieB = sessionB.cookie
    userBId = sessionB.id

    assert(Boolean(userAId && cookieA && userBId && cookieB), 'Setup two isolated synthetic users')

    // Group 2: Focus Session Start, Anti-Cheat, Complete, Cancel & Cap
    console.log('\n--- Group 2: Focus Timer & Anti-Cheat ---')

    const startRes = await fetch(`${baseUrl}/api/focus/start`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Cookie: cookieA },
      body: JSON.stringify({ label: 'OS Lab', mode: 'pomodoro_25', targetMinutes: 25 })
    })
    const startJson = await startRes.json()
    const sessionId1 = startJson?.data?.session?.id
    assert(
      startRes.status === 201 && startJson.data.session.status === 'in_progress',
      'Starts persisted focus session (201)'
    )

    // Manipulated duration exceeding elapsed time
    const fakeDurRes = await fetch(`${baseUrl}/api/focus/${sessionId1}/complete`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Cookie: cookieA },
      body: JSON.stringify({ elapsedSeconds: 1500 })
    })
    assert(fakeDurRes.status === 400, 'Rejects manipulated duration exceeding server elapsed time (400)')

    // Under 3 minutes rejected
    const tooShortRes = await fetch(`${baseUrl}/api/focus/${sessionId1}/complete`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Cookie: cookieA },
      body: JSON.stringify({ elapsedSeconds: 30 })
    })
    assert(tooShortRes.status === 400, 'Rejects focus session under 3 minutes (400)')

    // Server-persisted pause & resume: paused time must NOT count as active focus time
    const pauseRes = await fetch(`${baseUrl}/api/focus/${sessionId1}/pause`, {
      method: 'POST',
      headers: { Cookie: cookieA }
    })
    const pauseJson = await pauseRes.json()
    assert(
      pauseRes.status === 200 && pauseJson.data?.session?.isPaused === true && Boolean(pauseJson.data?.session?.pausedAt),
      'Pauses active focus session on server (200)'
    )

    // Simulate 10 minutes spent paused
    await FocusSession.updateOne(
      { _id: sessionId1 },
      {
        $set: {
          startedAt: new Date(Date.now() - 10 * 60 * 1000),
          pausedAt: new Date(Date.now() - 10 * 60 * 1000)
        }
      }
    )
    const resumeRes = await fetch(`${baseUrl}/api/focus/${sessionId1}/resume`, {
      method: 'POST',
      headers: { Cookie: cookieA }
    })
    const resumeJson = await resumeRes.json()
    assert(
      resumeRes.status === 200 &&
        resumeJson.data?.session?.isPaused === false &&
        resumeJson.data?.session?.totalPausedSeconds >= 595 &&
        resumeJson.data?.session?.elapsedActiveSeconds < 30,
      'Resumes focus session and excludes paused span from active elapsed time'
    )

    // Backdate startedAt by 25 minutes (and reset totalPausedSeconds) to simulate real 25-minute active session
    await FocusSession.updateOne(
      { _id: sessionId1 },
      { $set: { startedAt: new Date(Date.now() - 25 * 60 * 1000), totalPausedSeconds: 0 } }
    )

    // Concurrent completion test (Promise.all) -> only one awards +5 XP
    const [fc1, fc2] = await Promise.all([
      fetch(`${baseUrl}/api/focus/${sessionId1}/complete`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Cookie: cookieA },
        body: JSON.stringify({ elapsedSeconds: 1500 })
      }),
      fetch(`${baseUrl}/api/focus/${sessionId1}/complete`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Cookie: cookieA },
        body: JSON.stringify({ elapsedSeconds: 1500 })
      })
    ])
    const fc1Json = await fc1.json()
    const fc2Json = await fc2.json()
    const focusEvCount = await ActivityEvent.countDocuments({
      userId: userAId,
      eventType: 'focus_completed',
      sourceId: sessionId1
    })
    assert(
      fc1.status === 200 &&
        fc2.status === 200 &&
        fc1Json.data.xpDelta + fc2Json.data.xpDelta === 5 &&
        focusEvCount === 1,
      'Concurrent completions award +5 XP once and create 1 ActivityEvent'
    )

    // Cancel flow
    const cancelStart = await fetch(`${baseUrl}/api/focus/start`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Cookie: cookieA },
      body: JSON.stringify({ label: 'Short Block', mode: 'pomodoro_25', targetMinutes: 25 })
    })
    const cancelSessionId = (await cancelStart.json())?.data?.session?.id
    const cancelRes = await fetch(`${baseUrl}/api/focus/${cancelSessionId}/cancel`, {
      method: 'POST',
      headers: { Cookie: cookieA }
    })
    const completeCancelled = await fetch(`${baseUrl}/api/focus/${cancelSessionId}/complete`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Cookie: cookieA },
      body: JSON.stringify({})
    })
    assert(
      cancelRes.status === 200 && completeCancelled.status === 400,
      'Cancels session cleanly and blocks completing discarded session'
    )

    // Daily XP Cap test (60 XP/day): insert 58 XP prior today, then complete 25m (5 raw XP -> capped to 2 XP)
    await XpLedger.create({
      userId: userAId,
      sourceEventId: `cap_seed_${suffix}`,
      reason: 'focus_block',
      xpDelta: 53,
      isReversed: false,
      metadata: { localDate: today }
    })
    const capStart = await fetch(`${baseUrl}/api/focus/start`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Cookie: cookieA },
      body: JSON.stringify({ label: 'Cap Test Block', mode: 'pomodoro_25', targetMinutes: 25 })
    })
    const capSessionId = (await capStart.json())?.data?.session?.id
    await FocusSession.updateOne(
      { _id: capSessionId },
      { $set: { startedAt: new Date(Date.now() - 25 * 60 * 1000) } }
    )
    const capComplete = await fetch(`${baseUrl}/api/focus/${capSessionId}/complete`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Cookie: cookieA },
      body: JSON.stringify({ elapsedSeconds: 1500 })
    })
    const capCompleteJson = await capComplete.json()
    assert(
      capComplete.status === 200 && capCompleteJson.data.xpDelta === 2,
      'Enforces 60 XP/day focus XP cap (53 + 5 = 58 prior -> awards remaining 2 XP)'
    )

    // Cross-user focus isolation
    const crossFocus = await fetch(`${baseUrl}/api/focus/${sessionId1}/cancel`, {
      method: 'POST',
      headers: { Cookie: cookieB }
    })
    assert(crossFocus.status === 404, 'Prevents cross-user focus session access (404)')

    // Focus history & stats
    const focusStatsRes = await fetch(`${baseUrl}/api/focus/stats`, { headers: { Cookie: cookieA } })
    const focusStatsJson = await focusStatsRes.json()
    assert(
      focusStatsRes.status === 200 &&
        focusStatsJson.data.todayMinutes === 50 &&
        focusStatsJson.data.todaySessionsCount === 2 &&
        focusStatsJson.data.todayXpEarned === 60,
      'GET /api/focus/stats returns 50m, 2 sessions, and 60 XP earned today'
    )

    // Group 3: Live Productivity Score & Yearly Heatmap
    console.log('\n--- Group 3: Live Productivity Score & Yearly Heatmap ---')

    // Add 1 completed habit + 1 completed task for today
    const habRes = await fetch(`${baseUrl}/api/habits`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Cookie: cookieA },
      body: JSON.stringify({ title: 'Live Score Habit', startDate: today })
    })
    const habId = (await habRes.json())?.data?.habit?.id
    await fetch(`${baseUrl}/api/habits/${habId}/checkin`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Cookie: cookieA },
      body: JSON.stringify({ scheduledDate: today })
    })

    const tskRes = await fetch(`${baseUrl}/api/tasks`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Cookie: cookieA },
      body: JSON.stringify({ title: 'Live Score Task', scheduledDate: today, category: 'study' })
    })
    const tskId = (await tskRes.json())?.data?.task?.id
    await fetch(`${baseUrl}/api/tasks/${tskId}/complete`, {
      method: 'POST',
      headers: { Cookie: cookieA }
    })

    // Expected today score: H=100 (0.50*100=50) + T=100 (0.30*100=30) + F=25 (50/200=25%, 0.20*25=5) = 85
    const scoreRes = await fetch(`${baseUrl}/api/analytics/score?date=${today}`, {
      headers: { Cookie: cookieA }
    })
    const scoreJson = await scoreRes.json()
    assert(
      scoreRes.status === 200 &&
        scoreJson.data.score === 85 &&
        scoreJson.data.components.habits.score === 100 &&
        scoreJson.data.components.tasks.score === 100 &&
        scoreJson.data.components.focus.score === 25,
      'GET /api/analytics/score computes exact 0.50H + 0.30T + 0.20F = 85'
    )

    const summaryRes = await fetch(`${baseUrl}/api/analytics/summary?range=7d`, {
      headers: { Cookie: cookieA }
    })
    const summaryJson = await summaryRes.json()
    assert(
      summaryRes.status === 200 &&
        summaryJson.data.chartData.length === 7 &&
        summaryJson.data.domainBreakdown.length === 1 &&
        summaryJson.data.today?.score === 85 &&
        summaryJson.data.today?.components?.habits?.score === 100 &&
        summaryJson.data.today?.components?.tasks?.score === 100 &&
        summaryJson.data.today?.components?.focus?.score === 25 &&
        summaryJson.data.today?.components?.focus?.targetMinutes === 200,
      'GET /api/analytics/summary returns 7-day chartData, domainBreakdown, and exact today breakdown matching /api/analytics/score'
    )

    // Heatmap for User A (1 active day today: 1 habit, 1 task, 2 focus = 4 actions, 50m focus)
    const heatARes = await fetch(`${baseUrl}/api/activity/heatmap?year=${currentYear}`, {
      headers: { Cookie: cookieA }
    })
    const heatAJson = await heatARes.json()
    const todayCell = heatAJson?.data?.days?.find((d) => d.date === today)
    assert(
      heatARes.status === 200 &&
        heatAJson.data.summary.activeDaysCount === 1 &&
        todayCell?.completedHabits === 1 &&
        todayCell?.completedTasks === 1 &&
        todayCell?.completedFocus === 2 &&
        todayCell?.focusMinutes === 50,
      'GET /api/activity/heatmap aggregates ActivityEvents & FocusMinutes for today accurately'
    )

    // Heatmap empty state for User B
    const heatBRes = await fetch(`${baseUrl}/api/activity/heatmap?year=${currentYear}`, {
      headers: { Cookie: cookieB }
    })
    const heatBJson = await heatBRes.json()
    assert(
      heatBRes.status === 200 && heatBJson.data.summary.activeDaysCount === 0,
      'New user (User B) receives clean empty heatmap (activeDaysCount=0)'
    )
  } finally {
    const userIdsToDelete = [userAId, userBId].filter(Boolean)
    if (userIdsToDelete.length > 0) {
      await ActivityEvent.deleteMany({ userId: { $in: userIdsToDelete } })
      await XpLedger.deleteMany({ userId: { $in: userIdsToDelete } })
      await FocusSession.deleteMany({ userId: { $in: userIdsToDelete } })
      await HabitLog.deleteMany({ userId: { $in: userIdsToDelete } })
      await Habit.deleteMany({ userId: { $in: userIdsToDelete } })
      await Task.deleteMany({ userId: { $in: userIdsToDelete } })
      await User.deleteMany({ _id: { $in: userIdsToDelete } })
    }
    await new Promise((resolve) => server.close(resolve))
    await disconnectDB()
  }

  console.log('\n========================================')
  console.log(`TRACKING ENGINE TEST SUMMARY: ${passed}/${total} passed (${failed} failed)`)
  console.log('========================================\n')

  if (failed > 0) process.exit(1)
}

run().catch((err) => {
  console.error('Fatal Tracking Engine test error:', err)
  process.exit(1)
})

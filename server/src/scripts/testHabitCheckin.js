/**
 * Student OS — Phase 3 Step 4: Habit Check-in, Undo, Streak & XP Integration Tests
 *
 * Exercises real Express routes, auth middleware, validators, services,
 * concurrency (Promise.all), XP/ActivityEvent synchronization, and live MongoDB.
 * Cleans up only synthetic test data created by this run.
 */

import http from 'node:http'
import app from '../app.js'
import { connectDB, disconnectDB } from '../config/db.js'
import { ActivityEvent, Habit, HabitLog, User, XpLedger } from '../models/index.js'
import { addDaysToDateString, getTodayLocalDate, getYesterdayLocalDate } from '../utils/date.js'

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

const getNetXpForHabitDate = async (userId, habitId, scheduledDate) => {
  const entries = await XpLedger.find({
    userId,
    'metadata.habitId': habitId,
    'metadata.scheduledDate': scheduledDate
  }).lean()
  return entries.reduce((sum, e) => sum + e.xpDelta, 0)
}

const run = async () => {
  console.log('🧪 Starting Habit Check-in, Undo, Streak & XP Integration Tests...\n')

  const conn = await connectDB()
  if (!conn) {
    console.error('MongoDB unavailable. Cannot run check-in integration tests.')
    process.exit(1)
  }

  const server = http.createServer(app)
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve))
  const { port } = server.address()
  const baseUrl = `http://127.0.0.1:${port}`

  const suffix = Date.now().toString(36)
  const userAEmail = `chk_a_${suffix}@example.test`
  const userAName = `chk_a_${suffix}`
  const userBEmail = `chk_b_${suffix}@example.test`
  const userBName = `chk_b_${suffix}`
  const password = `CheckPass!${suffix}`

  const today = getTodayLocalDate('Asia/Kolkata')
  const yesterday = getYesterdayLocalDate('Asia/Kolkata')
  const tenDaysAgo = addDaysToDateString(today, -10)
  const twoDaysAgo = addDaysToDateString(today, -2)
  const tomorrow = addDaysToDateString(today, 1)

  let userAId = null
  let userBId = null

  try {
    // Setup two users
    const regA = await fetch(`${baseUrl}/api/auth/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        displayName: 'Checkin User A',
        username: userAName,
        email: userAEmail,
        password
      })
    })
    const regAJson = await regA.json()
    const cookieA = extractCookie(regA)
    userAId = regAJson?.data?.user?.id

    const regB = await fetch(`${baseUrl}/api/auth/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        displayName: 'Checkin User B',
        username: userBName,
        email: userBEmail,
        password
      })
    })
    const regBJson = await regB.json()
    const cookieB = extractCookie(regB)
    userBId = regBJson?.data?.user?.id

    assert(Boolean(userAId && cookieA && userBId && cookieB), 'Setup two isolated synthetic users')

    // Create Boolean Habit (daily, started 10 days ago)
    const boolRes = await fetch(`${baseUrl}/api/habits`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Cookie: cookieA },
      body: JSON.stringify({
        title: 'Daily Boolean Check',
        category: 'study',
        scheduleType: 'daily',
        targetUnit: 'boolean',
        targetValue: 1,
        startDate: tenDaysAgo
      })
    })
    const boolHabitId = (await boolRes.json())?.data?.habit?.id

    // Create Measurable Habit (daily, target 30 pages)
    const measRes = await fetch(`${baseUrl}/api/habits`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Cookie: cookieA },
      body: JSON.stringify({
        title: 'Read 30 Pages',
        category: 'skills',
        scheduleType: 'daily',
        targetUnit: 'pages',
        targetValue: 30,
        startDate: tenDaysAgo
      })
    })
    const measHabitId = (await measRes.json())?.data?.habit?.id

    // Create Custom Weekly Habit NOT scheduled today (pick a weekday != today's weekday)
    const todayDow = new Date(`${today}T00:00:00.000Z`).getUTCDay()
    const unscheduledDow = (todayDow + 1) % 7
    const unschedRes = await fetch(`${baseUrl}/api/habits`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Cookie: cookieA },
      body: JSON.stringify({
        title: 'Other Weekday Habit',
        category: 'fitness',
        scheduleType: 'custom_weekly',
        selectedWeekdays: [unscheduledDow],
        startDate: tenDaysAgo
      })
    })
    const unschedHabitId = (await unschedRes.json())?.data?.habit?.id

    // 1. Boolean completion
    const c1 = await fetch(`${baseUrl}/api/habits/${boolHabitId}/checkin`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Cookie: cookieA },
      body: JSON.stringify({ scheduledDate: today })
    })
    const c1Json = await c1.json()
    const ev1Count = await ActivityEvent.countDocuments({
      userId: userAId,
      eventType: 'habit_completed',
      sourceId: `${boolHabitId}_${today}`
    })
    const netXp1 = await getNetXpForHabitDate(userAId, boolHabitId, today)
    assert(
      c1.status === 200 &&
        c1Json.data.log.status === 'completed' &&
        c1Json.data.xpDelta === 10 &&
        ev1Count === 1 &&
        netXp1 === 10,
      'Boolean completion creates HabitLog, ActivityEvent, and awards +10 XP'
    )

    // 2. Duplicate identical boolean completion (idempotent)
    const c2 = await fetch(`${baseUrl}/api/habits/${boolHabitId}/checkin`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Cookie: cookieA },
      body: JSON.stringify({ scheduledDate: today })
    })
    const c2Json = await c2.json()
    const logCountDup = await HabitLog.countDocuments({ habitId: boolHabitId, scheduledDate: today })
    const netXp2 = await getNetXpForHabitDate(userAId, boolHabitId, today)
    assert(
      c2.status === 200 && c2Json.data.xpDelta === 0 && logCountDup === 1 && netXp2 === 10,
      'Repeated boolean completion is idempotent (0 extra XP, 1 HabitLog)'
    )

    // 3. Undo boolean completion
    const u1 = await fetch(`${baseUrl}/api/habits/${boolHabitId}/checkin?scheduledDate=${today}`, {
      method: 'DELETE',
      headers: { Cookie: cookieA }
    })
    const u1Json = await u1.json()
    const evAfterUndo = await ActivityEvent.countDocuments({
      userId: userAId,
      eventType: 'habit_completed',
      sourceId: `${boolHabitId}_${today}`
    })
    const netXpUndo = await getNetXpForHabitDate(userAId, boolHabitId, today)
    assert(
      u1.status === 200 &&
        u1Json.data.log.status === 'pending' &&
        u1Json.data.log.actualValue === 0 &&
        u1Json.data.xpDelta === -10 &&
        evAfterUndo === 0 &&
        netXpUndo === 0,
      'Undo resets HabitLog to pending/0, removes ActivityEvent, and reverses -10 XP'
    )

    // 4. Re-completion after undo
    const rc1 = await fetch(`${baseUrl}/api/habits/${boolHabitId}/checkin`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Cookie: cookieA },
      body: JSON.stringify({ scheduledDate: today })
    })
    const rc1Json = await rc1.json()
    const evAfterRecomp = await ActivityEvent.countDocuments({
      userId: userAId,
      eventType: 'habit_completed',
      sourceId: `${boolHabitId}_${today}`
    })
    const netXpRecomp = await getNetXpForHabitDate(userAId, boolHabitId, today)
    assert(
      rc1.status === 200 &&
        rc1Json.data.log.status === 'completed' &&
        rc1Json.data.xpDelta === 10 &&
        evAfterRecomp === 1 &&
        netXpRecomp === 10,
      'Re-completion succeeds cleanly, recreates ActivityEvent, and awards +10 XP'
    )

    // 5. Measurable partial progress (10 / 30 -> pending, 0 XP)
    const m1 = await fetch(`${baseUrl}/api/habits/${measHabitId}/checkin`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Cookie: cookieA },
      body: JSON.stringify({ scheduledDate: today, actualValue: 10 })
    })
    const m1Json = await m1.json()
    const m1NetXp = await getNetXpForHabitDate(userAId, measHabitId, today)
    assert(
      m1.status === 200 &&
        m1Json.data.log.status === 'pending' &&
        m1Json.data.log.actualValue === 10 &&
        m1Json.data.xpDelta === 0 &&
        m1NetXp === 0,
      'Measurable partial progress stays pending with 0 XP'
    )

    // 6. Edit measurable progress to >= target (35 / 30 -> completed, +10 XP)
    const m2 = await fetch(`${baseUrl}/api/habits/${measHabitId}/checkin`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json', Cookie: cookieA },
      body: JSON.stringify({ scheduledDate: today, actualValue: 35 })
    })
    const m2Json = await m2.json()
    const m2NetXp = await getNetXpForHabitDate(userAId, measHabitId, today)
    assert(
      m2.status === 200 &&
        m2Json.data.log.status === 'completed' &&
        m2Json.data.xpDelta === 10 &&
        m2NetXp === 10,
      'Editing measurable progress >= target transitions to completed and awards +10 XP'
    )

    // 7. Edit completed measurable value without changing status (45 / 30 -> 0 extra XP)
    const m3 = await fetch(`${baseUrl}/api/habits/${measHabitId}/checkin`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json', Cookie: cookieA },
      body: JSON.stringify({ scheduledDate: today, actualValue: 45, note: 'Extra reading' })
    })
    const m3Json = await m3.json()
    const m3NetXp = await getNetXpForHabitDate(userAId, measHabitId, today)
    assert(
      m3.status === 200 &&
        m3Json.data.log.status === 'completed' &&
        m3Json.data.log.actualValue === 45 &&
        m3Json.data.xpDelta === 0 &&
        m3NetXp === 10,
      'Editing completed measurable value awards 0 additional XP'
    )

    // 8. Edit completed measurable value down below target (0 / 30 -> pending, -10 XP)
    const m4 = await fetch(`${baseUrl}/api/habits/${measHabitId}/checkin`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json', Cookie: cookieA },
      body: JSON.stringify({ scheduledDate: today, actualValue: 0 })
    })
    const m4Json = await m4.json()
    const m4NetXp = await getNetXpForHabitDate(userAId, measHabitId, today)
    assert(
      m4.status === 200 &&
        m4Json.data.log.status === 'pending' &&
        m4Json.data.log.actualValue === 0 &&
        m4Json.data.xpDelta === -10 &&
        m4NetXp === 0,
      'Lowering measurable value to 0 transitions back to pending and reverses -10 XP'
    )

    // 9. Concurrent completion requests on yesterday
    const [conc1, conc2] = await Promise.all([
      fetch(`${baseUrl}/api/habits/${boolHabitId}/checkin`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Cookie: cookieA },
        body: JSON.stringify({ scheduledDate: yesterday })
      }),
      fetch(`${baseUrl}/api/habits/${boolHabitId}/checkin`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Cookie: cookieA },
        body: JSON.stringify({ scheduledDate: yesterday })
      })
    ])
    const conc1Json = await conc1.json()
    const conc2Json = await conc2.json()
    const concNetXp = await getNetXpForHabitDate(userAId, boolHabitId, yesterday)
    const concLogsCount = await HabitLog.countDocuments({ habitId: boolHabitId, scheduledDate: yesterday })
    assert(
      conc1.status === 200 &&
        conc2.status === 200 &&
        conc1Json.data.xpDelta + conc2Json.data.xpDelta === 10 &&
        concNetXp === 10 &&
        concLogsCount === 1,
      'Concurrent check-ins produce 1 HabitLog and award +10 XP exactly once'
    )

    // 10. Concurrent undo requests on yesterday
    const [uConc1, uConc2] = await Promise.all([
      fetch(`${baseUrl}/api/habits/${boolHabitId}/checkin?scheduledDate=${yesterday}`, {
        method: 'DELETE',
        headers: { Cookie: cookieA }
      }),
      fetch(`${baseUrl}/api/habits/${boolHabitId}/checkin?scheduledDate=${yesterday}`, {
        method: 'DELETE',
        headers: { Cookie: cookieA }
      })
    ])
    const uConc1Json = await uConc1.json()
    const uConc2Json = await uConc2.json()
    const uConcNetXp = await getNetXpForHabitDate(userAId, boolHabitId, yesterday)
    assert(
      uConc1.status === 200 &&
        uConc2.status === 200 &&
        uConc1Json.data.xpDelta + uConc2Json.data.xpDelta === -10 &&
        uConcNetXp === 0,
      'Concurrent undos reverse XP exactly once (net XP = 0)'
    )

    // 11. Streak, logs & stats endpoints
    // Re-complete yesterday on boolHabitId so boolHabitId has yesterday + today = 2-day streak!
    await fetch(`${baseUrl}/api/habits/${boolHabitId}/checkin`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Cookie: cookieA },
      body: JSON.stringify({ scheduledDate: yesterday })
    })
    const statsRes = await fetch(`${baseUrl}/api/habits/${boolHabitId}/stats`, {
      headers: { Cookie: cookieA }
    })
    const statsJson = await statsRes.json()
    const logsRes = await fetch(`${baseUrl}/api/habits/${boolHabitId}/logs`, {
      headers: { Cookie: cookieA }
    })
    const logsJson = await logsRes.json()
    assert(
      statsRes.status === 200 &&
        statsJson.data.currentStreak === 2 &&
        statsJson.data.longestStreak === 2 &&
        statsJson.data.totalCompletedScheduledDays === 2 &&
        logsRes.status === 200 &&
        logsJson.data.logs.length === 2,
      'GET /stats and GET /logs return accurate streaks (2) and log history'
    )

    // 12. Invalid dates & unscheduled weekday rejection
    const futureRes = await fetch(`${baseUrl}/api/habits/${boolHabitId}/checkin`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Cookie: cookieA },
      body: JSON.stringify({ scheduledDate: tomorrow })
    })
    const oldBackfillRes = await fetch(`${baseUrl}/api/habits/${boolHabitId}/checkin`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Cookie: cookieA },
      body: JSON.stringify({ scheduledDate: twoDaysAgo })
    })
    const unschedCheckRes = await fetch(`${baseUrl}/api/habits/${unschedHabitId}/checkin`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Cookie: cookieA },
      body: JSON.stringify({ scheduledDate: today })
    })
    assert(
      futureRes.status === 400 && oldBackfillRes.status === 400 && unschedCheckRes.status === 400,
      'Rejects future date, >1 day backfill, and unscheduled weekday (400)'
    )

    // 13. Cross-user ownership isolation
    const crossCheckin = await fetch(`${baseUrl}/api/habits/${boolHabitId}/checkin`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Cookie: cookieB },
      body: JSON.stringify({ scheduledDate: today })
    })
    const crossStats = await fetch(`${baseUrl}/api/habits/${boolHabitId}/stats`, {
      headers: { Cookie: cookieB }
    })
    assert(crossCheckin.status === 404 && crossStats.status === 404, 'Rejects cross-user check-in and stats (404)')

    // 14. Paused and archived habit rejection
    await fetch(`${baseUrl}/api/habits/${measHabitId}/pause`, {
      method: 'POST',
      headers: { Cookie: cookieA }
    })
    const pausedCheck = await fetch(`${baseUrl}/api/habits/${measHabitId}/checkin`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Cookie: cookieA },
      body: JSON.stringify({ scheduledDate: today, actualValue: 30 })
    })
    await fetch(`${baseUrl}/api/habits/${measHabitId}/archive`, {
      method: 'POST',
      headers: { Cookie: cookieA }
    })
    const archivedCheck = await fetch(`${baseUrl}/api/habits/${measHabitId}/checkin`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Cookie: cookieA },
      body: JSON.stringify({ scheduledDate: today, actualValue: 30 })
    })
    assert(pausedCheck.status === 400 && archivedCheck.status === 400, 'Rejects check-ins on paused and archived habits (400)')

    // 15. Unexpected client-supplied fields rejected
    const tamperedBody = await fetch(`${baseUrl}/api/habits/${boolHabitId}/checkin`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Cookie: cookieA },
      body: JSON.stringify({ scheduledDate: today, xpDelta: 9999 })
    })
    assert(tamperedBody.status === 400, 'Rejects client-supplied XP/tampered fields (400)')
  } finally {
    const userIdsToDelete = [userAId, userBId].filter(Boolean)
    if (userIdsToDelete.length > 0) {
      await ActivityEvent.deleteMany({ userId: { $in: userIdsToDelete } })
      await XpLedger.deleteMany({ userId: { $in: userIdsToDelete } })
      await HabitLog.deleteMany({ userId: { $in: userIdsToDelete } })
      await Habit.deleteMany({ userId: { $in: userIdsToDelete } })
      await User.deleteMany({ _id: { $in: userIdsToDelete } })
    }
    await new Promise((resolve) => server.close(resolve))
    await disconnectDB()
  }

  console.log('\n========================================')
  console.log(`CHECK-IN TEST SUMMARY: ${passed}/${total} passed (${failed} failed)`)
  console.log('========================================\n')

  if (failed > 0) process.exit(1)
}

run().catch((err) => {
  console.error('Fatal Habit Check-in test error:', err)
  process.exit(1)
})

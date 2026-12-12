/**
 * Student OS — Milestone 2: Task Management & XP Integration Tests
 *
 * Exercises real Express routes, auth middleware, validators, services,
 * concurrency (Promise.all), +5 XP / ActivityEvent sync, overdue stats,
 * and cross-user isolation against live local MongoDB.
 */

import http from 'node:http'
import app from '../app.js'
import { connectDB, disconnectDB } from '../config/db.js'
import { ActivityEvent, Habit, Task, User, XpLedger } from '../models/index.js'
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

const getNetTaskXp = async (userId, taskId) => {
  const entries = await XpLedger.find({
    userId,
    'metadata.taskId': taskId
  }).lean()
  return entries.reduce((sum, e) => sum + e.xpDelta, 0)
}

const run = async () => {
  console.log('🧪 Starting Task Management & XP Integration Tests...\n')

  const conn = await connectDB()
  if (!conn) {
    console.error('MongoDB unavailable. Cannot run Task integration tests.')
    process.exit(1)
  }

  const server = http.createServer(app)
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve))
  const { port } = server.address()
  const baseUrl = `http://127.0.0.1:${port}`

  const suffix = Date.now().toString(36)
  const userAEmail = `tsk_a_${suffix}@example.test`
  const userAName = `tsk_a_${suffix}`
  const userBEmail = `tsk_b_${suffix}@example.test`
  const userBName = `tsk_b_${suffix}`
  const password = `TaskPass!${suffix}`

  const today = getTodayLocalDate('Asia/Kolkata')
  const yesterday = getYesterdayLocalDate('Asia/Kolkata')
  const tomorrow = addDaysToDateString(today, 1)

  let userAId = null
  let userBId = null

  try {
    // Setup two users
    const regA = await fetch(`${baseUrl}/api/auth/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        displayName: 'Task User A',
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
        displayName: 'Task User B',
        username: userBName,
        email: userBEmail,
        password
      })
    })
    const regBJson = await regB.json()
    const cookieB = extractCookie(regB)
    userBId = regBJson?.data?.user?.id

    assert(Boolean(userAId && cookieA && userBId && cookieB), 'Setup two isolated synthetic users')

    // Create a habit for User A and one for User B to test optional habitId linking
    const habARes = await fetch(`${baseUrl}/api/habits`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Cookie: cookieA },
      body: JSON.stringify({ title: 'Study Habit A', startDate: yesterday })
    })
    const habitAId = (await habARes.json())?.data?.habit?.id

    const habBRes = await fetch(`${baseUrl}/api/habits`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Cookie: cookieB },
      body: JSON.stringify({ title: 'Study Habit B', startDate: yesterday })
    })
    const habitBId = (await habBRes.json())?.data?.habit?.id

    // 1. Unauthenticated rejection
    const unauth = await fetch(`${baseUrl}/api/tasks`)
    assert(unauth.status === 401, 'Rejects unauthenticated GET /api/tasks (401)')

    // 2. Create today's task linked to Habit A
    const createRes = await fetch(`${baseUrl}/api/tasks`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Cookie: cookieA },
      body: JSON.stringify({
        title: 'Finish OS Lab 3',
        notes: 'Virtual memory report',
        scheduledDate: today,
        dueTime: '18:00',
        priority: 'urgent_important',
        category: 'study',
        estimatedDurationMinutes: 60,
        habitId: habitAId
      })
    })
    const createJson = await createRes.json()
    const taskId = createJson?.data?.task?.id
    assert(
      createRes.status === 201 &&
        Boolean(taskId) &&
        createJson.data.task.status === 'pending' &&
        createJson.data.task.habitId === habitAId,
      'Creates task linked to owned habit (201)'
    )

    // Create an overdue task (yesterday) and upcoming task (tomorrow)
    const overdueRes = await fetch(`${baseUrl}/api/tasks`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Cookie: cookieA },
      body: JSON.stringify({
        title: 'Overdue Quiz',
        scheduledDate: yesterday,
        priority: 'high'
      })
    })
    const overdueTaskId = (await overdueRes.json())?.data?.task?.id

    await fetch(`${baseUrl}/api/tasks`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Cookie: cookieA },
      body: JSON.stringify({
        title: 'Upcoming Prep',
        scheduledDate: tomorrow,
        priority: 'low'
      })
    })

    // 3. Invalid inputs & cross-user habitId link rejection
    const badTitle = await fetch(`${baseUrl}/api/tasks`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Cookie: cookieA },
      body: JSON.stringify({ title: '  ' })
    })
    const badUserBody = await fetch(`${baseUrl}/api/tasks`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Cookie: cookieA },
      body: JSON.stringify({ title: 'Tamper', userId: userBId })
    })
    const crossHabitLink = await fetch(`${baseUrl}/api/tasks`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Cookie: cookieA },
      body: JSON.stringify({ title: 'Cross Link', habitId: habitBId })
    })
    assert(
      badTitle.status === 400 && badUserBody.status === 400 && crossHabitLink.status === 400,
      'Rejects blank title, userId in body, and another user habitId (400)'
    )

    // 4. List & overdue filtering
    const listAll = await fetch(`${baseUrl}/api/tasks`, { headers: { Cookie: cookieA } })
    const listAllJson = await listAll.json()
    const listOverdue = await fetch(`${baseUrl}/api/tasks?status=overdue`, {
      headers: { Cookie: cookieA }
    })
    const listOverdueJson = await listOverdue.json()
    assert(
      listAll.status === 200 &&
        listAllJson.data.tasks.length === 3 &&
        listOverdue.status === 200 &&
        listOverdueJson.data.tasks.length === 1 &&
        listOverdueJson.data.tasks[0].isOverdue === true,
      'Lists user tasks and filters overdue tasks accurately'
    )

    // 5. Get single task & invalid ID
    const getOne = await fetch(`${baseUrl}/api/tasks/${taskId}`, { headers: { Cookie: cookieA } })
    const badId = await fetch(`${baseUrl}/api/tasks/invalid-id`, { headers: { Cookie: cookieA } })
    assert(getOne.status === 200 && badId.status === 400, 'Gets single task (200) and rejects invalid ID (400)')

    // 6. Update task
    const patchRes = await fetch(`${baseUrl}/api/tasks/${taskId}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json', Cookie: cookieA },
      body: JSON.stringify({ title: 'Finish OS Lab 3 (Updated)', priority: 'high' })
    })
    const patchJson = await patchRes.json()
    assert(
      patchRes.status === 200 &&
        patchJson.data.task.title === 'Finish OS Lab 3 (Updated)' &&
        patchJson.data.task.priority === 'high',
      'Updates task fields (200)'
    )

    // 7. Complete task (+5 XP & ActivityEvent)
    const comp1 = await fetch(`${baseUrl}/api/tasks/${taskId}/complete`, {
      method: 'POST',
      headers: { Cookie: cookieA }
    })
    const comp1Json = await comp1.json()
    const ev1 = await ActivityEvent.countDocuments({
      userId: userAId,
      eventType: 'task_completed',
      sourceId: taskId
    })
    const netXp1 = await getNetTaskXp(userAId, taskId)
    assert(
      comp1.status === 200 &&
        comp1Json.data.task.status === 'completed' &&
        comp1Json.data.xpDelta === 5 &&
        ev1 === 1 &&
        netXp1 === 5,
      'Completing task awards +5 XP once and creates ActivityEvent'
    )

    // 8. Duplicate completion (idempotent)
    const comp2 = await fetch(`${baseUrl}/api/tasks/${taskId}/complete`, {
      method: 'POST',
      headers: { Cookie: cookieA }
    })
    const comp2Json = await comp2.json()
    const netXp2 = await getNetTaskXp(userAId, taskId)
    assert(comp2.status === 200 && comp2Json.data.xpDelta === 0 && netXp2 === 5, 'Duplicate completion awards 0 extra XP')

    // 9. Reopen task (-5 XP & ActivityEvent removed)
    const reopen1 = await fetch(`${baseUrl}/api/tasks/${taskId}/reopen`, {
      method: 'POST',
      headers: { Cookie: cookieA }
    })
    const reopen1Json = await reopen1.json()
    const evAfterReopen = await ActivityEvent.countDocuments({
      userId: userAId,
      eventType: 'task_completed',
      sourceId: taskId
    })
    const netXpReopen = await getNetTaskXp(userAId, taskId)
    assert(
      reopen1.status === 200 &&
        reopen1Json.data.task.status === 'pending' &&
        reopen1Json.data.xpDelta === -5 &&
        evAfterReopen === 0 &&
        netXpReopen === 0,
      'Reopening task reverses -5 XP and removes ActivityEvent'
    )

    // 10. Re-completion after reopen
    const recomp = await fetch(`${baseUrl}/api/tasks/${taskId}/complete`, {
      method: 'POST',
      headers: { Cookie: cookieA }
    })
    const recompJson = await recomp.json()
    const netXpRecomp = await getNetTaskXp(userAId, taskId)
    assert(
      recomp.status === 200 && recompJson.data.xpDelta === 5 && netXpRecomp === 5,
      'Re-completion succeeds cleanly and awards +5 XP'
    )

    // 11. Concurrent completions & concurrent reopens on overdueTaskId
    const [cc1, cc2] = await Promise.all([
      fetch(`${baseUrl}/api/tasks/${overdueTaskId}/complete`, { method: 'POST', headers: { Cookie: cookieA } }),
      fetch(`${baseUrl}/api/tasks/${overdueTaskId}/complete`, { method: 'POST', headers: { Cookie: cookieA } })
    ])
    const cc1Json = await cc1.json()
    const cc2Json = await cc2.json()
    const ccNetXp = await getNetTaskXp(userAId, overdueTaskId)
    assert(
      cc1.status === 200 && cc2.status === 200 && cc1Json.data.xpDelta + cc2Json.data.xpDelta === 5 && ccNetXp === 5,
      'Concurrent completions award +5 XP exactly once'
    )

    const [cr1, cr2] = await Promise.all([
      fetch(`${baseUrl}/api/tasks/${overdueTaskId}/reopen`, { method: 'POST', headers: { Cookie: cookieA } }),
      fetch(`${baseUrl}/api/tasks/${overdueTaskId}/reopen`, { method: 'POST', headers: { Cookie: cookieA } })
    ])
    const cr1Json = await cr1.json()
    const cr2Json = await cr2.json()
    const crNetXp = await getNetTaskXp(userAId, overdueTaskId)
    assert(
      cr1.status === 200 && cr2.status === 200 && cr1Json.data.xpDelta + cr2Json.data.xpDelta === -5 && crNetXp === 0,
      'Concurrent reopens reverse -5 XP exactly once'
    )

    // 12. Task statistics endpoint
    const statsRes = await fetch(`${baseUrl}/api/tasks/stats`, { headers: { Cookie: cookieA } })
    const statsJson = await statsRes.json()
    assert(
      statsRes.status === 200 &&
        statsJson.data.dueTodayCount === 1 &&
        statsJson.data.completedTodayCount === 1 &&
        statsJson.data.overdueCount === 1 &&
        statsJson.data.upcomingCount === 1 &&
        statsJson.data.todayCompletionRate === 100,
      'GET /api/tasks/stats returns accurate counts and completion rate'
    )

    // 13. Cross-user isolation
    const crossGet = await fetch(`${baseUrl}/api/tasks/${taskId}`, { headers: { Cookie: cookieB } })
    const crossComplete = await fetch(`${baseUrl}/api/tasks/${taskId}/complete`, {
      method: 'POST',
      headers: { Cookie: cookieB }
    })
    const crossDelete = await fetch(`${baseUrl}/api/tasks/${taskId}`, {
      method: 'DELETE',
      headers: { Cookie: cookieB }
    })
    assert(
      crossGet.status === 404 && crossComplete.status === 404 && crossDelete.status === 404,
      'Prevents cross-user task access and mutations (404)'
    )

    // 14. Delete completed task reverses XP & cleans ActivityEvent
    const delRes = await fetch(`${baseUrl}/api/tasks/${taskId}`, {
      method: 'DELETE',
      headers: { Cookie: cookieA }
    })
    const delJson = await delRes.json()
    const netXpAfterDel = await getNetTaskXp(userAId, taskId)
    const evAfterDel = await ActivityEvent.countDocuments({
      userId: userAId,
      eventType: 'task_completed',
      sourceId: taskId
    })
    assert(
      delRes.status === 200 && delJson.data.xpDelta === -5 && netXpAfterDel === 0 && evAfterDel === 0,
      'Deleting completed task removes task + ActivityEvent and reverses +5 XP'
    )
  } finally {
    const userIdsToDelete = [userAId, userBId].filter(Boolean)
    if (userIdsToDelete.length > 0) {
      await ActivityEvent.deleteMany({ userId: { $in: userIdsToDelete } })
      await XpLedger.deleteMany({ userId: { $in: userIdsToDelete } })
      await Task.deleteMany({ userId: { $in: userIdsToDelete } })
      await Habit.deleteMany({ userId: { $in: userIdsToDelete } })
      await User.deleteMany({ _id: { $in: userIdsToDelete } })
    }
    await new Promise((resolve) => server.close(resolve))
    await disconnectDB()
  }

  console.log('\n========================================')
  console.log(`TASK TEST SUMMARY: ${passed}/${total} passed (${failed} failed)`)
  console.log('========================================\n')

  if (failed > 0) process.exit(1)
}

run().catch((err) => {
  console.error('Fatal Task test error:', err)
  process.exit(1)
})

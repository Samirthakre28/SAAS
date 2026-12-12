/**
 * Student OS — Phase 3 Step 3: Habit CRUD Service & API Integration Tests
 *
 * Exercises real Express routes, auth middleware, validators, services,
 * and MongoDB persistence using two isolated synthetic users.
 * Cleans up only the synthetic users and habits created during this run.
 */

import http from 'node:http'
import app from '../app.js'
import { connectDB, disconnectDB } from '../config/db.js'
import { Habit, User } from '../models/index.js'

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
  console.log('🧪 Starting Habit CRUD API Integration Tests...\n')

  const conn = await connectDB()
  if (!conn) {
    console.error('MongoDB unavailable. Cannot run Habit CRUD integration tests.')
    process.exit(1)
  }

  const server = http.createServer(app)
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve))
  const { port } = server.address()
  const baseUrl = `http://127.0.0.1:${port}`

  const suffix = Date.now().toString(36)
  const userAEmail = `hab_a_${suffix}@example.test`
  const userAName = `hab_a_${suffix}`
  const userBEmail = `hab_b_${suffix}@example.test`
  const userBName = `hab_b_${suffix}`
  const password = `HabitPass!${suffix}`

  let userAId = null
  let userBId = null

  try {
    // Setup User A and User B
    const regA = await fetch(`${baseUrl}/api/auth/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        displayName: 'Habit User A',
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
        displayName: 'Habit User B',
        username: userBName,
        email: userBEmail,
        password
      })
    })
    const regBJson = await regB.json()
    const cookieB = extractCookie(regB)
    userBId = regBJson?.data?.user?.id

    assert(Boolean(userAId && cookieA && userBId && cookieB), 'Setup two isolated synthetic users')

    // 1. Unauthenticated access rejection
    const unauthGet = await fetch(`${baseUrl}/api/habits`)
    const unauthPost = await fetch(`${baseUrl}/api/habits`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ title: 'Should Fail' })
    })
    assert(unauthGet.status === 401 && unauthPost.status === 401, 'Rejects unauthenticated requests with 401')

    // 2. Boolean habit creation
    const createBoolRes = await fetch(`${baseUrl}/api/habits`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Cookie: cookieA },
      body: JSON.stringify({
        title: 'Morning DSA',
        description: 'Solve 1 LeetCode problem',
        category: 'study',
        scheduleType: 'daily',
        targetUnit: 'boolean',
        targetValue: 1,
        startDate: '2026-12-01'
      })
    })
    const createBoolJson = await createBoolRes.json()
    const boolHabitId = createBoolJson?.data?.habit?.id
    assert(
      createBoolRes.status === 201 &&
        Boolean(boolHabitId) &&
        createBoolJson.data.habit.habitType === 'boolean' &&
        createBoolJson.data.habit.status === 'active',
      'Creates boolean habit (201)'
    )

    // 3. Measurable habit creation
    const createMeasRes = await fetch(`${baseUrl}/api/habits`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Cookie: cookieA },
      body: JSON.stringify({
        title: 'Deep Reading',
        category: 'skills',
        scheduleType: 'custom_weekly',
        selectedWeekdays: [1, 3, 5],
        targetValue: 30,
        targetUnit: 'pages',
        startDate: '2026-12-01',
        endDate: '2026-12-31'
      })
    })
    const createMeasJson = await createMeasRes.json()
    const measHabitId = createMeasJson?.data?.habit?.id
    assert(
      createMeasRes.status === 201 &&
        Boolean(measHabitId) &&
        createMeasJson.data.habit.habitType === 'measurable' &&
        createMeasJson.data.habit.targetValue === 30,
      'Creates measurable habit (201)'
    )

    // Create 1 habit for User B to verify isolation
    await fetch(`${baseUrl}/api/habits`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Cookie: cookieB },
      body: JSON.stringify({
        title: 'User B Private Habit',
        category: 'fitness',
        scheduleType: 'daily',
        startDate: '2026-12-01'
      })
    })

    // 4. Invalid request validation
    const unexpectedFieldRes = await fetch(`${baseUrl}/api/habits`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Cookie: cookieA },
      body: JSON.stringify({
        title: 'Tampered Owner',
        userId: userBId
      })
    })
    assert(unexpectedFieldRes.status === 400, 'Rejects unexpected userId field in body (400)')

    const emptyTitleRes = await fetch(`${baseUrl}/api/habits`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Cookie: cookieA },
      body: JSON.stringify({ title: '   ' })
    })
    assert(emptyTitleRes.status === 400, 'Rejects blank habit title (400)')

    const badEndDateRes = await fetch(`${baseUrl}/api/habits`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Cookie: cookieA },
      body: JSON.stringify({
        title: 'Bad Dates',
        startDate: '2026-12-12',
        endDate: '2026-12-01'
      })
    })
    assert(badEndDateRes.status === 400, 'Rejects endDate before startDate (400)')

    const badCustomWeekRes = await fetch(`${baseUrl}/api/habits`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Cookie: cookieA },
      body: JSON.stringify({
        title: 'Missing Weekdays',
        scheduleType: 'custom_weekly'
      })
    })
    assert(badCustomWeekRes.status === 400, 'Rejects custom_weekly without selectedWeekdays (400)')

    // 5. Fetching only authenticated user's habits
    const listARes = await fetch(`${baseUrl}/api/habits`, {
      headers: { Cookie: cookieA }
    })
    const listAJson = await listARes.json()
    assert(
      listARes.status === 200 &&
        listAJson.data.habits.length === 2 &&
        listAJson.data.habits.every((h) => h.userId === userAId),
      'GET /api/habits returns only User A habits'
    )

    // 6. Fetching single habit
    const getSingleRes = await fetch(`${baseUrl}/api/habits/${boolHabitId}`, {
      headers: { Cookie: cookieA }
    })
    const getSingleJson = await getSingleRes.json()
    assert(
      getSingleRes.status === 200 && getSingleJson.data.habit.id === boolHabitId,
      'GET /api/habits/:habitId returns single habit (200)'
    )

    // 7. Invalid habit ID
    const badIdRes = await fetch(`${baseUrl}/api/habits/not-a-valid-objectid`, {
      headers: { Cookie: cookieA }
    })
    assert(badIdRes.status === 400, 'Rejects invalid habitId parameter (400)')

    // 8. Cross-user ownership rejection
    const crossGet = await fetch(`${baseUrl}/api/habits/${boolHabitId}`, {
      headers: { Cookie: cookieB }
    })
    const crossPatch = await fetch(`${baseUrl}/api/habits/${boolHabitId}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json', Cookie: cookieB },
      body: JSON.stringify({ title: 'Hacked' })
    })
    const crossPause = await fetch(`${baseUrl}/api/habits/${boolHabitId}/pause`, {
      method: 'POST',
      headers: { Cookie: cookieB }
    })
    assert(
      crossGet.status === 404 && crossPatch.status === 404 && crossPause.status === 404,
      'Rejects User B accessing or mutating User A habit (404)'
    )

    // 9. Update habit
    const patchRes = await fetch(`${baseUrl}/api/habits/${boolHabitId}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json', Cookie: cookieA },
      body: JSON.stringify({
        title: 'Morning DSA Updated',
        scheduleType: 'weekdays'
      })
    })
    const patchJson = await patchRes.json()
    assert(
      patchRes.status === 200 &&
        patchJson.data.habit.title === 'Morning DSA Updated' &&
        JSON.stringify(patchJson.data.habit.selectedWeekdays) === JSON.stringify([1, 2, 3, 4, 5]),
      'Updates habit and normalizes weekdays schedule (200)'
    )

    // 10. Pause and resume
    const pauseRes = await fetch(`${baseUrl}/api/habits/${boolHabitId}/pause`, {
      method: 'POST',
      headers: { Cookie: cookieA }
    })
    const pauseJson = await pauseRes.json()
    assert(pauseRes.status === 200 && pauseJson.data.habit.status === 'paused', 'Pauses habit (200)')

    const resumeRes = await fetch(`${baseUrl}/api/habits/${boolHabitId}/resume`, {
      method: 'POST',
      headers: { Cookie: cookieA }
    })
    const resumeJson = await resumeRes.json()
    assert(resumeRes.status === 200 && resumeJson.data.habit.status === 'active', 'Resumes habit (200)')

    // 11. Archive habit
    const archiveRes = await fetch(`${baseUrl}/api/habits/${boolHabitId}/archive`, {
      method: 'POST',
      headers: { Cookie: cookieA }
    })
    const archiveJson = await archiveRes.json()
    assert(archiveRes.status === 200 && archiveJson.data.habit.status === 'archived', 'Archives habit (200)')

    const activeAfterArchive = await fetch(`${baseUrl}/api/habits`, {
      headers: { Cookie: cookieA }
    })
    const activeAfterJson = await activeAfterArchive.json()
    assert(
      activeAfterJson.data.habits.length === 1 && activeAfterJson.data.habits[0].id === measHabitId,
      'Archived habit is excluded from default GET /api/habits'
    )

    // 12. Updating / resuming archived habit rejected
    const updateArchived = await fetch(`${baseUrl}/api/habits/${boolHabitId}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json', Cookie: cookieA },
      body: JSON.stringify({ title: 'Should Not Update' })
    })
    const resumeArchived = await fetch(`${baseUrl}/api/habits/${boolHabitId}/resume`, {
      method: 'POST',
      headers: { Cookie: cookieA }
    })
    assert(
      updateArchived.status === 400 && resumeArchived.status === 400,
      'Rejects updating or resuming an archived habit (400)'
    )
  } finally {
    const userIdsToDelete = [userAId, userBId].filter(Boolean)
    if (userIdsToDelete.length > 0) {
      await Habit.deleteMany({ userId: { $in: userIdsToDelete } })
      await User.deleteMany({ _id: { $in: userIdsToDelete } })
    }
    await new Promise((resolve) => server.close(resolve))
    await disconnectDB()
  }

  console.log('\n========================================')
  console.log(`HABIT CRUD TEST SUMMARY: ${passed}/${total} passed (${failed} failed)`)
  console.log('========================================\n')

  if (failed > 0) process.exit(1)
}

run().catch((err) => {
  console.error('Fatal Habit CRUD test error:', err)
  process.exit(1)
})

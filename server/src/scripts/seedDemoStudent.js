import '../config/env.js'
import crypto from 'node:crypto'
import { connectDB, disconnectDB } from '../config/db.js'
import { config } from '../config/env.js'
import {
  ActivityEvent,
  FocusSession,
  Goal,
  Habit,
  HabitLog,
  Task,
  User,
  UserAchievement,
  XpLedger
} from '../models/index.js'
import { evaluateAndGetAchievements } from '../services/achievement.service.js'
import { getUserXpSummary } from '../services/xp.service.js'
import { addDaysToDateString, getTodayLocalDate } from '../utils/date.js'
import { calculateHabitStreaks, isHabitScheduledOnDate } from '../utils/habitSchedule.js'
import { hashPassword } from '../utils/password.js'

const DEMO_USER = {
  displayName: 'Aarav Sharma',
  username: 'aarav_demo',
  email: 'aarav.demo@example.com',
  password: process.env.DEMO_STUDENT_PASSWORD || 'Demo@12345',
  role: 'student',
  timezone: 'Asia/Kolkata',
  institution: 'NIT Pune',
  degree: 'B.Tech Computer Science',
  academicYear: '3rd Year',
  bio: 'CS undergrad building consistent DSA, deep-work, and fitness routines.'
}

const isLocalDevelopmentUri = (uri = '') => {
  return /^mongodb:\/\/(127\.0\.0\.1|localhost)(:\d+)?\//i.test(uri.trim())
}

const istDateAt = (dateStr, timeStr = '09:30:00') => {
  return new Date(`${dateStr}T${timeStr}+05:30`)
}

const seedDemoStudent = async () => {
  if (config.env === 'production' || !isLocalDevelopmentUri(config.mongoUri)) {
    throw new Error(
      'SAFETY BLOCK: seedDemoStudent.js can only run in non-production environments against local MongoDB (127.0.0.1/localhost).'
    )
  }

  console.log('🌱 Starting idempotent Demo Student seeder for EUPRESIA...')
  await connectDB()

  try {
    const tz = DEMO_USER.timezone
    const today = getTodayLocalDate(tz)
    const passwordHash = await hashPassword(DEMO_USER.password)

    // 1. Upsert ONLY the dedicated demo user without touching any other users
    let user = await User.findOne({
      $or: [{ username: DEMO_USER.username }, { email: DEMO_USER.email }]
    })

    if (!user) {
      user = await User.create({
        username: DEMO_USER.username,
        email: DEMO_USER.email,
        passwordHash,
        displayName: DEMO_USER.displayName,
        name: DEMO_USER.displayName,
        role: DEMO_USER.role,
        timezone: tz,
        institution: DEMO_USER.institution,
        degree: DEMO_USER.degree,
        academicYear: DEMO_USER.academicYear,
        bio: DEMO_USER.bio,
        visibility: 'public',
        isActive: true,
        isEmailVerified: true,
        preferences: {
          focusAreas: ['academics', 'coding', 'fitness'],
          theme: 'light',
          weekStartsOn: 'monday',
          leaderboardOptIn: true,
          notificationsEnabled: true
        }
      })
    } else {
      user.displayName = DEMO_USER.displayName
      user.name = DEMO_USER.displayName
      user.passwordHash = passwordHash
      user.role = DEMO_USER.role
      user.timezone = tz
      user.institution = DEMO_USER.institution
      user.degree = DEMO_USER.degree
      user.academicYear = DEMO_USER.academicYear
      user.bio = DEMO_USER.bio
      user.visibility = 'public'
      user.isActive = true
      user.preferences = {
        focusAreas: ['academics', 'coding', 'fitness'],
        theme: 'light',
        weekStartsOn: 'monday',
        leaderboardOptIn: true,
        notificationsEnabled: true
      }
      await user.save()
    }

    const userId = user._id

    // 2. Clean ONLY this demo student's owned records for strict idempotency
    await Promise.all([
      HabitLog.deleteMany({ userId }),
      Habit.deleteMany({ userId }),
      Task.deleteMany({ userId }),
      Goal.deleteMany({ userId }),
      FocusSession.deleteMany({ userId }),
      ActivityEvent.deleteMany({ userId }),
      XpLedger.deleteMany({ userId }),
      UserAchievement.deleteMany({ userId })
    ])

    // 3. Seed 2 realistic student Goals
    const goals = await Goal.create([
      {
        userId,
        title: 'Master Core DSA & Solve 100 Medium Problems',
        description: 'Prepare for summer internship technical interviews with consistent daily problem solving.',
        category: 'skills',
        durationDays: 90,
        startDate: addDaysToDateString(today, -35),
        endDate: addDaysToDateString(today, 55),
        targetMetric: 100,
        currentMetric: 64,
        unit: 'problems',
        status: 'active',
        progressPercentage: 64
      },
      {
        userId,
        title: 'Maintain 25-Day Morning Study Rhythm',
        description: 'Complete at least 45 minutes of focused coursework review before morning lectures.',
        category: 'study',
        durationDays: 30,
        startDate: addDaysToDateString(today, -20),
        endDate: addDaysToDateString(today, 10),
        targetMetric: 25,
        currentMetric: 18,
        unit: 'days',
        status: 'active',
        progressPercentage: 72
      }
    ])

    // 4. Seed 8 Habits across categories, frequencies, and statuses (5 active, 2 paused, 1 archived)
    const start35 = addDaysToDateString(today, -35)
    const habitDefs = [
      {
        title: 'Solve 2 LeetCode Problems',
        description: 'Focus on graphs, DP, and sliding window patterns.',
        category: 'skills',
        scheduleType: 'daily',
        selectedWeekdays: [0, 1, 2, 3, 4, 5, 6],
        targetValue: 2,
        targetUnit: 'problems',
        status: 'active',
        goalId: goals[0]._id,
        sortOrder: 1,
        completeToday: true,
        missOffsets: [-26, -19, -11]
      },
      {
        title: 'Morning Coursework Review (45m)',
        description: 'Review OS & DBMS lecture slides before 9 AM.',
        category: 'study',
        scheduleType: 'weekdays',
        selectedWeekdays: [1, 2, 3, 4, 5],
        targetValue: 45,
        targetUnit: 'minutes',
        status: 'active',
        goalId: goals[1]._id,
        sortOrder: 2,
        completeToday: true,
        missOffsets: [-24, -15, -7]
      },
      {
        title: 'Drink 2.5L Water',
        description: 'Stay hydrated during study blocks.',
        category: 'health',
        scheduleType: 'daily',
        selectedWeekdays: [0, 1, 2, 3, 4, 5, 6],
        targetValue: 1,
        targetUnit: 'boolean',
        status: 'active',
        goalId: null,
        sortOrder: 3,
        completeToday: true,
        missOffsets: [-28, -21, -14, -6]
      },
      {
        title: 'Gym / Strength Training',
        description: 'Push/pull/legs routine on Mon, Wed, Fri, Sun.',
        category: 'fitness',
        scheduleType: 'custom_weekly',
        selectedWeekdays: [0, 1, 3, 5],
        targetValue: 1,
        targetUnit: 'boolean',
        status: 'active',
        goalId: null,
        sortOrder: 4,
        completeToday: false, // Leave pending today for live check-in testing
        missOffsets: [-25, -16]
      },
      {
        title: 'Read 15 Pages Technical Book',
        description: 'Designing Data-Intensive Applications before sleep.',
        category: 'personal',
        scheduleType: 'daily',
        selectedWeekdays: [0, 1, 2, 3, 4, 5, 6],
        targetValue: 15,
        targetUnit: 'pages',
        status: 'active',
        goalId: null,
        sortOrder: 5,
        completeToday: false, // Leave partial/pending today
        missOffsets: [-27, -18, -9, -3]
      },
      {
        title: 'Evening Flashcard Revision',
        description: 'Anki deck for Computer Networks protocols.',
        category: 'study',
        scheduleType: 'weekdays',
        selectedWeekdays: [1, 2, 3, 4, 5],
        targetValue: 20,
        targetUnit: 'cards',
        status: 'paused',
        pausedAt: istDateAt(addDaysToDateString(today, -5), '18:00:00'),
        goalId: null,
        sortOrder: 6,
        completeToday: false,
        missOffsets: [-23, -12]
      },
      {
        title: 'Weekend Mock Contest',
        description: 'Timed 90-minute competitive programming contest.',
        category: 'skills',
        scheduleType: 'custom_weekly',
        selectedWeekdays: [0, 6],
        targetValue: 1,
        targetUnit: 'boolean',
        status: 'paused',
        pausedAt: istDateAt(addDaysToDateString(today, -8), '10:00:00'),
        goalId: goals[0]._id,
        sortOrder: 7,
        completeToday: false,
        missOffsets: [-20]
      },
      {
        title: 'Zero Social Media Before Noon',
        description: 'Morning phone discipline during mid-semester exams.',
        category: 'personal',
        scheduleType: 'daily',
        selectedWeekdays: [0, 1, 2, 3, 4, 5, 6],
        targetValue: 1,
        targetUnit: 'boolean',
        status: 'archived',
        archivedAt: istDateAt(addDaysToDateString(today, -10), '21:00:00'),
        goalId: null,
        sortOrder: 8,
        completeToday: false,
        missOffsets: [-29, -22]
      }
    ]

    const habits = await Habit.create(
      habitDefs.map((def) => ({
        userId,
        goalId: def.goalId,
        title: def.title,
        description: def.description,
        category: def.category,
        scheduleType: def.scheduleType,
        selectedWeekdays: def.selectedWeekdays,
        targetValue: def.targetValue,
        targetUnit: def.targetUnit,
        startDate: start35,
        status: def.status,
        pausedAt: def.pausedAt || null,
        archivedAt: def.archivedAt || null,
        sortOrder: def.sortOrder
      }))
    )

    // Link active habits to goals
    await Goal.updateOne({ _id: goals[0]._id }, { $set: { connectedHabits: [habits[0]._id, habits[6]._id] } })
    await Goal.updateOne({ _id: goals[1]._id }, { $set: { connectedHabits: [habits[1]._id] } })

    // 5. Seed 30 days of HabitLogs (today-29 through today), plus matching ActivityEvents & XpLedger
    const habitLogDocs = []
    const activityEventDocs = []
    const xpLedgerDocs = []

    for (let i = 0; i < habits.length; i++) {
      const habit = habits[i]
      const def = habitDefs[i]
      const missSet = new Set(def.missOffsets.map((off) => addDaysToDateString(today, off)))

      const stopOffset =
        def.status === 'archived' ? -11 : def.status === 'paused' ? -6 : 0

      for (let offset = -29; offset <= stopOffset; offset++) {
        const dateStr = addDaysToDateString(today, offset)
        if (!isHabitScheduledOnDate(habit, dateStr)) continue

        if (offset === 0) {
          if (def.completeToday) {
            const completedAt = istDateAt(dateStr, '08:45:00')
            habitLogDocs.push({
              userId,
              habitId: habit._id,
              scheduledDate: dateStr,
              status: 'completed',
              actualValue: habit.targetValue,
              completedAt
            })
            activityEventDocs.push({
              userId,
              eventType: 'habit_completed',
              sourceId: `${habit._id.toString()}:${dateStr}`,
              occurredAt: completedAt,
              localDate: dateStr,
              metadata: {
                habitId: habit._id.toString(),
                title: habit.title,
                category: habit.category
              }
            })
            xpLedgerDocs.push({
              userId,
              sourceEventId: `habit_complete:${habit._id.toString()}:${dateStr}`,
              reason: 'habit_completion',
              xpDelta: 10,
              isReversed: false,
              createdAt: completedAt,
              metadata: {
                habitId: habit._id.toString(),
                scheduledDate: dateStr
              }
            })
          } else {
            // Partial progress for measurable habit #5, pending for boolean #4
            habitLogDocs.push({
              userId,
              habitId: habit._id,
              scheduledDate: dateStr,
              status: 'pending',
              actualValue: habit.targetUnit === 'pages' ? 5 : 0,
              completedAt: null
            })
          }
          continue
        }

        if (missSet.has(dateStr)) {
          habitLogDocs.push({
            userId,
            habitId: habit._id,
            scheduledDate: dateStr,
            status: 'missed',
            actualValue: 0,
            completedAt: null
          })
        } else {
          const completedAt = istDateAt(dateStr, '20:15:00')
          habitLogDocs.push({
            userId,
            habitId: habit._id,
            scheduledDate: dateStr,
            status: 'completed',
            actualValue: habit.targetValue,
            completedAt
          })
          activityEventDocs.push({
            userId,
            eventType: 'habit_completed',
            sourceId: `${habit._id.toString()}:${dateStr}`,
            occurredAt: completedAt,
            localDate: dateStr,
            metadata: {
              habitId: habit._id.toString(),
              title: habit.title,
              category: habit.category
            }
          })
          xpLedgerDocs.push({
            userId,
            sourceEventId: `habit_complete:${habit._id.toString()}:${dateStr}`,
            reason: 'habit_completion',
            xpDelta: 10,
            isReversed: false,
            createdAt: completedAt,
            metadata: {
              habitId: habit._id.toString(),
              scheduledDate: dateStr
            }
          })
        }
      }
    }

    const createdLogs = await HabitLog.insertMany(habitLogDocs)

    // Sync streak fields on each Habit using the authoritative calculateHabitStreaks utility
    let maxHabitCurrentStreak = 0
    for (let i = 0; i < habits.length; i++) {
      const h = habits[i]
      const logsForHabit = createdLogs.filter((l) => l.habitId.toString() === h._id.toString())
      const streaks = calculateHabitStreaks({
        habit: h,
        logs: logsForHabit,
        todayLocalDate: today
      })
      h.currentStreak = streaks.currentStreak
      h.longestStreak = streaks.longestStreak
      h.streakCount = streaks.currentStreak
      await h.save()
      if (h.status === 'active' && streaks.currentStreak > maxHabitCurrentStreak) {
        maxHabitCurrentStreak = streaks.currentStreak
      }
    }

    // 6. Seed 15 Tasks (completed past, completed today, pending today, overdue, upcoming)
    const taskDefs = [
      // Completed today (2)
      { title: 'Submit OS Virtual Memory Lab Report', notes: 'Uploaded PDF with page replacement graphs.', scheduledDate: today, dueTime: '11:00', priority: 'urgent_important', category: 'study', estimatedDurationMinutes: 45, status: 'completed', goalId: goals[1]._id },
      { title: 'Solve 2 Graph BFS/DFS Problems', notes: 'Completed Number of Islands and Rotting Oranges.', scheduledDate: today, dueTime: '10:00', priority: 'high', category: 'skills', estimatedDurationMinutes: 50, status: 'completed', habitId: habits[0]._id, goalId: goals[0]._id },
      // Pending today (3)
      { title: 'Revise DBMS B+ Tree Indexing Notes', notes: 'Focus on split/merge edge cases for quiz.', scheduledDate: today, dueTime: '18:30', priority: 'high', category: 'study', estimatedDurationMinutes: 40, status: 'pending', goalId: goals[1]._id },
      { title: 'Prepare Software Engineering Sprint Slides', notes: '5 slides covering API integration status.', scheduledDate: today, dueTime: '21:00', priority: 'medium', category: 'study', estimatedDurationMinutes: 35, status: 'pending' },
      { title: 'Clean Up GitHub Portfolio README', notes: 'Add architecture diagram and setup steps.', scheduledDate: today, dueTime: '22:00', priority: 'low', category: 'skills', estimatedDurationMinutes: 25, status: 'pending' },
      // Overdue (2)
      { title: 'Complete Computer Networks Socket Assignment', notes: 'TCP client-server echo test.', scheduledDate: addDaysToDateString(today, -2), dueTime: '23:59', priority: 'urgent_important', category: 'study', estimatedDurationMinutes: 60, status: 'pending' },
      { title: 'Renew Campus Gym Locker Pass', notes: 'Submit ID card at sports complex desk.', scheduledDate: addDaysToDateString(today, -1), dueTime: '17:00', priority: 'low', category: 'personal', estimatedDurationMinutes: 15, status: 'pending' },
      // Upcoming (3)
      { title: 'Practice Dynamic Programming Top-10 Sheet', notes: '0/1 Knapsack, LIS, Coin Change.', scheduledDate: addDaysToDateString(today, 1), dueTime: '09:30', priority: 'high', category: 'skills', estimatedDurationMinutes: 60, status: 'pending', goalId: goals[0]._id },
      { title: 'Midterm Mock Test — Operating Systems', notes: 'Timed 60-minute self assessment.', scheduledDate: addDaysToDateString(today, 2), dueTime: '16:00', priority: 'urgent_important', category: 'study', estimatedDurationMinutes: 60, status: 'pending' },
      { title: 'Weekly Groceries & Meal Prep Plan', notes: 'High-protein snacks for study week.', scheduledDate: addDaysToDateString(today, 3), dueTime: '11:30', priority: 'medium', category: 'health', estimatedDurationMinutes: 30, status: 'pending' },
      // Completed past days (5)
      { title: 'Implement LRU Cache in JavaScript', notes: 'O(1) get/put with Map.', scheduledDate: addDaysToDateString(today, -1), dueTime: '14:00', priority: 'high', category: 'skills', estimatedDurationMinutes: 45, status: 'completed', goalId: goals[0]._id },
      { title: 'Read Chapter 4 — Computer Networks', notes: 'IPv4 subnetting and CIDR.', scheduledDate: addDaysToDateString(today, -3), dueTime: '19:00', priority: 'medium', category: 'study', estimatedDurationMinutes: 50, status: 'completed' },
      { title: 'Debug React Router ProtectedRoute Flow', notes: 'Verified session hydration on reload.', scheduledDate: addDaysToDateString(today, -4), dueTime: '15:30', priority: 'high', category: 'skills', estimatedDurationMinutes: 40, status: 'completed' },
      { title: '5km Morning Tempo Run', notes: '26m 40s pace around campus track.', scheduledDate: addDaysToDateString(today, -5), dueTime: '07:00', priority: 'medium', category: 'fitness', estimatedDurationMinutes: 35, status: 'completed' },
      { title: 'Organize Semester Notion / Drive Folders', notes: 'Separated labs, notes, and past papers.', scheduledDate: addDaysToDateString(today, -6), dueTime: '20:00', priority: 'low', category: 'personal', estimatedDurationMinutes: 25, status: 'completed' }
    ]

    const createdTasks = await Task.create(
      taskDefs.map((t) => ({
        userId,
        goalId: t.goalId || null,
        habitId: t.habitId || null,
        title: t.title,
        notes: t.notes,
        scheduledDate: t.scheduledDate,
        dueTime: t.dueTime,
        priority: t.priority,
        category: t.category,
        estimatedDurationMinutes: t.estimatedDurationMinutes,
        status: t.status,
        completedAt: t.status === 'completed' ? istDateAt(t.scheduledDate, '14:00:00') : null
      }))
    )

    for (const task of createdTasks) {
      if (task.status !== 'completed') continue
      const occurredAt = task.completedAt || istDateAt(task.scheduledDate, '14:00:00')
      activityEventDocs.push({
        userId,
        eventType: 'task_completed',
        sourceId: task._id.toString(),
        occurredAt,
        localDate: task.scheduledDate,
        metadata: {
          taskId: task._id.toString(),
          title: task.title,
          priority: task.priority
        }
      })
      xpLedgerDocs.push({
        userId,
        sourceEventId: `task_complete:${task._id.toString()}`,
        reason: 'task_completion',
        xpDelta: 5,
        isReversed: false,
        createdAt: occurredAt,
        metadata: {
          taskId: task._id.toString(),
          scheduledDate: task.scheduledDate
        }
      })
    }

    // 7. Seed 10 realistic FocusSessions (including 2 today = 75m)
    const focusDefs = [
      { offset: 0, startTime: '08:00:00', minutes: 50, mode: 'pomodoro_50', label: 'DSA Graphs Deep Work', taskId: createdTasks[1]._id },
      { offset: 0, startTime: '10:30:00', minutes: 25, mode: 'pomodoro_25', label: 'OS Lab Report Polish', taskId: createdTasks[0]._id },
      { offset: -1, startTime: '14:00:00', minutes: 50, mode: 'pomodoro_50', label: 'LRU Cache & Edge Cases', taskId: createdTasks[10]._id },
      { offset: -1, startTime: '19:30:00', minutes: 25, mode: 'pomodoro_25', label: 'DBMS Indexing Prep', taskId: null },
      { offset: -2, startTime: '16:00:00', minutes: 45, mode: 'custom', label: 'Computer Networks Lab', taskId: null },
      { offset: -3, startTime: '18:30:00', minutes: 50, mode: 'pomodoro_50', label: 'Subnetting & CIDR Practice', taskId: createdTasks[11]._id },
      { offset: -4, startTime: '15:00:00', minutes: 40, mode: 'custom', label: 'Frontend Auth Debugging', taskId: createdTasks[12]._id },
      { offset: -5, startTime: '09:30:00', minutes: 25, mode: 'pomodoro_25', label: 'Morning Lecture Pre-read', taskId: null },
      { offset: -6, startTime: '11:00:00', minutes: 50, mode: 'pomodoro_50', label: 'DP Memoization Practice', taskId: null },
      { offset: -8, startTime: '17:00:00', minutes: 30, mode: 'custom', label: 'System Design Notes', taskId: null }
    ]

    const createdSessions = await FocusSession.create(
      focusDefs.map((f) => {
        const localDate = addDaysToDateString(today, f.offset)
        const startedAt = istDateAt(localDate, f.startTime)
        const durationSeconds = f.minutes * 60
        const endedAt = new Date(startedAt.getTime() + durationSeconds * 1000)
        return {
          userId,
          taskId: f.taskId || null,
          sessionToken: crypto.randomUUID(),
          label: f.label,
          mode: f.mode,
          startedAt,
          endedAt,
          isPaused: false,
          pausedAt: null,
          totalPausedSeconds: 0,
          targetDurationSeconds: durationSeconds,
          durationSeconds,
          actualDurationSeconds: durationSeconds,
          actualFocusMinutes: f.minutes,
          localDate,
          status: 'completed',
          isValidForScoring: true
        }
      })
    )

    for (const session of createdSessions) {
      const occurredAt = session.endedAt
      const sessionIdStr = session._id.toString()
      activityEventDocs.push({
        userId,
        eventType: 'focus_completed',
        sourceId: sessionIdStr,
        occurredAt,
        localDate: session.localDate,
        metadata: {
          sessionId: sessionIdStr,
          label: session.label,
          mode: session.mode,
          actualFocusMinutes: session.actualFocusMinutes
        }
      })
      const focusXp = Math.floor(session.actualFocusMinutes / 5)
      if (focusXp > 0) {
        xpLedgerDocs.push({
          userId,
          sourceEventId: `focus_complete:${sessionIdStr}`,
          reason: 'focus_block',
          xpDelta: focusXp,
          isReversed: false,
          createdAt: occurredAt,
          metadata: {
            sessionId: sessionIdStr,
            localDate: session.localDate,
            actualFocusMinutes: session.actualFocusMinutes
          }
        })
      }
    }

    // 8. Insert ActivityEvents and XpLedger entries
    await ActivityEvent.insertMany(activityEventDocs)
    await XpLedger.insertMany(xpLedgerDocs)

    // 9. Evaluate & unlock Achievements via authoritative gamification service
    const achievementResult = await evaluateAndGetAchievements(userId)

    // 10. Sync User read-cache fields (totalXp, xp, level, currentStreak) from authoritative XpLedger
    const xpSummary = await getUserXpSummary(userId)
    await User.updateOne(
      { _id: userId },
      {
        $set: {
          xp: xpSummary.totalXp,
          totalXp: xpSummary.totalXp,
          level: xpSummary.level,
          currentStreak: maxHabitCurrentStreak
        }
      }
    )

    console.log('\n✅ Demo Student seeded successfully!')
    console.log('   Demo Account: Aarav Sharma (aarav_demo / aarav.demo@example.com)')
    console.log(`   Goals: ${goals.length}`)
    console.log(`   Habits: ${habits.length}`)
    console.log(`   HabitLogs: ${createdLogs.length}`)
    console.log(`   Tasks: ${createdTasks.length}`)
    console.log(`   FocusSessions: ${createdSessions.length}`)
    console.log(`   ActivityEvents: ${activityEventDocs.length}`)
    console.log(`   XpLedger entries (pre-achievements + achievements): ${xpLedgerDocs.length} + ${achievementResult.summary.unlockedCount}`)
    console.log(`   Achievements unlocked: ${achievementResult.summary.unlockedCount}/${achievementResult.summary.totalAchievements}`)
    console.log(`   Total XP: ${xpSummary.totalXp} XP (Level ${xpSummary.level})`)
    console.log(`   Max Active Habit Streak: ${maxHabitCurrentStreak} days`)
  } finally {
    await disconnectDB()
  }
}

seedDemoStudent().catch((err) => {
  console.error('❌ Demo seeding failed:', err)
  process.exit(1)
})

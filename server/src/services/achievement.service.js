import mongoose from 'mongoose'
import {
  ActivityEvent,
  FocusSession,
  Habit,
  HabitLog,
  Task,
  User,
  UserAchievement,
  XpLedger
} from '../models/index.js'
import { DEFAULT_TIMEZONE, getTodayLocalDate, normalizeTimeZone } from '../utils/date.js'
import { runWithOptionalTransaction } from '../utils/dbTransaction.js'
import { AppError } from '../utils/errors.js'
import { calculateHabitStreaks } from '../utils/habitSchedule.js'

export const ACHIEVEMENT_DEFINITIONS = [
  {
    key: 'first_habit',
    title: 'First Habit Logged',
    description: 'Complete your very first scheduled habit check-in.',
    category: 'habits',
    icon: 'check',
    xpAwarded: 50,
    requirement: 'Complete 1 habit check-in',
    target: 1,
    unit: 'check-ins',
    metricKey: 'habitCompletions'
  },
  {
    key: 'habit_builder_10',
    title: 'Routine Builder',
    description: 'Build momentum by completing 10 habit check-ins.',
    category: 'habits',
    icon: 'sparkles',
    xpAwarded: 100,
    requirement: 'Complete 10 habit check-ins',
    target: 10,
    unit: 'check-ins',
    metricKey: 'habitCompletions'
  },
  {
    key: 'habit_master_50',
    title: 'Consistency Architect',
    description: 'Reach 50 total habit check-ins across your active routines.',
    category: 'habits',
    icon: 'award',
    xpAwarded: 200,
    requirement: 'Complete 50 habit check-ins',
    target: 50,
    unit: 'check-ins',
    metricKey: 'habitCompletions'
  },
  {
    key: 'first_task',
    title: 'Execution Started',
    description: 'Complete your first task in the Daily Planner.',
    category: 'tasks',
    icon: 'target',
    xpAwarded: 50,
    requirement: 'Complete 1 task',
    target: 1,
    unit: 'tasks',
    metricKey: 'completedTasks'
  },
  {
    key: 'task_finisher_15',
    title: 'Deadline Finisher',
    description: 'Complete 15 planner tasks and keep coursework on track.',
    category: 'tasks',
    icon: 'zap',
    xpAwarded: 150,
    requirement: 'Complete 15 tasks',
    target: 15,
    unit: 'tasks',
    metricKey: 'completedTasks'
  },
  {
    key: 'task_crusher_50',
    title: 'Academic Operator',
    description: 'Complete 50 tasks with sustained execution.',
    category: 'tasks',
    icon: 'trophy',
    xpAwarded: 250,
    requirement: 'Complete 50 tasks',
    target: 50,
    unit: 'tasks',
    metricKey: 'completedTasks'
  },
  {
    key: 'deep_focus_60',
    title: 'Deep Focus Hour',
    description: 'Accumulate 60 minutes of verified focus sessions.',
    category: 'focus',
    icon: 'clock',
    xpAwarded: 100,
    requirement: 'Complete 60 focus minutes',
    target: 60,
    unit: 'minutes',
    metricKey: 'focusMinutes'
  },
  {
    key: 'focus_marathon_600',
    title: 'Flow State Veteran',
    description: 'Accumulate 600 minutes (10 hours) of verified focus work.',
    category: 'focus',
    icon: 'shield',
    xpAwarded: 250,
    requirement: 'Complete 600 focus minutes',
    target: 600,
    unit: 'minutes',
    metricKey: 'focusMinutes'
  },
  {
    key: 'streak_3_day',
    title: 'Three-Day Spark',
    description: 'Maintain a 3-day streak on any scheduled habit.',
    category: 'streaks',
    icon: 'flame',
    xpAwarded: 75,
    requirement: 'Reach a 3-day habit streak',
    target: 3,
    unit: 'days',
    metricKey: 'bestHabitStreak'
  },
  {
    key: 'streak_7_day',
    title: 'Weekly Rhythm',
    description: 'Maintain a full 7-day streak on any scheduled habit.',
    category: 'streaks',
    icon: 'flame',
    xpAwarded: 150,
    requirement: 'Reach a 7-day habit streak',
    target: 7,
    unit: 'days',
    metricKey: 'bestHabitStreak'
  },
  {
    key: 'xp_collector_500',
    title: 'XP Milestone 500',
    description: 'Earn 500 Total XP through verified daily productivity.',
    category: 'milestones',
    icon: 'zap',
    xpAwarded: 100,
    requirement: 'Earn 500 Total XP',
    target: 500,
    unit: 'XP',
    metricKey: 'totalXp'
  },
  {
    key: 'active_days_7',
    title: 'Seven Active Days',
    description: 'Log verified productive activity on 7 distinct calendar days.',
    category: 'milestones',
    icon: 'sparkles',
    xpAwarded: 200,
    requirement: 'Be active on 7 distinct days',
    target: 7,
    unit: 'days',
    metricKey: 'activeDays'
  }
]

const isDuplicateKeyError = (error) => {
  return error?.code === 11000 || error?.cause?.code === 11000
}

const computeUserAchievementMetrics = async (userId, timeZone) => {
  const todayLocalDate = getTodayLocalDate(timeZone)
  const userObjectId =
    typeof userId === 'string' ? new mongoose.Types.ObjectId(userId) : userId

  const [
    completedTasks,
    focusAgg,
    habits,
    habitLogs,
    activeDates,
    xpAgg,
    unlockedDocs
  ] = await Promise.all([
    Task.countDocuments({ userId, status: 'completed' }),
    FocusSession.aggregate([
      { $match: { userId: userObjectId, status: 'completed', isValidForScoring: true } },
      { $group: { _id: null, totalSeconds: { $sum: { $ifNull: ['$actualDurationSeconds', 0] } } } }
    ]),
    Habit.find({ userId }).lean(),
    HabitLog.find({ userId, status: 'completed' }).select('habitId scheduledDate status').lean(),
    ActivityEvent.distinct('localDate', { userId }),
    XpLedger.aggregate([
      { $match: { userId: userObjectId } },
      { $group: { _id: null, totalXp: { $sum: { $ifNull: ['$xpDelta', 0] } } } }
    ]),
    UserAchievement.find({ userId }).lean()
  ])

  const habitCompletions = habitLogs.length
  const focusMinutes = Math.floor((Number(focusAgg?.[0]?.totalSeconds) || 0) / 60)

  const logsByHabit = new Map()
  for (const log of habitLogs) {
    const key = log.habitId.toString()
    if (!logsByHabit.has(key)) logsByHabit.set(key, [])
    logsByHabit.get(key).push(log)
  }

  let bestHabitStreak = 0
  let currentBestStreak = 0
  for (const habit of habits) {
    const logs = logsByHabit.get(habit._id.toString()) || []
    const streakInfo = calculateHabitStreaks({
      habit,
      logs,
      todayLocalDate
    })
    if (streakInfo.longestStreak > bestHabitStreak) {
      bestHabitStreak = streakInfo.longestStreak
    }
    if (streakInfo.currentStreak > currentBestStreak) {
      currentBestStreak = streakInfo.currentStreak
    }
  }

  const totalXp = Math.max(0, Number(xpAgg?.[0]?.totalXp) || 0)

  return {
    metrics: {
      habitCompletions,
      completedTasks,
      focusMinutes,
      bestHabitStreak,
      currentBestStreak,
      activeDays: activeDates.length,
      totalXp
    },
    unlockedDocs
  }
}

const grantAchievementUnlock = async (userId, def) => {
  const sourceEventId = `achievement:${userId.toString()}:${def.key}`

  const performUnlock = async (session = null) => {
    const sessionOpt = session ? { session } : {}
    const [createdAchievement] = await UserAchievement.create(
      [
        {
          userId,
          achievementKey: def.key,
          xpAwarded: def.xpAwarded,
          unlockedAt: new Date(),
          ledgerSourceEventId: sourceEventId,
          metadata: {
            title: def.title,
            category: def.category
          }
        }
      ],
      sessionOpt
    )

    if (def.xpAwarded > 0) {
      try {
        await XpLedger.create(
          [
            {
              userId,
              sourceEventId,
              originalLedgerId: null,
              reason: 'achievement_unlock',
              xpDelta: def.xpAwarded,
              metadata: {
                achievementKey: def.key,
                title: def.title
              }
            }
          ],
          sessionOpt
        )
      } catch (ledgerErr) {
        if (!session) {
          await UserAchievement.deleteOne({ _id: createdAchievement._id }).catch(() => {})
        }
        throw ledgerErr
      }
    }

    return createdAchievement
  }

  try {
    const { result: unlockedDoc } = await runWithOptionalTransaction(
      (session) => performUnlock(session),
      () => performUnlock(null)
    )
    return unlockedDoc.toObject()
  } catch (error) {
    if (isDuplicateKeyError(error)) {
      return await UserAchievement.findOne({ userId, achievementKey: def.key }).lean()
    }
    throw error
  }
}

export const evaluateAndGetAchievements = async (userId, options = {}) => {
  const user = await User.findById(userId).select('timezone').lean()
  if (!user) {
    throw new AppError('User account not found', 404, 'USER_NOT_FOUND')
  }

  const timeZone = normalizeTimeZone(options.timeZone || user.timezone || DEFAULT_TIMEZONE)
  const { metrics, unlockedDocs } = await computeUserAchievementMetrics(userId, timeZone)
  const unlockedMap = new Map(unlockedDocs.map((doc) => [doc.achievementKey, doc]))
  const newlyUnlocked = []

  // Unlock any qualifying achievements not yet recorded
  for (const def of ACHIEVEMENT_DEFINITIONS) {
    if (unlockedMap.has(def.key)) continue
    const currentVal = Number(metrics[def.metricKey]) || 0
    if (currentVal >= def.target) {
      const unlocked = await grantAchievementUnlock(userId, def)
      if (unlocked) {
        unlockedMap.set(def.key, unlocked)
        newlyUnlocked.push(def.key)
      }
    }
  }

  const achievements = ACHIEVEMENT_DEFINITIONS.map((def) => {
    const unlockedDoc = unlockedMap.get(def.key)
    const rawValue = Number(metrics[def.metricKey]) || 0
    const unlocked = Boolean(unlockedDoc)
    const currentValue = unlocked ? Math.max(rawValue, def.target) : Math.min(rawValue, def.target)
    const progress = unlocked
      ? 100
      : Math.min(100, Math.max(0, Math.round((rawValue / Math.max(1, def.target)) * 100)))

    return {
      key: def.key,
      title: def.title,
      description: def.description,
      category: def.category,
      icon: def.icon,
      xpAwarded: def.xpAwarded,
      requirement: def.requirement,
      target: def.target,
      currentValue,
      unit: def.unit,
      progress,
      unlocked,
      unlockedAt: unlockedDoc?.unlockedAt || null
    }
  })

  const totalAchievements = achievements.length
  const unlockedCount = achievements.filter((a) => a.unlocked).length
  const lockedCount = totalAchievements - unlockedCount
  const completionPercentage =
    totalAchievements > 0 ? Math.round((unlockedCount / totalAchievements) * 100) : 0
  const totalXpFromBadges = achievements
    .filter((a) => a.unlocked)
    .reduce((sum, a) => sum + a.xpAwarded, 0)

  const recentUnlocks = achievements
    .filter((a) => a.unlocked)
    .sort((a, b) => new Date(b.unlockedAt).getTime() - new Date(a.unlockedAt).getTime())
    .slice(0, 5)

  return {
    summary: {
      totalAchievements,
      unlockedCount,
      lockedCount,
      completionPercentage,
      totalXpFromBadges
    },
    metrics,
    newlyUnlocked,
    recentUnlocks,
    achievements
  }
}

export default {
  ACHIEVEMENT_DEFINITIONS,
  evaluateAndGetAchievements
}

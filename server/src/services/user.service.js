import mongoose from 'mongoose'
import {
  ActivityEvent,
  FocusSession,
  Friendship,
  Goal,
  Habit,
  HabitLog,
  Subscription,
  Task,
  User,
  UserAchievement,
  XpLedger
} from '../models/index.js'
import { isValidTimeZone } from '../utils/date.js'
import { AppError } from '../utils/errors.js'
import { sanitizeUser } from './auth.service.js'
import { getUserEntitlement } from './subscription.service.js'
import { getUserXpSummary } from './xp.service.js'

const USERNAME_REGEX = /^[a-z0-9_]{3,24}$/

export const getUserProfileWithStats = async (userId) => {
  const user = await User.findById(userId).select('-passwordHash').lean()
  if (!user || !user.isActive) {
    throw new AppError('User account not found', 404, 'USER_NOT_FOUND')
  }

  const userObjectId =
    typeof userId === 'string' ? new mongoose.Types.ObjectId(userId) : userId

  const [xpSummary, entitlement, habitsCompleted, tasksCompleted, focusAgg, achievementsUnlocked] =
    await Promise.all([
      getUserXpSummary(userId, { timeZone: user.timezone, historyLimit: 1 }),
      getUserEntitlement(userId),
      HabitLog.countDocuments({ userId, status: 'completed' }),
      Task.countDocuments({ userId, status: 'completed' }),
      FocusSession.aggregate([
        { $match: { userId: userObjectId, status: 'completed', isValidForScoring: true } },
        { $group: { _id: null, totalSeconds: { $sum: { $ifNull: ['$actualDurationSeconds', 0] } } } }
      ]),
      UserAchievement.countDocuments({ userId })
    ])

  const totalFocusMinutes = Math.floor((Number(focusAgg?.[0]?.totalSeconds) || 0) / 60)

  return {
    user: sanitizeUser(user),
    entitlement,
    stats: {
      level: xpSummary.level,
      rankTitle: xpSummary.rankTitle,
      rankTier: xpSummary.rankTier,
      totalXp: xpSummary.totalXp,
      xpToNextLevel: xpSummary.xpToNextLevel,
      progressPercentage: xpSummary.progressPercentage,
      habitsCompleted,
      tasksCompleted,
      totalFocusMinutes,
      achievementsUnlocked
    }
  }
}

export const updateUserProfile = async (userId, payload = {}) => {
  if (!payload || typeof payload !== 'object' || Array.isArray(payload)) {
    throw new AppError('Request body must be a JSON object', 400, 'VALIDATION_ERROR')
  }

  const allowedTopLevel = [
    'displayName',
    'username',
    'bio',
    'institution',
    'degree',
    'academicYear',
    'timezone',
    'visibility',
    'preferences',
    'onboardingCompleted'
  ]

  const unexpectedKeys = Object.keys(payload).filter((k) => !allowedTopLevel.includes(k))
  if (unexpectedKeys.length > 0) {
    throw new AppError(
      `Unexpected profile fields: ${unexpectedKeys.join(', ')}`,
      400,
      'UNEXPECTED_FIELDS'
    )
  }

  const user = await User.findById(userId)
  if (!user || !user.isActive) {
    throw new AppError('User account not found', 404, 'USER_NOT_FOUND')
  }

  if (payload.displayName !== undefined) {
    const cleanName = String(payload.displayName).trim()
    if (cleanName.length < 2 || cleanName.length > 50) {
      throw new AppError('Display name must be between 2 and 50 characters', 400, 'INVALID_DISPLAY_NAME')
    }
    user.displayName = cleanName
    user.name = cleanName
  }

  if (payload.username !== undefined) {
    const cleanUsername = String(payload.username).trim().toLowerCase()
    if (!USERNAME_REGEX.test(cleanUsername)) {
      throw new AppError(
        'Username must be 3–24 lowercase letters, numbers, or underscores',
        400,
        'INVALID_USERNAME'
      )
    }
    if (cleanUsername !== user.username) {
      const existing = await User.findOne({ username: cleanUsername, _id: { $ne: userId } })
        .select('_id')
        .lean()
      if (existing) {
        throw new AppError('This username is already taken', 409, 'USERNAME_TAKEN')
      }
      user.username = cleanUsername
    }
  }

  if (payload.bio !== undefined) {
    const cleanBio = String(payload.bio).trim()
    if (cleanBio.length > 200) {
      throw new AppError('Bio cannot exceed 200 characters', 400, 'INVALID_BIO')
    }
    user.bio = cleanBio
  }

  if (payload.institution !== undefined) {
    const cleanInst = String(payload.institution).trim()
    if (cleanInst.length > 100) {
      throw new AppError('Institution cannot exceed 100 characters', 400, 'INVALID_INSTITUTION')
    }
    user.institution = cleanInst
  }

  if (payload.degree !== undefined) {
    const cleanDegree = String(payload.degree).trim()
    if (cleanDegree.length > 100) {
      throw new AppError('Degree cannot exceed 100 characters', 400, 'INVALID_DEGREE')
    }
    user.degree = cleanDegree
  }

  if (payload.academicYear !== undefined) {
    const cleanYear = String(payload.academicYear).trim()
    if (cleanYear.length > 50) {
      throw new AppError('Academic year cannot exceed 50 characters', 400, 'INVALID_ACADEMIC_YEAR')
    }
    user.academicYear = cleanYear
  }

  if (payload.timezone !== undefined) {
    const cleanTz = String(payload.timezone).trim()
    if (!isValidTimeZone(cleanTz)) {
      throw new AppError(`Invalid IANA timezone: ${cleanTz}`, 400, 'INVALID_TIMEZONE')
    }
    user.timezone = cleanTz
  }

  if (payload.visibility !== undefined) {
    if (!['private', 'friends', 'public'].includes(payload.visibility)) {
      throw new AppError('Visibility must be private, friends, or public', 400, 'INVALID_VISIBILITY')
    }
    user.visibility = payload.visibility
  }

  if (payload.preferences !== undefined) {
    if (!payload.preferences || typeof payload.preferences !== 'object' || Array.isArray(payload.preferences)) {
      throw new AppError('preferences must be a JSON object', 400, 'INVALID_PREFERENCE')
    }
    const allowedPrefKeys = new Set([
      'focusAreas',
      'theme',
      'weekStartsOn',
      'leaderboardOptIn',
      'notificationsEnabled'
    ])
    const unexpectedPrefKeys = Object.keys(payload.preferences).filter((k) => !allowedPrefKeys.has(k))
    if (unexpectedPrefKeys.length > 0) {
      throw new AppError(
        `Unexpected preference fields: ${unexpectedPrefKeys.join(', ')}`,
        400,
        'UNEXPECTED_FIELDS'
      )
    }
    const prefs = payload.preferences
    if (prefs.weekStartsOn !== undefined) {
      const normalizedStart = String(prefs.weekStartsOn).trim().toLowerCase()
      if (!['monday', 'sunday', 'saturday'].includes(normalizedStart)) {
        throw new AppError('weekStartsOn must be monday, sunday, or saturday', 400, 'INVALID_PREFERENCE')
      }
      user.preferences.weekStartsOn = normalizedStart
    }
    if (prefs.leaderboardOptIn !== undefined) {
      user.preferences.leaderboardOptIn = Boolean(prefs.leaderboardOptIn)
    }
    if (prefs.notificationsEnabled !== undefined) {
      user.preferences.notificationsEnabled = Boolean(prefs.notificationsEnabled)
    }
    if (prefs.theme !== undefined) {
      const normalizedTheme = String(prefs.theme).trim().toLowerCase()
      if (!['light', 'dark', 'system'].includes(normalizedTheme)) {
        throw new AppError('theme must be light, dark, or system', 400, 'INVALID_PREFERENCE')
      }
      user.preferences.theme = normalizedTheme
    }
    if (prefs.focusAreas !== undefined) {
      if (!Array.isArray(prefs.focusAreas)) {
        throw new AppError('focusAreas must be an array', 400, 'INVALID_PREFERENCE')
      }
      const validAreas = ['academics', 'coding', 'fitness', 'growth', 'health']
      const filtered = prefs.focusAreas.filter((a) => validAreas.includes(a))
      if (filtered.length > 0) {
        user.preferences.focusAreas = filtered
      }
    }
  }

  if (payload.onboardingCompleted !== undefined) {
    user.onboardingCompleted = Boolean(payload.onboardingCompleted)
    if (user.onboardingCompleted && user.displayName && user.username) {
      user.profileCompleted = true
    }
  }

  await user.save()
  return sanitizeUser(user)
}

export const deactivateUserAccount = async (userId) => {
  const user = await User.findById(userId)
  if (!user || !user.isActive) {
    throw new AppError('User account not found', 404, 'USER_NOT_FOUND')
  }

  user.isActive = false
  user.tokenVersion = (user.tokenVersion ?? 0) + 1
  user.passwordResetTokenHash = null
  user.passwordResetExpiresAt = null
  user.emailVerificationTokenHash = null
  user.emailVerificationExpiresAt = null
  await user.save()
  return { deactivated: true }
}

/**
 * Permanently deletes personal productivity data for the authenticated user,
 * schedules account erasure metadata (30-day window), and preserves legal
 * Subscription/Payment audit records without touching any other user's data.
 */
export const deleteUserAccount = async (userId, { confirmationText } = {}) => {
  if (String(confirmationText || '').trim() !== 'DELETE') {
    throw new AppError('Please type DELETE to confirm permanent account deletion', 400, 'CONFIRMATION_REQUIRED')
  }

  const user = await User.findById(userId)
  if (!user || !user.isActive) {
    throw new AppError('User account not found', 404, 'USER_NOT_FOUND')
  }

  const now = new Date()
  const scheduledDeletionAt = new Date(now.getTime() + 30 * 24 * 60 * 60 * 1000)

  // Remove personal productivity & social records owned by this user; preserve Subscription & Payment legal records
  await Promise.all([
    HabitLog.deleteMany({ userId }),
    Habit.deleteMany({ userId }),
    Task.deleteMany({ userId }),
    Goal.deleteMany({ userId }),
    FocusSession.deleteMany({ userId }),
    ActivityEvent.deleteMany({ userId }),
    XpLedger.deleteMany({ userId }),
    UserAchievement.deleteMany({ userId }),
    Friendship.deleteMany({ $or: [{ requesterId: userId }, { addresseeId: userId }] })
  ])

  user.isActive = false
  user.tokenVersion = (user.tokenVersion ?? 0) + 1
  user.passwordResetTokenHash = null
  user.passwordResetExpiresAt = null
  user.emailVerificationTokenHash = null
  user.emailVerificationExpiresAt = null
  user.deletionRequestedAt = now
  user.scheduledDeletionAt = scheduledDeletionAt
  user.bio = ''
  user.institution = ''
  user.degree = ''
  user.academicYear = ''
  user.visibility = 'private'
  user.preferences.leaderboardOptIn = false
  await user.save()

  return {
    deleted: true,
    deletionRequestedAt: now,
    scheduledDeletionAt,
    retainedForLegalCompliance: ['subscriptions', 'payments']
  }
}

/**
 * Exports all supported user-owned account & productivity records in JSON format.
 * Never exports passwordHash, reset/verification token hashes, or another user's records.
 */
export const exportUserData = async (userId) => {
  const user = await User.findById(userId)
  if (!user || !user.isActive) {
    throw new AppError('User account not found', 404, 'USER_NOT_FOUND')
  }

  const [habits, habitLogs, goals, tasks, focusSessions, achievements, xpSummary, subscriptions] =
    await Promise.all([
      Habit.find({ userId }).sort({ createdAt: 1 }).lean(),
      HabitLog.find({ userId }).sort({ scheduledDate: -1 }).limit(1000).lean(),
      Goal.find({ userId }).sort({ createdAt: 1 }).lean(),
      Task.find({ userId }).sort({ scheduledDate: -1 }).limit(1000).lean(),
      FocusSession.find({ userId }).sort({ createdAt: -1 }).limit(1000).lean(),
      UserAchievement.find({ userId }).sort({ unlockedAt: -1 }).lean(),
      getUserXpSummary(userId, { timeZone: user.timezone, historyLimit: 100 }),
      Subscription.find({ userId }).sort({ createdAt: -1 }).lean()
    ])

  return {
    exportedAt: new Date().toISOString(),
    product: 'EUPRESIA',
    user: sanitizeUser(user),
    xpSummary,
    habits: habits.map((h) => ({
      id: h._id.toString(),
      title: h.title,
      description: h.description || '',
      category: h.category,
      scheduleType: h.scheduleType,
      selectedWeekdays: h.selectedWeekdays,
      targetValue: h.targetValue,
      targetUnit: h.targetUnit,
      startDate: h.startDate,
      endDate: h.endDate || null,
      status: h.status,
      createdAt: h.createdAt
    })),
    habitLogs: habitLogs.map((l) => ({
      id: l._id.toString(),
      habitId: l.habitId?.toString() || null,
      scheduledDate: l.scheduledDate,
      status: l.status,
      actualValue: l.actualValue ?? 0,
      completedAt: l.completedAt || null
    })),
    goals: goals.map((g) => ({
      id: g._id.toString(),
      title: g.title,
      description: g.description || '',
      category: g.category,
      durationDays: g.durationDays,
      startDate: g.startDate,
      endDate: g.endDate,
      targetMetric: g.targetMetric,
      currentMetric: g.currentMetric ?? 0,
      unit: g.unit || 'count',
      status: g.status,
      createdAt: g.createdAt
    })),
    tasks: tasks.map((t) => ({
      id: t._id.toString(),
      goalId: t.goalId ? t.goalId.toString() : null,
      habitId: t.habitId ? t.habitId.toString() : null,
      title: t.title,
      notes: t.notes || '',
      scheduledDate: t.scheduledDate,
      dueTime: t.dueTime || null,
      priority: t.priority,
      category: t.category,
      estimatedDurationMinutes: t.estimatedDurationMinutes ?? 25,
      status: t.status,
      completedAt: t.completedAt || null
    })),
    focusSessions: focusSessions.map((s) => ({
      id: s._id.toString(),
      taskId: s.taskId ? s.taskId.toString() : null,
      label: s.label,
      mode: s.mode,
      localDate: s.localDate,
      targetDurationSeconds: s.targetDurationSeconds,
      actualFocusMinutes: s.actualFocusMinutes ?? 0,
      status: s.status,
      startedAt: s.startedAt,
      endedAt: s.endedAt || null
    })),
    achievements: achievements.map((a) => ({
      key: a.achievementKey,
      xpAwarded: a.xpAwarded,
      unlockedAt: a.unlockedAt
    })),
    subscriptions: subscriptions.map((s) => ({
      id: s._id.toString(),
      planCode: s.planCode,
      pricePaid: s.pricePaid,
      currency: s.currency,
      startsAt: s.startsAt,
      endsAt: s.endsAt,
      status: s.status
    }))
  }
}

export default {
  getUserProfileWithStats,
  updateUserProfile,
  deactivateUserAccount,
  deleteUserAccount,
  exportUserData
}

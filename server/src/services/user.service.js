import {
  ActivityEvent,
  FocusSession,
  Friendship,
  Goal,
  Habit,
  HabitLog,
  Task,
  User,
  UserAchievement,
  XpLedger
} from '../models/index.js'
import { isValidTimeZone } from '../utils/date.js'
import { AppError } from '../utils/errors.js'
import { comparePassword, hashPassword, validatePassword } from '../utils/password.js'
import { sanitizeUser } from './auth.service.js'
import { getUserEntitlement } from './subscription.service.js'
import { getUserXpSummary } from './xp.service.js'

const USERNAME_REGEX = /^[a-z0-9_]{3,24}$/

export const getUserProfileWithStats = async (userId) => {
  const user = await User.findById(userId)
  if (!user || !user.isActive) {
    throw new AppError('User account not found', 404, 'USER_NOT_FOUND')
  }

  const [xpSummary, entitlement, habitsCompleted, tasksCompleted, focusSessions, achievementsUnlocked] =
    await Promise.all([
      getUserXpSummary(userId, { timeZone: user.timezone, historyLimit: 1 }),
      getUserEntitlement(userId),
      HabitLog.countDocuments({ userId, status: 'completed' }),
      Task.countDocuments({ userId, status: 'completed' }),
      FocusSession.find({ userId, status: 'completed', isValidForScoring: true })
        .select('actualDurationSeconds')
        .lean(),
      UserAchievement.countDocuments({ userId })
    ])

  const totalFocusMinutes = Math.floor(
    focusSessions.reduce((sum, s) => sum + (Number(s.actualDurationSeconds) || 0), 0) / 60
  )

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
      if (!['monday', 'sunday'].includes(normalizedStart)) {
        throw new AppError('weekStartsOn must be monday or sunday', 400, 'INVALID_PREFERENCE')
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
  }

  await user.save()
  return sanitizeUser(user)
}

export const changeUserPassword = async (userId, { currentPassword, newPassword }) => {
  if (!currentPassword || !newPassword) {
    throw new AppError('Current password and new password are required', 400, 'VALIDATION_ERROR')
  }

  const strength = validatePassword(newPassword)
  if (!strength.isValid) {
    throw new AppError(strength.error || 'Invalid password', 400, 'WEAK_PASSWORD')
  }

  const user = await User.findById(userId).select('+passwordHash')
  if (!user || !user.isActive) {
    throw new AppError('User account not found', 404, 'USER_NOT_FOUND')
  }

  const matches = await comparePassword(currentPassword, user.passwordHash)
  if (!matches) {
    throw new AppError('Current password is incorrect', 401, 'INVALID_CURRENT_PASSWORD')
  }

  user.passwordHash = await hashPassword(newPassword)
  user.passwordChangedAt = new Date()
  user.tokenVersion = (user.tokenVersion ?? 0) + 1
  user.passwordResetTokenHash = null
  user.passwordResetExpiresAt = null
  await user.save()
  return {
    updated: true,
    sessionUser: {
      id: user._id.toString(),
      role: user.role,
      tokenVersion: user.tokenVersion
    }
  }
}

export const deactivateUserAccount = async (userId, { password }) => {
  if (!password) {
    throw new AppError('Password confirmation is required to deactivate your account', 400, 'VALIDATION_ERROR')
  }

  const user = await User.findById(userId).select('+passwordHash')
  if (!user || !user.isActive) {
    throw new AppError('User account not found', 404, 'USER_NOT_FOUND')
  }

  const matches = await comparePassword(password, user.passwordHash)
  if (!matches) {
    throw new AppError('Incorrect password confirmation', 401, 'INVALID_PASSWORD')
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
export const deleteUserAccount = async (userId, { password, confirmationText } = {}) => {
  if (!password) {
    throw new AppError('Password confirmation is required to delete your account', 400, 'VALIDATION_ERROR')
  }
  if (String(confirmationText || '').trim() !== 'DELETE') {
    throw new AppError('Please type DELETE to confirm permanent account deletion', 400, 'CONFIRMATION_REQUIRED')
  }

  const user = await User.findById(userId).select('+passwordHash')
  if (!user || !user.isActive) {
    throw new AppError('User account not found', 404, 'USER_NOT_FOUND')
  }

  const matches = await comparePassword(password, user.passwordHash)
  if (!matches) {
    throw new AppError('Incorrect password confirmation', 401, 'INVALID_PASSWORD')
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

export default {
  getUserProfileWithStats,
  updateUserProfile,
  changeUserPassword,
  deactivateUserAccount,
  deleteUserAccount
}

import crypto from 'node:crypto'
import { SUPER_ADMIN_ROLE, isPlatformOwnerEmail, isPlatformOwnerUser } from '../config/owner.js'
import { User } from '../models/index.js'
import { AppError } from '../utils/errors.js'
import { verifyGoogleIdToken } from '../utils/googleAuth.js'

const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/
const usernameRegex = /^[a-z0-9_]{3,24}$/

/**
 * Strips sensitive internal fields and returns a clean, secure user representation.
 *
 * @param {any} user
 * @returns {object}
 */
export const sanitizeUser = (user) => {
  if (!user) return null

  const userObj = typeof user.toObject === 'function' ? user.toObject() : { ...user }

  delete userObj.passwordHash
  delete userObj.passwordResetTokenHash
  delete userObj.passwordResetExpiresAt
  delete userObj.emailVerificationTokenHash
  delete userObj.emailVerificationExpiresAt
  delete userObj.__v

  const profileCompleted = Boolean(userObj.profileCompleted ?? userObj.onboardingCompleted)
  const verifiedOwner = isPlatformOwnerUser(userObj)

  return {
    id: userObj._id ? userObj._id.toString() : userObj.id,
    username: userObj.username,
    displayName: userObj.displayName || userObj.name || '',
    name: userObj.name || userObj.displayName || '',
    email: userObj.email,
    avatarUrl: userObj.avatarUrl || userObj.avatar || '',
    bio: userObj.bio || '',
    institution: userObj.institution || '',
    degree: userObj.degree || '',
    academicYear: userObj.academicYear || '',
    role: verifiedOwner ? SUPER_ADMIN_ROLE : userObj.role || 'student',
    visibility: userObj.visibility || 'private',
    timezone: userObj.timezone || 'Asia/Kolkata',
    preferences: userObj.preferences || {
      focusAreas: ['academics'],
      theme: 'dark',
      weekStartsOn: 'monday',
      leaderboardOptIn: true,
      notificationsEnabled: true
    },
    subscriptionStatus: verifiedOwner ? 'premium' : userObj.subscriptionStatus || 'free',
    isPlatformOwner: verifiedOwner,
    isLifetimePremium: verifiedOwner,
    provider: userObj.provider || 'local',
    providerEmail: userObj.providerEmail || null,
    isGoogleLinked: Boolean(userObj.providerSubject),
    isEmailVerified: Boolean(userObj.isEmailVerified),
    profileCompleted,
    onboardingCompleted: Boolean(userObj.onboardingCompleted),
    lastLoginAt: userObj.lastLoginAt || null,
    createdAt: userObj.createdAt,
    updatedAt: userObj.updatedAt
  }
}

/**
 * Retrieves the current authenticated user by their ID.
 *
 * @param {string} userId
 * @returns {Promise<object>}
 */
export const getCurrentUser = async (userId) => {
  if (!userId) {
    throw AppError.unauthorized('Authentication required.')
  }

  const user = await User.findById(userId).select('-passwordHash')
  if (!user) {
    throw AppError.notFound('User account not found.')
  }

  if (!user.isActive) {
    throw AppError.unauthorized('This account has been deactivated.')
  }

  return sanitizeUser(user)
}

const hashOneTimeToken = (rawToken) => {
  return crypto.createHash('sha256').update(String(rawToken)).digest('hex')
}

export const requestEmailVerification = async (userId) => {
  const user = await User.findById(userId).select(
    '+emailVerificationTokenHash +emailVerificationExpiresAt'
  )
  if (!user || !user.isActive) {
    throw AppError.notFound('User account not found.')
  }

  if (user.isEmailVerified) {
    return { alreadyVerified: true, message: 'Your email address is already verified.' }
  }

  const rawToken = crypto.randomBytes(32).toString('hex')
  user.emailVerificationTokenHash = hashOneTimeToken(rawToken)
  user.emailVerificationExpiresAt = new Date(Date.now() + 24 * 60 * 60 * 1000)
  await user.save({ validateBeforeSave: false })

  return {
    alreadyVerified: false,
    message:
      'Verification token issued. Connect an email provider in production to deliver the verification link.'
  }
}

export const verifyEmailWithToken = async ({ token } = {}) => {
  if (!token || typeof token !== 'string' || token.trim().length < 20) {
    throw AppError.badRequest('Invalid or expired verification token.')
  }

  const tokenHash = hashOneTimeToken(token.trim())
  const user = await User.findOne({
    emailVerificationTokenHash: tokenHash,
    emailVerificationExpiresAt: { $gt: new Date() },
    isActive: true
  }).select('+emailVerificationTokenHash +emailVerificationExpiresAt')

  if (!user) {
    throw AppError.badRequest('Invalid or expired verification token.')
  }

  user.isEmailVerified = true
  user.emailVerificationTokenHash = null
  user.emailVerificationExpiresAt = null
  await user.save({ validateBeforeSave: false })

  return { verified: true, user: sanitizeUser(user) }
}

const sanitizeUsernameBase = (email, name) => {
  const source = (name || email.split('@')[0] || 'student')
    .toLowerCase()
    .replace(/[^a-z0-9_]+/g, '_')
    .replace(/^_+|_+$/g, '')
    .replace(/_{2,}/g, '_')

  if (source.length >= 3) return source.slice(0, 18)
  return `student_${source || 'user'}`.slice(0, 18)
}

const buildUniqueGoogleUsername = async (email, name) => {
  const base = sanitizeUsernameBase(email, name)
  for (let attempt = 0; attempt < 8; attempt += 1) {
    const suffix =
      attempt === 0 ? '' : `_${crypto.randomBytes(2).toString('hex')}`
    const candidate = `${base.slice(0, 24 - suffix.length)}${suffix}`
    if (!usernameRegex.test(candidate)) continue
    const existing = await User.findOne({ username: candidate }).select('_id').lean()
    if (!existing) return candidate
  }
  return `u_${crypto.randomBytes(5).toString('hex')}`.slice(0, 24)
}

const buildGoogleDisplayName = (rawName, fallbackUsername) => {
  const trimmed = typeof rawName === 'string' ? rawName.trim() : ''
  if (trimmed.length >= 2) return trimmed.slice(0, 50)
  if (fallbackUsername && fallbackUsername.length >= 2) return fallbackUsername.slice(0, 50)
  return 'Student'
}

/**
 * Authenticates or registers a user via a verified Google ID token.
 * Enforces explicit mode separation when mode is 'login' or 'signup'.
 * Never automatically merges with an existing unlinked account based solely on email.
 */
export const authenticateWithGoogle = async ({ idToken, mode = 'auto' } = {}) => {
  const googleIdentity = await verifyGoogleIdToken(idToken)
  const { sub, email, name, picture } = googleIdentity

  if (!email || !emailRegex.test(email)) {
    throw AppError.unauthorized('Google account did not provide a valid email.', 'INVALID_GOOGLE_EMAIL')
  }

  // 1. Existing user already linked to this Google subject
  const existingGoogleUser = await User.findOne({ providerSubject: sub })
  if (existingGoogleUser) {
    if (mode === 'signup') {
      throw AppError.conflict(
        'An account with this Google profile already exists. Please use Login to access your account.',
        'ACCOUNT_ALREADY_EXISTS'
      )
    }

    if (!existingGoogleUser.isActive) {
      throw AppError.forbidden(
        'This account has been deactivated. Please contact support.',
        'ACCOUNT_DEACTIVATED'
      )
    }

    if (existingGoogleUser.providerEmail !== email) {
      existingGoogleUser.providerEmail = email
    }
    if (!existingGoogleUser.isEmailVerified) {
      existingGoogleUser.isEmailVerified = true
    }
    if (!existingGoogleUser.avatarUrl && picture) {
      existingGoogleUser.avatarUrl = picture
      existingGoogleUser.avatar = picture
    }
    // Preserve completed status for returning legacy/onboarded accounts
    if (!existingGoogleUser.profileCompleted && existingGoogleUser.onboardingCompleted) {
      existingGoogleUser.profileCompleted = true
    }
    // Enforce permanent SUPER_ADMIN + LIFETIME_PREMIUM strictly for verified Google platform owner
    if (isPlatformOwnerUser(existingGoogleUser)) {
      existingGoogleUser.role = SUPER_ADMIN_ROLE
      existingGoogleUser.subscriptionStatus = 'premium'
      existingGoogleUser.isPlatformOwner = true
      existingGoogleUser.isLifetimePremium = true
    }
    existingGoogleUser.lastLoginAt = new Date()
    await existingGoogleUser.save({ validateBeforeSave: false })

    const sanitized = sanitizeUser(existingGoogleUser)
    return {
      user: sanitized,
      tokenVersion: existingGoogleUser.tokenVersion ?? 0,
      isNewUser: false,
      needsProfileCompletion: !sanitized.profileCompleted
    }
  }

  // 2. Never automatically merge into an existing unlinked account purely on matching email
  const existingEmailUser = await User.findOne({ email }).select('_id provider').lean()
  if (existingEmailUser) {
    throw AppError.conflict(
      'An existing account uses this email address. For your security, automatic merging is disabled — please link your Google account through support or your existing verified session.',
      'ACCOUNT_EXISTS_LINK_REQUIRED'
    )
  }

  // 3. Dedicated Login mode must not silently register new accounts
  if (mode === 'login') {
    throw AppError.notFound(
      'No EUPRESIA account found for this Google profile. Please sign up first.',
      'ACCOUNT_NOT_FOUND'
    )
  }

  // 3. Create new student account backed solely by Google identity (profileCompleted: false)
  // Assign SUPER_ADMIN + LIFETIME_PREMIUM strictly when Google cryptographically verified the owner email
  const isVerifiedOwner = isPlatformOwnerEmail(email)
  const username = await buildUniqueGoogleUsername(email, name)
  const displayName = buildGoogleDisplayName(name, username)

  try {
    const newUser = await User.create({
      username,
      email,
      displayName,
      name: displayName,
      avatarUrl: picture,
      avatar: picture,
      provider: 'google',
      providerSubject: sub,
      providerEmail: email,
      passwordHash: null,
      role: isVerifiedOwner ? SUPER_ADMIN_ROLE : 'student',
      subscriptionStatus: isVerifiedOwner ? 'premium' : 'free',
      isPlatformOwner: isVerifiedOwner,
      isLifetimePremium: isVerifiedOwner,
      isActive: true,
      isEmailVerified: true,
      profileCompleted: false,
      onboardingCompleted: false,
      lastLoginAt: new Date(),
      preferences: {
        focusAreas: ['academics'],
        theme: 'dark',
        weekStartsOn: 'monday',
        leaderboardOptIn: true,
        notificationsEnabled: true
      }
    })

    const sanitized = sanitizeUser(newUser)
    return {
      user: sanitized,
      tokenVersion: newUser.tokenVersion ?? 0,
      isNewUser: true,
      needsProfileCompletion: true
    }
  } catch (error) {
    if (error.code === 11000) {
      const keyPattern = error.keyPattern || {}
      if (keyPattern.providerSubject) {
        throw AppError.conflict(
          'This Google account is already linked to another EUPRESIA account.',
          'DUPLICATE_PROVIDER_IDENTITY'
        )
      }
      if (keyPattern.email) {
        throw AppError.conflict(
          'An existing account uses this email address. For your security, automatic merging is disabled.',
          'ACCOUNT_EXISTS_LINK_REQUIRED'
        )
      }
    }
    throw error
  }
}

/**
 * Completes the initial profile for a newly authenticated Google user.
 * Enforces strict backend validation and unique username protection.
 */
export const completeUserProfile = async (userId, { displayName, username } = {}) => {
  const user = await User.findById(userId)
  if (!user || !user.isActive) {
    throw AppError.notFound('User account not found.', 'USER_NOT_FOUND')
  }

  const cleanName = typeof displayName === 'string' ? displayName.trim() : ''
  if (cleanName.length < 2 || cleanName.length > 50) {
    throw AppError.badRequest(
      'Display name must be between 2 and 50 characters.',
      'INVALID_DISPLAY_NAME'
    )
  }

  const cleanUsername = typeof username === 'string' ? username.trim().toLowerCase() : ''
  if (!usernameRegex.test(cleanUsername)) {
    throw AppError.badRequest(
      'Username must be 3–24 characters and contain only lowercase letters, numbers, and underscores.',
      'INVALID_USERNAME'
    )
  }

  if (cleanUsername !== user.username) {
    const existing = await User.findOne({ username: cleanUsername, _id: { $ne: user._id } })
      .select('_id')
      .lean()
    if (existing) {
      throw AppError.conflict('This username is already taken. Please choose another.', 'USERNAME_TAKEN')
    }
  }

  user.displayName = cleanName
  user.name = cleanName
  user.username = cleanUsername
  user.profileCompleted = true

  try {
    await user.save()
  } catch (error) {
    if (error.code === 11000 && error.keyPattern?.username) {
      throw AppError.conflict('This username is already taken. Please choose another.', 'USERNAME_TAKEN')
    }
    throw error
  }

  return sanitizeUser(user)
}

/**
 * Explicitly links a verified Google account to an already authenticated user account.
 * Prevents duplicate provider identities and requires matching verified email.
 */
export const linkGoogleAccount = async (userId, { idToken } = {}) => {
  const user = await User.findById(userId)
  if (!user || !user.isActive) {
    throw AppError.notFound('User account not found.')
  }

  const googleIdentity = await verifyGoogleIdToken(idToken)
  const { sub, email, picture } = googleIdentity

  if (user.providerSubject) {
    if (user.providerSubject === sub) {
      return {
        linked: true,
        alreadyLinked: true,
        user: sanitizeUser(user)
      }
    }
    throw AppError.conflict(
      'Another Google account is already linked to this profile.',
      'GOOGLE_ALREADY_LINKED'
    )
  }

  if (user.email !== email) {
    throw AppError.conflict(
      'The verified Google email must match your existing EUPRESIA account email to link safely.',
      'PROVIDER_EMAIL_MISMATCH'
    )
  }

  const [subjectOwner, otherEmailOwner] = await Promise.all([
    User.findOne({ providerSubject: sub, _id: { $ne: user._id } }).select('_id').lean(),
    User.findOne({ email, _id: { $ne: user._id } }).select('_id').lean()
  ])

  if (subjectOwner) {
    throw AppError.conflict(
      'This Google account is already linked to another EUPRESIA account.',
      'DUPLICATE_PROVIDER_IDENTITY'
    )
  }

  if (otherEmailOwner) {
    throw AppError.conflict(
      'This Google email address belongs to another EUPRESIA account.',
      'PROVIDER_EMAIL_CONFLICT'
    )
  }

  user.providerSubject = sub
  user.providerEmail = email
  if (!user.isEmailVerified) {
    user.isEmailVerified = true
  }
  if (!user.avatarUrl && picture) {
    user.avatarUrl = picture
    user.avatar = picture
  }
  if (isPlatformOwnerEmail(email) && user.providerSubject && user.isEmailVerified) {
    user.provider = 'google'
    user.role = SUPER_ADMIN_ROLE
    user.subscriptionStatus = 'premium'
    user.isPlatformOwner = true
    user.isLifetimePremium = true
  }

  try {
    await user.save()
  } catch (error) {
    if (error.code === 11000 && error.keyPattern?.providerSubject) {
      throw AppError.conflict(
        'This Google account is already linked to another EUPRESIA account.',
        'DUPLICATE_PROVIDER_IDENTITY'
      )
    }
    throw error
  }

  return {
    linked: true,
    alreadyLinked: false,
    user: sanitizeUser(user)
  }
}

export default {
  sanitizeUser,
  getCurrentUser,
  requestEmailVerification,
  verifyEmailWithToken,
  authenticateWithGoogle,
  completeUserProfile,
  linkGoogleAccount
}

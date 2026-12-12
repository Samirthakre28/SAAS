import { User } from '../models/index.js'
import { AppError } from '../utils/errors.js'
import { comparePassword, hashPassword, validatePassword } from '../utils/password.js'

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
  delete userObj.__v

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
    role: userObj.role || 'student',
    visibility: userObj.visibility || 'private',
    timezone: userObj.timezone || 'Asia/Kolkata',
    preferences: userObj.preferences || {
      focusAreas: ['academics'],
      theme: 'dark',
      weekStartsOn: 'monday',
      leaderboardOptIn: true,
      notificationsEnabled: true
    },
    subscriptionStatus: userObj.subscriptionStatus || 'free',
    isEmailVerified: Boolean(userObj.isEmailVerified),
    lastLoginAt: userObj.lastLoginAt || null,
    createdAt: userObj.createdAt,
    updatedAt: userObj.updatedAt
  }
}

/**
 * Validates registration input data.
 *
 * @param {object} input
 * @returns {{ isValid: boolean, error?: string }}
 */
export const validateRegistrationInput = ({ displayName, username, email, password }) => {
  if (!displayName || typeof displayName !== 'string' || displayName.trim().length < 2) {
    return { isValid: false, error: 'Full name / display name must be at least 2 characters long' }
  }
  if (displayName.trim().length > 50) {
    return { isValid: false, error: 'Display name cannot exceed 50 characters' }
  }

  if (!username || typeof username !== 'string') {
    return { isValid: false, error: 'Student username is required' }
  }
  const normalizedUsername = username.trim().toLowerCase()
  if (!usernameRegex.test(normalizedUsername)) {
    return {
      isValid: false,
      error: 'Username must be 3–24 characters and contain only lowercase letters, numbers, and underscores'
    }
  }

  if (!email || typeof email !== 'string') {
    return { isValid: false, error: 'Email address is required' }
  }
  const normalizedEmail = email.trim().toLowerCase()
  if (!emailRegex.test(normalizedEmail)) {
    return { isValid: false, error: 'Please provide a valid email address' }
  }

  const { isValid: isPasswordValid, error: passwordError } = validatePassword(password)
  if (!isPasswordValid) {
    return { isValid: false, error: passwordError }
  }

  return { isValid: true }
}

/**
 * Registers a new student account.
 * Enforces server-controlled role ('student') and subscription ('free').
 * Handles concurrent duplicate registration attempts via MongoDB 11000 error catching.
 *
 * @param {object} input
 * @returns {Promise<{ user: object }>}
 */
export const registerUser = async (input) => {
  const { displayName, username, email, password, institution, degree, academicYear } = input || {}

  // 1. Input validation
  const validation = validateRegistrationInput({ displayName, username, email, password })
  if (!validation.isValid) {
    throw AppError.badRequest(validation.error)
  }

  const normalizedEmail = email.trim().toLowerCase()
  const normalizedUsername = username.trim().toLowerCase()
  const trimmedDisplayName = displayName.trim()

  // 2. Proactive check for existing email or username
  const existingUser = await User.findOne({
    $or: [{ email: normalizedEmail }, { username: normalizedUsername }]
  })

  if (existingUser) {
    if (existingUser.email === normalizedEmail) {
      throw AppError.conflict('An account with this email address already exists.')
    }
    if (existingUser.username === normalizedUsername) {
      throw AppError.conflict('This username is already taken. Please choose another.')
    }
  }

  // 3. Hash password before persisting
  const passwordHash = await hashPassword(password)

  // 4. Construct user document with strictly server-enforced security fields
  try {
    const newUser = await User.create({
      username: normalizedUsername,
      email: normalizedEmail,
      displayName: trimmedDisplayName,
      name: trimmedDisplayName,
      passwordHash,
      role: 'student', // Never trust client-supplied role
      subscriptionStatus: 'free', // Never trust client-supplied subscription
      isActive: true,
      isEmailVerified: false,
      institution: typeof institution === 'string' ? institution.trim().slice(0, 100) : '',
      degree: typeof degree === 'string' ? degree.trim().slice(0, 100) : '',
      academicYear: typeof academicYear === 'string' ? academicYear.trim().slice(0, 50) : '',
      preferences: {
        focusAreas: ['academics'],
        theme: 'dark',
        weekStartsOn: 'monday',
        leaderboardOptIn: true,
        notificationsEnabled: true
      }
    })

    return { user: sanitizeUser(newUser) }
  } catch (error) {
    // 5. Handle potential concurrent race condition where duplicate was inserted between check & create
    if (error.code === 11000) {
      const keyPattern = error.keyPattern || {}
      if (keyPattern.email) {
        throw AppError.conflict('An account with this email address already exists.')
      }
      if (keyPattern.username) {
        throw AppError.conflict('This username is already taken. Please choose another.')
      }
      throw AppError.conflict('Duplicate account credentials detected.')
    }
    throw error
  }
}

/**
 * Authenticates user credentials with email and password.
 * Uses generic invalid-credentials response to avoid account enumeration.
 * Never returns or leaks passwordHash.
 *
 * @param {object} input
 * @returns {Promise<{ user: object }>}
 */
export const loginUser = async ({ email, password }) => {
  // 1. Input validation
  if (!email || typeof email !== 'string' || !password || typeof password !== 'string') {
    throw AppError.badRequest('Email and password are required.')
  }

  const normalizedEmail = email.trim().toLowerCase()
  if (!emailRegex.test(normalizedEmail)) {
    throw AppError.unauthorized('Invalid email or password.')
  }

  const { isValid: isPasswordValid } = validatePassword(password)
  if (!isPasswordValid) {
    // Return standard unauthorized error rather than revealing password requirements
    throw AppError.unauthorized('Invalid email or password.')
  }

  // 2. Query user by normalized email including hidden passwordHash
  const user = await User.findOne({ email: normalizedEmail }).select('+passwordHash')
  if (!user) {
    // Generic message to avoid email enumeration
    throw AppError.unauthorized('Invalid email or password.')
  }

  if (!user.isActive) {
    throw AppError.unauthorized('This account has been deactivated. Please contact support.')
  }

  // 3. Securely compare password hash using bcrypt
  const isMatch = await comparePassword(password, user.passwordHash)
  if (!isMatch) {
    throw AppError.unauthorized('Invalid email or password.')
  }

  // 4. Update last login timestamp asynchronously
  user.lastLoginAt = new Date()
  await user.save({ validateBeforeSave: false })

  return { user: sanitizeUser(user) }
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

export default {
  sanitizeUser,
  validateRegistrationInput,
  registerUser,
  loginUser,
  getCurrentUser
}


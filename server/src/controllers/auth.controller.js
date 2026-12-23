import authService, { sanitizeUser } from '../services/auth.service.js'
import {
  clearAuthCookie,
  generateCsrfToken,
  generateToken,
  setAuthCookie
} from '../utils/token.js'

/**
 * Issues a CSRF token bound to the caller's active user ID or guest context.
 */
export const getCsrfToken = async (req, res, next) => {
  try {
    const seed = req.user?._id?.toString() || 'guest'
    const csrfToken = generateCsrfToken(seed)
    res.setHeader('X-CSRF-Token', csrfToken)
    return res.status(200).json({
      success: true,
      data: { csrfToken }
    })
  } catch (error) {
    next(error)
  }
}

/**
 * Handle user logout.
 * Clears the session cookie using exact matching security parameters.
 */
export const logout = async (req, res, next) => {
  try {
    clearAuthCookie(res)
    const csrfToken = generateCsrfToken('guest')
    res.setHeader('X-CSRF-Token', csrfToken)

    return res.status(200).json({
      success: true,
      message: 'Logged out successfully'
    })
  } catch (error) {
    next(error)
  }
}

/**
 * Handle retrieval of currently authenticated user profile.
 * Protected by requireAuth middleware.
 */
export const getMe = async (req, res, next) => {
  try {
    const user = sanitizeUser(req.user)
    const csrfToken = generateCsrfToken(user.id)
    res.setHeader('X-CSRF-Token', csrfToken)

    return res.status(200).json({
      success: true,
      data: {
        user,
        csrfToken
      }
    })
  } catch (error) {
    next(error)
  }
}

export const requestVerification = async (req, res, next) => {
  try {
    const result = await authService.requestEmailVerification(req.user._id)
    return res.status(200).json({
      success: true,
      message: result.message,
      data: { alreadyVerified: result.alreadyVerified }
    })
  } catch (error) {
    next(error)
  }
}

export const verifyEmail = async (req, res, next) => {
  try {
    const result = await authService.verifyEmailWithToken(req.body || {})
    return res.status(200).json({
      success: true,
      message: 'Your email address has been verified.',
      data: { user: result.user }
    })
  } catch (error) {
    next(error)
  }
}

export const googleAuth = async (req, res, next) => {
  try {
    const { user, tokenVersion, isNewUser, needsProfileCompletion } =
      await authService.authenticateWithGoogle(req.body || {})

    const token = generateToken({ id: user.id, role: user.role, tokenVersion })
    setAuthCookie(res, token)
    const csrfToken = generateCsrfToken(user.id)
    res.setHeader('X-CSRF-Token', csrfToken)

    return res.status(isNewUser ? 201 : 200).json({
      success: true,
      message: isNewUser
        ? 'Account created with Google successfully'
        : 'Signed in with Google successfully',
      data: {
        user,
        csrfToken,
        isNewUser,
        needsProfileCompletion
      }
    })
  } catch (error) {
    next(error)
  }
}

export const completeProfile = async (req, res, next) => {
  try {
    const user = await authService.completeUserProfile(req.user._id, req.body || {})
    return res.status(200).json({
      success: true,
      message: 'Profile completed successfully.',
      data: { user }
    })
  } catch (error) {
    next(error)
  }
}

export const linkGoogle = async (req, res, next) => {
  try {
    const result = await authService.linkGoogleAccount(req.user._id, req.body || {})
    return res.status(200).json({
      success: true,
      message: result.alreadyLinked
        ? 'Google account is already linked.'
        : 'Google account linked safely to your profile.',
      data: {
        user: result.user,
        alreadyLinked: result.alreadyLinked
      }
    })
  } catch (error) {
    next(error)
  }
}

export default {
  getCsrfToken,
  logout,
  getMe,
  requestVerification,
  verifyEmail,
  googleAuth,
  completeProfile,
  linkGoogle
}

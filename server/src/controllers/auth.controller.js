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
 * Handle new user registration.
 * Creates user, generates session token, sets HttpOnly cookie, and returns sanitized profile.
 */
export const register = async (req, res, next) => {
  try {
    const { user, tokenVersion } = await authService.registerUser(req.body)

    // Generate JWT and set HttpOnly session cookie
    const token = generateToken({ id: user.id, role: user.role, tokenVersion })
    setAuthCookie(res, token)
    const csrfToken = generateCsrfToken(user.id)
    res.setHeader('X-CSRF-Token', csrfToken)

    return res.status(201).json({
      success: true,
      message: 'Account registered successfully',
      data: {
        user,
        csrfToken
      }
    })
  } catch (error) {
    next(error)
  }
}

/**
 * Handle user login.
 * Validates credentials, sets HttpOnly session cookie, and returns sanitized profile.
 */
export const login = async (req, res, next) => {
  try {
    const { user, tokenVersion } = await authService.loginUser(req.body)

    // Generate JWT and set HttpOnly session cookie
    const token = generateToken({ id: user.id, role: user.role, tokenVersion })
    setAuthCookie(res, token)
    const csrfToken = generateCsrfToken(user.id)
    res.setHeader('X-CSRF-Token', csrfToken)

    return res.status(200).json({
      success: true,
      message: 'Logged in successfully',
      data: {
        user,
        csrfToken
      }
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
    // req.user is verified and attached by requireAuth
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

export const forgotPassword = async (req, res, next) => {
  try {
    const result = await authService.requestPasswordReset(req.body || {})
    return res.status(200).json({
      success: true,
      message: result.message
    })
  } catch (error) {
    next(error)
  }
}

export const resetPassword = async (req, res, next) => {
  try {
    await authService.resetPasswordWithToken(req.body || {})
    return res.status(200).json({
      success: true,
      message: 'Your password has been reset. You can now log in with your new password.'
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

export default {
  getCsrfToken,
  register,
  login,
  logout,
  getMe,
  forgotPassword,
  resetPassword,
  requestVerification,
  verifyEmail
}


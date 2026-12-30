import { User } from '../models/index.js'
import authService, { sanitizeUser } from '../services/auth.service.js'
import {
  AUTH_COOKIE_NAME,
  clearAuthCookie,
  generateCsrfToken,
  generateToken,
  setAuthCookie,
  verifyToken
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
 * Safe session hydration endpoint for SPA startup.
 * Always returns 200 so logged-out visitors do not trigger a noisy 401 console error.
 * Leaves GET /api/auth/me strictly protected (401 when unauthenticated).
 */
export const getSession = async (req, res, next) => {
  try {
    let token = req.cookies?.[AUTH_COOKIE_NAME]
    if (!token && req.headers.authorization?.startsWith('Bearer ')) {
      token = req.headers.authorization.split(' ')[1]
    }

    if (!token) {
      const csrfToken = generateCsrfToken('guest')
      res.setHeader('X-CSRF-Token', csrfToken)
      return res.status(200).json({
        success: true,
        data: { authenticated: false, user: null, csrfToken }
      })
    }

    let decoded
    try {
      decoded = verifyToken(token)
    } catch {
      clearAuthCookie(res)
      const csrfToken = generateCsrfToken('guest')
      res.setHeader('X-CSRF-Token', csrfToken)
      return res.status(200).json({
        success: true,
        data: { authenticated: false, user: null, csrfToken }
      })
    }

    const user = decoded?.userId
      ? await User.findById(decoded.userId).select('-passwordHash').lean()
      : null

    const currentTokenVersion = user?.tokenVersion ?? 0
    const tokenVersion = decoded?.tv ?? 0
    const isPasswordRevoked =
      user?.passwordChangedAt &&
      decoded?.iat &&
      decoded.iat * 1000 < new Date(user.passwordChangedAt).getTime() - 1000

    if (!user || !user.isActive || tokenVersion !== currentTokenVersion || isPasswordRevoked) {
      clearAuthCookie(res)
      const csrfToken = generateCsrfToken('guest')
      res.setHeader('X-CSRF-Token', csrfToken)
      return res.status(200).json({
        success: true,
        data: { authenticated: false, user: null, csrfToken }
      })
    }

    const sanitized = sanitizeUser(user)
    // Rolling session renewal: silently refresh cookie when valid JWT is older than 24h
    const nowSec = Math.floor(Date.now() / 1000)
    if (decoded?.iat && nowSec - decoded.iat > 24 * 60 * 60) {
      const refreshedToken = generateToken({
        id: sanitized.id,
        role: sanitized.role,
        tokenVersion: currentTokenVersion
      })
      setAuthCookie(res, refreshedToken)
    }
    const csrfToken = generateCsrfToken(sanitized.id)
    res.setHeader('X-CSRF-Token', csrfToken)
    return res.status(200).json({
      success: true,
      data: { authenticated: true, user: sanitized, csrfToken }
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
  getSession,
  logout,
  getMe,
  requestVerification,
  verifyEmail,
  googleAuth,
  completeProfile,
  linkGoogle
}

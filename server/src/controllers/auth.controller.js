import authService, { sanitizeUser } from '../services/auth.service.js'
import { clearAuthCookie, generateToken, setAuthCookie } from '../utils/token.js'

/**
 * Handle new user registration.
 * Creates user, generates session token, sets HttpOnly cookie, and returns sanitized profile.
 */
export const register = async (req, res, next) => {
  try {
    const { user } = await authService.registerUser(req.body)

    // Generate JWT and set HttpOnly session cookie
    const token = generateToken(user)
    setAuthCookie(res, token)

    return res.status(201).json({
      success: true,
      message: 'Account registered successfully',
      data: {
        user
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
    const { user } = await authService.loginUser(req.body)

    // Generate JWT and set HttpOnly session cookie
    const token = generateToken(user)
    setAuthCookie(res, token)

    return res.status(200).json({
      success: true,
      message: 'Logged in successfully',
      data: {
        user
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

    return res.status(200).json({
      success: true,
      data: {
        user
      }
    })
  } catch (error) {
    next(error)
  }
}

export default {
  register,
  login,
  logout,
  getMe
}


import { SUPER_ADMIN_ROLE, isPlatformOwnerUser } from '../config/owner.js'
import { User } from '../models/index.js'
import { AppError } from '../utils/errors.js'
import { AUTH_COOKIE_NAME, verifyToken } from '../utils/token.js'

/**
 * Middleware to require valid session authentication.
 * Extracts token from HttpOnly cookie or Authorization Bearer header.
 * Verifies the token signature, checks expiry, and loads the active user record from MongoDB.
 */
export const requireAuth = async (req, res, next) => {
  try {
    // 1. Extract token from HttpOnly cookie or Bearer header
    let token = req.cookies?.[AUTH_COOKIE_NAME]

    if (!token && req.headers.authorization?.startsWith('Bearer ')) {
      token = req.headers.authorization.split(' ')[1]
    }

    if (!token) {
      return next(new AppError('Authentication required. Please log in.', 401))
    }

    // 2. Verify token signature and expiration
    let decoded
    try {
      decoded = verifyToken(token)
    } catch (err) {
      if (err.name === 'TokenExpiredError') {
        return next(new AppError('Your session has expired. Please log in again.', 401))
      }
      return next(new AppError('Invalid authentication token. Please log in again.', 401))
    }

    if (!decoded || !decoded.userId) {
      return next(new AppError('Invalid authentication payload.', 401))
    }

    // 3. Load active user from database using .lean() to skip Mongoose hydration on every request
    const user = await User.findById(decoded.userId).select('-passwordHash').lean()
    if (!user) {
      return next(new AppError('Account not found. It may have been deleted.', 401))
    }

    if (!user.isActive) {
      return next(new AppError('This account has been deactivated.', 401))
    }

    // Check token version & password change timestamp for session revocation
    const currentTokenVersion = user.tokenVersion ?? 0
    const tokenVersion = decoded.tv ?? 0
    if (tokenVersion !== currentTokenVersion) {
      return next(new AppError('Your session is no longer valid. Please log in again.', 401))
    }

    if (
      user.passwordChangedAt &&
      decoded.iat &&
      decoded.iat * 1000 < new Date(user.passwordChangedAt).getTime() - 1000
    ) {
      return next(new AppError('Your session expired after a security update. Please log in again.', 401))
    }

    // Attach string id mirror expected by controllers while keeping plain lean object
    user.id = user._id.toString()

    // 4. Attach authenticated user to request context
    req.user = user
    next()
  } catch (error) {
    next(error)
  }
}

/**
 * Middleware to restrict route access strictly to users with the 'admin' or 'SUPER_ADMIN' role in MongoDB
 * (or the verified Google platform owner). Never trusts client-supplied roles.
 */
export const requireAdmin = (req, res, next) => {
  if (!req.user) {
    return next(new AppError('Authentication required.', 401))
  }

  const isOwner = isPlatformOwnerUser(req.user)
  if (req.user.role !== 'admin' && req.user.role !== SUPER_ADMIN_ROLE && !isOwner) {
    return next(new AppError('Access denied. Administrator privileges required.', 403))
  }

  next()
}

/**
 * Middleware to restrict route access strictly to the verified Google platform owner (SUPER_ADMIN).
 * Never trusts client-supplied roles or emails.
 */
export const requireSuperAdmin = (req, res, next) => {
  if (!req.user) {
    return next(new AppError('Authentication required.', 401))
  }

  if (!isPlatformOwnerUser(req.user) || req.user.role !== SUPER_ADMIN_ROLE) {
    return next(new AppError('Access denied. Platform owner privileges required.', 403))
  }

  next()
}

export default {
  requireAuth,
  requireAdmin,
  requireSuperAdmin
}


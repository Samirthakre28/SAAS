import { Router } from 'express'
import authController from '../controllers/auth.controller.js'
import { requireAuth } from '../middleware/auth.middleware.js'
import {
  authRateLimiter,
  forgotPasswordRateLimiter,
  resetPasswordRateLimiter,
  verifyEmailRateLimiter
} from '../middleware/rateLimiter.js'

const router = Router()

// Public CSRF bootstrap endpoint for cross-origin SPA sessions
router.get('/csrf-token', authController.getCsrfToken)

// Public endpoints protected with dedicated authentication rate limiting
router.post('/register', authRateLimiter, authController.register)
router.post('/login', authRateLimiter, authController.login)
router.post('/forgot-password', forgotPasswordRateLimiter, authController.forgotPassword)
router.post('/reset-password', resetPasswordRateLimiter, authController.resetPassword)
router.post('/verify-email', verifyEmailRateLimiter, authController.verifyEmail)

// Session termination endpoint (not subject to login rate limiter)
router.post('/logout', authController.logout)

// Current authenticated user profile & verification request
router.get('/me', requireAuth, authController.getMe)
router.post('/request-verification', requireAuth, verifyEmailRateLimiter, authController.requestVerification)

export default router


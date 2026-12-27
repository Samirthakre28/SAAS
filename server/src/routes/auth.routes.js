import { Router } from 'express'
import authController from '../controllers/auth.controller.js'
import { requireAuth } from '../middleware/auth.middleware.js'
import {
  authRateLimiter,
  verifyEmailRateLimiter
} from '../middleware/rateLimiter.js'
import {
  validateCompleteProfileBody,
  validateGoogleAuthBody,
  validateGoogleLinkBody
} from '../validators/auth.validator.js'

const router = Router()

// Public CSRF bootstrap & quiet session-check endpoints for SPA startup
router.get('/csrf-token', authController.getCsrfToken)
router.get('/session', authController.getSession)

// Google-only authentication endpoint (protected with dedicated rate limiting)
router.post('/google', authRateLimiter, validateGoogleAuthBody, authController.googleAuth)

// Email verification endpoint (for legacy unverified accounts)
router.post('/verify-email', verifyEmailRateLimiter, authController.verifyEmail)

// Session termination endpoint (not subject to login rate limiter)
router.post('/logout', authController.logout)

// Current authenticated user profile, profile completion & safe Google account linking
router.get('/me', requireAuth, authController.getMe)
router.post(
  '/complete-profile',
  requireAuth,
  authRateLimiter,
  validateCompleteProfileBody,
  authController.completeProfile
)
router.post('/request-verification', requireAuth, verifyEmailRateLimiter, authController.requestVerification)
router.post('/google/link', requireAuth, authRateLimiter, validateGoogleLinkBody, authController.linkGoogle)

export default router

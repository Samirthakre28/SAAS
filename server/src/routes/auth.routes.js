import { Router } from 'express'
import authController from '../controllers/auth.controller.js'
import { requireAuth } from '../middleware/auth.middleware.js'
import { authRateLimiter } from '../middleware/rateLimiter.js'

const router = Router()

// Public endpoints protected with dedicated authentication rate limiting
router.post('/register', authRateLimiter, authController.register)
router.post('/login', authRateLimiter, authController.login)

// Session termination endpoint (not subject to login rate limiter)
router.post('/logout', authController.logout)

// Current authenticated user profile
router.get('/me', requireAuth, authController.getMe)

export default router


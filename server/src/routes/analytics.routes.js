import { Router } from 'express'
import analyticsController from '../controllers/analytics.controller.js'
import { requireAuth } from '../middleware/auth.middleware.js'

const router = Router()

router.use(requireAuth)

router.get('/score', analyticsController.getScore)
router.get('/summary', analyticsController.getSummary)

export default router

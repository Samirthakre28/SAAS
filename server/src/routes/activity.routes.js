import { Router } from 'express'
import activityController from '../controllers/activity.controller.js'
import { requireAuth } from '../middleware/auth.middleware.js'

const router = Router()

router.use(requireAuth)

router.get('/heatmap', activityController.getHeatmap)

export default router

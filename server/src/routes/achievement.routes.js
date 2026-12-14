import { Router } from 'express'
import { getAchievements } from '../controllers/achievement.controller.js'
import { requireAuth } from '../middleware/auth.middleware.js'

const achievementRouter = Router()

achievementRouter.use(requireAuth)
achievementRouter.get('/', getAchievements)

export default achievementRouter

import { Router } from 'express'
import { getLeaderboard } from '../controllers/leaderboard.controller.js'
import { requireAuth } from '../middleware/auth.middleware.js'

const leaderboardRouter = Router()

leaderboardRouter.use(requireAuth)
leaderboardRouter.get('/', getLeaderboard)

export default leaderboardRouter

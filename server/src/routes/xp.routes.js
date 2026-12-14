import { Router } from 'express'
import { getXpSummary } from '../controllers/xp.controller.js'
import { requireAuth } from '../middleware/auth.middleware.js'

const xpRouter = Router()

xpRouter.use(requireAuth)
xpRouter.get('/summary', getXpSummary)

export default xpRouter

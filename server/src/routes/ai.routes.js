import { Router } from 'express'
import { getContext, sendChatMessage } from '../controllers/aiCoach.controller.js'
import { requireAuth } from '../middleware/auth.middleware.js'

const aiRouter = Router()

aiRouter.use(requireAuth)
aiRouter.get('/coach/context', getContext)
aiRouter.post('/coach/chat', sendChatMessage)

export default aiRouter

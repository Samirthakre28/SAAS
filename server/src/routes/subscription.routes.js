import { Router } from 'express'
import {
  getCurrentSubscription,
  getHistory,
  getPlans
} from '../controllers/subscription.controller.js'
import { requireAuth } from '../middleware/auth.middleware.js'

const subscriptionRouter = Router()

subscriptionRouter.get('/plans', getPlans)
subscriptionRouter.get('/current', requireAuth, getCurrentSubscription)
subscriptionRouter.get('/history', requireAuth, getHistory)

export default subscriptionRouter

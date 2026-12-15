import { Router } from 'express'
import achievementRoutes from './achievement.routes.js'
import activityRoutes from './activity.routes.js'
import analyticsRoutes from './analytics.routes.js'
import authRoutes from './auth.routes.js'
import focusRoutes from './focus.routes.js'
import friendRoutes from './friend.routes.js'
import goalRoutes from './goal.routes.js'
import habitRoutes from './habit.routes.js'
import healthRoutes from './health.routes.js'
import leaderboardRoutes from './leaderboard.routes.js'
import paymentRoutes from './payment.routes.js'
import subscriptionRoutes from './subscription.routes.js'
import taskRoutes from './task.routes.js'
import userRoutes from './user.routes.js'
import xpRoutes from './xp.routes.js'

const apiRouter = Router()

apiRouter.use('/health', healthRoutes)
apiRouter.use('/auth', authRoutes)
apiRouter.use('/habits', habitRoutes)
apiRouter.use('/goals', goalRoutes)
apiRouter.use('/tasks', taskRoutes)
apiRouter.use('/focus', focusRoutes)
apiRouter.use('/analytics', analyticsRoutes)
apiRouter.use('/activity', activityRoutes)
apiRouter.use('/xp', xpRoutes)
apiRouter.use('/achievements', achievementRoutes)
apiRouter.use('/friends', friendRoutes)
apiRouter.use('/leaderboard', leaderboardRoutes)
apiRouter.use('/subscriptions', subscriptionRoutes)
apiRouter.use('/payments', paymentRoutes)
apiRouter.use('/users', userRoutes)

export default apiRouter

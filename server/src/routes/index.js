import { Router } from 'express'
import activityRoutes from './activity.routes.js'
import analyticsRoutes from './analytics.routes.js'
import authRoutes from './auth.routes.js'
import focusRoutes from './focus.routes.js'
import habitRoutes from './habit.routes.js'
import healthRoutes from './health.routes.js'
import taskRoutes from './task.routes.js'

const apiRouter = Router()

apiRouter.use('/health', healthRoutes)
apiRouter.use('/auth', authRoutes)
apiRouter.use('/habits', habitRoutes)
apiRouter.use('/tasks', taskRoutes)
apiRouter.use('/focus', focusRoutes)
apiRouter.use('/analytics', analyticsRoutes)
apiRouter.use('/activity', activityRoutes)

export default apiRouter

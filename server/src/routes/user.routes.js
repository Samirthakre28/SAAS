import { Router } from 'express'
import {
  getExportData,
  getProfile,
  patchProfile,
  postDeactivateAccount,
  postDeleteAccount
} from '../controllers/user.controller.js'
import { requireAuth } from '../middleware/auth.middleware.js'
import { sensitiveAccountRateLimiter } from '../middleware/rateLimiter.js'

const userRouter = Router()

userRouter.use(requireAuth)
userRouter.get('/profile', getProfile)
userRouter.get('/export', getExportData)
userRouter.patch('/profile', patchProfile)
userRouter.post('/deactivate', sensitiveAccountRateLimiter, postDeactivateAccount)
userRouter.post('/delete-account', sensitiveAccountRateLimiter, postDeleteAccount)

export default userRouter

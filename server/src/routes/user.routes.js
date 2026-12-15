import { Router } from 'express'
import {
  getProfile,
  patchProfile,
  postChangePassword,
  postDeactivateAccount,
  postDeleteAccount
} from '../controllers/user.controller.js'
import { requireAuth } from '../middleware/auth.middleware.js'
import { sensitiveAccountRateLimiter } from '../middleware/rateLimiter.js'

const userRouter = Router()

userRouter.use(requireAuth)
userRouter.get('/profile', getProfile)
userRouter.patch('/profile', patchProfile)
userRouter.post('/change-password', sensitiveAccountRateLimiter, postChangePassword)
userRouter.post('/deactivate', sensitiveAccountRateLimiter, postDeactivateAccount)
userRouter.post('/delete-account', sensitiveAccountRateLimiter, postDeleteAccount)

export default userRouter

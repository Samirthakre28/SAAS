import { Router } from 'express'
import {
  getProfile,
  patchProfile,
  postChangePassword,
  postDeactivateAccount
} from '../controllers/user.controller.js'
import { requireAuth } from '../middleware/auth.middleware.js'

const userRouter = Router()

userRouter.use(requireAuth)
userRouter.get('/profile', getProfile)
userRouter.patch('/profile', patchProfile)
userRouter.post('/change-password', postChangePassword)
userRouter.post('/deactivate', postDeactivateAccount)

export default userRouter

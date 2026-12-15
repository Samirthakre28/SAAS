import { Router } from 'express'
import {
  acceptRequest,
  cancelRequest,
  createFriendRequest,
  deleteFriend,
  listFriends,
  rejectRequest,
  searchUsers
} from '../controllers/friend.controller.js'
import { requireAuth } from '../middleware/auth.middleware.js'
import { socialSearchRateLimiter } from '../middleware/rateLimiter.js'
import {
  validateFriendRequestBody,
  validateFriendshipIdParam
} from '../validators/friend.validator.js'

const friendRouter = Router()

friendRouter.use(requireAuth)

friendRouter.get('/', listFriends)
friendRouter.get('/search', socialSearchRateLimiter, searchUsers)
friendRouter.post('/request', socialSearchRateLimiter, validateFriendRequestBody, createFriendRequest)
friendRouter.post('/:friendshipId/accept', validateFriendshipIdParam, acceptRequest)
friendRouter.post('/:friendshipId/reject', validateFriendshipIdParam, rejectRequest)
friendRouter.delete('/:friendshipId/cancel', validateFriendshipIdParam, cancelRequest)
friendRouter.delete('/:friendshipId', validateFriendshipIdParam, deleteFriend)

export default friendRouter

import {
  acceptFriendRequest,
  cancelOutgoingRequest,
  getFriendsOverview,
  rejectFriendRequest,
  removeFriend,
  searchUsersByUsername,
  sendFriendRequest
} from '../services/friend.service.js'

export const listFriends = async (req, res, next) => {
  try {
    const data = await getFriendsOverview(req.user.id)
    return res.status(200).json({ success: true, data })
  } catch (error) {
    return next(error)
  }
}

export const searchUsers = async (req, res, next) => {
  try {
    const users = await searchUsersByUsername(req.user.id, req.query.q)
    return res.status(200).json({ success: true, data: { users } })
  } catch (error) {
    return next(error)
  }
}

export const createFriendRequest = async (req, res, next) => {
  try {
    const result = await sendFriendRequest(req.user.id, req.body)
    return res.status(201).json({ success: true, data: result })
  } catch (error) {
    return next(error)
  }
}

export const acceptRequest = async (req, res, next) => {
  try {
    const result = await acceptFriendRequest(req.user.id, req.params.friendshipId)
    return res.status(200).json({ success: true, data: result })
  } catch (error) {
    return next(error)
  }
}

export const rejectRequest = async (req, res, next) => {
  try {
    const result = await rejectFriendRequest(req.user.id, req.params.friendshipId)
    return res.status(200).json({ success: true, data: result })
  } catch (error) {
    return next(error)
  }
}

export const cancelRequest = async (req, res, next) => {
  try {
    const result = await cancelOutgoingRequest(req.user.id, req.params.friendshipId)
    return res.status(200).json({ success: true, data: result })
  } catch (error) {
    return next(error)
  }
}

export const deleteFriend = async (req, res, next) => {
  try {
    const result = await removeFriend(req.user.id, req.params.friendshipId)
    return res.status(200).json({ success: true, data: result })
  } catch (error) {
    return next(error)
  }
}

export default {
  listFriends,
  searchUsers,
  createFriendRequest,
  acceptRequest,
  rejectRequest,
  cancelRequest,
  deleteFriend
}

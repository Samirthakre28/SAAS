import mongoose from 'mongoose'
import { Friendship, User } from '../models/index.js'
import { DEFAULT_TIMEZONE } from '../utils/date.js'
import { AppError } from '../utils/errors.js'
import { getBulkUserXpStats, getWeekDateBounds } from './xp.service.js'

const escapeRegex = (str) => str.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')

const buildPairHash = (idA, idB) => {
  const a = idA.toString()
  const b = idB.toString()
  return a < b ? `${a}_${b}` : `${b}_${a}`
}

const formatPublicUserSummary = (userDoc, xpStats = null, { isFriend = false } = {}) => {
  const isPrivate = userDoc.visibility === 'private'
  const showDetails = !isPrivate || isFriend

  return {
    id: userDoc._id.toString(),
    username: userDoc.username,
    displayName: userDoc.displayName || userDoc.name || userDoc.username,
    avatarUrl: userDoc.avatarUrl || userDoc.avatar || '',
    institution: showDetails && !isPrivate ? userDoc.institution || '' : '',
    bio: showDetails && !isPrivate ? userDoc.bio || '' : '',
    visibility: userDoc.visibility || 'private',
    level: xpStats?.level || 1,
    rankTitle: xpStats?.rankTitle || 'Starter',
    totalXp: !isPrivate || isFriend ? xpStats?.totalXp ?? 0 : null,
    weeklyXp: !isPrivate || isFriend ? xpStats?.weeklyXp ?? 0 : null
  }
}

export const getFriendsOverview = async (userId) => {
  const currentUser = await User.findById(userId)
    .select('timezone preferences.weekStartsOn')
    .lean()
  if (!currentUser) {
    throw new AppError('User account not found', 404, 'USER_NOT_FOUND')
  }

  const weekBounds = getWeekDateBounds(
    currentUser.timezone || DEFAULT_TIMEZONE,
    currentUser.preferences?.weekStartsOn || 'monday'
  )

  const friendships = await Friendship.find({
    $or: [{ requesterId: userId }, { addresseeId: userId }],
    status: { $in: ['accepted', 'pending'] }
  })
    .sort({ updatedAt: -1 })
    .lean()

  const relatedUserIds = new Set()
  for (const f of friendships) {
    const otherId =
      f.requesterId.toString() === userId.toString()
        ? f.addresseeId.toString()
        : f.requesterId.toString()
    relatedUserIds.add(otherId)
  }

  const relatedUsers = await User.find({
    _id: { $in: Array.from(relatedUserIds) },
    isActive: true
  })
    .select('username displayName name avatarUrl avatar institution bio visibility')
    .lean()

  const userMap = new Map(relatedUsers.map((u) => [u._id.toString(), u]))
  const xpStatsMap = await getBulkUserXpStats(Array.from(relatedUserIds), weekBounds)

  const friends = []
  const incomingRequests = []
  const outgoingRequests = []

  for (const f of friendships) {
    const isRequester = f.requesterId.toString() === userId.toString()
    const otherId = isRequester ? f.addresseeId.toString() : f.requesterId.toString()
    const otherUser = userMap.get(otherId)
    if (!otherUser) continue

    const xpStats = xpStatsMap.get(otherId)

    if (f.status === 'accepted') {
      friends.push({
        friendshipId: f._id.toString(),
        connectedAt: f.updatedAt || f.createdAt,
        ...formatPublicUserSummary(otherUser, xpStats, { isFriend: true })
      })
    } else if (f.status === 'pending') {
      const requestItem = {
        friendshipId: f._id.toString(),
        createdAt: f.createdAt,
        ...formatPublicUserSummary(otherUser, xpStats, { isFriend: false })
      }
      if (isRequester) {
        outgoingRequests.push(requestItem)
      } else {
        incomingRequests.push(requestItem)
      }
    }
  }

  return {
    friends,
    incomingRequests,
    outgoingRequests,
    counts: {
      friends: friends.length,
      incoming: incomingRequests.length,
      outgoing: outgoingRequests.length
    }
  }
}

export const searchUsersByUsername = async (userId, rawQuery = '') => {
  const query = String(rawQuery || '').trim().toLowerCase().replace(/^@+/, '').slice(0, 24)
  if (query.length < 2 || !/^[a-z0-9_]+$/.test(query)) {
    return []
  }

  const escaped = escapeRegex(query)

  // Privacy rule: private accounts only appear on exact username match; friends/public appear on prefix/substring match
  const matchedUsers = await User.find({
    _id: { $ne: userId },
    isActive: true,
    $or: [
      {
        visibility: { $in: ['public', 'friends'] },
        username: { $regex: escaped, $options: 'i' }
      },
      {
        visibility: 'private',
        username: query
      }
    ]
  })
    .select('username displayName name avatarUrl avatar institution visibility')
    .limit(15)
    .lean()

  if (matchedUsers.length === 0) return []

  const matchedIds = matchedUsers.map((u) => u._id)
  const existingFriendships = await Friendship.find({
    $or: [
      { requesterId: userId, addresseeId: { $in: matchedIds } },
      { addresseeId: userId, requesterId: { $in: matchedIds } }
    ]
  }).lean()

  const relMap = new Map()
  for (const f of existingFriendships) {
    const isRequester = f.requesterId.toString() === userId.toString()
    const otherId = isRequester ? f.addresseeId.toString() : f.requesterId.toString()
    let relStatus = f.status
    if (f.status === 'pending') {
      relStatus = isRequester ? 'outgoing_pending' : 'incoming_pending'
    }
    relMap.set(otherId, {
      friendshipId: f._id.toString(),
      status: relStatus
    })
  }

  const weekBounds = getWeekDateBounds(DEFAULT_TIMEZONE, 'monday')
  const xpStatsMap = await getBulkUserXpStats(matchedIds, weekBounds)

  return matchedUsers.map((u) => {
    const idStr = u._id.toString()
    const rel = relMap.get(idStr)
    const isFriend = rel?.status === 'accepted'
    return {
      ...formatPublicUserSummary(u, xpStatsMap.get(idStr), { isFriend }),
      relationshipStatus: rel?.status || 'none',
      friendshipId: rel?.friendshipId || null
    }
  })
}

export const sendFriendRequest = async (userId, { addresseeId, username }) => {
  let targetUser = null
  if (addresseeId) {
    if (!mongoose.Types.ObjectId.isValid(addresseeId)) {
      throw new AppError('Invalid target user ID', 400, 'INVALID_USER_ID')
    }
    targetUser = await User.findOne({ _id: addresseeId, isActive: true })
      .select('username displayName name avatarUrl avatar institution visibility')
      .lean()
  } else if (username) {
    const cleanUsername = String(username).trim().toLowerCase().replace(/^@+/, '')
    targetUser = await User.findOne({ username: cleanUsername, isActive: true })
      .select('username displayName name avatarUrl avatar institution visibility')
      .lean()
  } else {
    throw new AppError('Either addresseeId or username is required', 400, 'VALIDATION_ERROR')
  }

  if (!targetUser) {
    throw new AppError('Target student account not found', 404, 'USER_NOT_FOUND')
  }

  if (targetUser._id.toString() === userId.toString()) {
    throw new AppError('You cannot send a friend request to yourself', 400, 'SELF_FRIENDSHIP_PROHIBITED')
  }

  const pairHash = buildPairHash(userId, targetUser._id)
  const existing = await Friendship.findOne({ pairHash })

  if (existing) {
    if (existing.status === 'accepted') {
      throw new AppError('You are already friends with this student', 409, 'ALREADY_FRIENDS')
    }
    if (existing.status === 'pending') {
      throw new AppError('A pending friend request already exists between you', 409, 'REQUEST_ALREADY_PENDING')
    }
    if (existing.status === 'blocked') {
      throw new AppError('Cannot send friend request to this user', 403, 'FRIENDSHIP_BLOCKED')
    }

    // Re-open previously rejected request cleanly
    existing.requesterId = userId
    existing.addresseeId = targetUser._id
    existing.status = 'pending'
    await existing.save()

    return {
      friendshipId: existing._id.toString(),
      status: existing.status,
      addressee: formatPublicUserSummary(targetUser, null, { isFriend: false })
    }
  }

  const created = await Friendship.create({
    requesterId: userId,
    addresseeId: targetUser._id,
    pairHash,
    status: 'pending'
  })

  return {
    friendshipId: created._id.toString(),
    status: created.status,
    addressee: formatPublicUserSummary(targetUser, null, { isFriend: false })
  }
}

export const acceptFriendRequest = async (userId, friendshipId) => {
  const friendship = await Friendship.findById(friendshipId)
  if (!friendship) {
    throw new AppError('Friend request not found', 404, 'FRIENDSHIP_NOT_FOUND')
  }
  if (friendship.addresseeId.toString() !== userId.toString()) {
    throw new AppError('Only the recipient can accept this friend request', 403, 'FORBIDDEN')
  }
  if (friendship.status !== 'pending') {
    throw new AppError('Only pending friend requests can be accepted', 400, 'INVALID_FRIENDSHIP_STATE')
  }

  friendship.status = 'accepted'
  await friendship.save()

  return {
    friendshipId: friendship._id.toString(),
    status: friendship.status
  }
}

export const rejectFriendRequest = async (userId, friendshipId) => {
  const friendship = await Friendship.findById(friendshipId)
  if (!friendship) {
    throw new AppError('Friend request not found', 404, 'FRIENDSHIP_NOT_FOUND')
  }
  if (friendship.addresseeId.toString() !== userId.toString()) {
    throw new AppError('Only the recipient can reject this friend request', 403, 'FORBIDDEN')
  }
  if (friendship.status !== 'pending') {
    throw new AppError('Only pending friend requests can be rejected', 400, 'INVALID_FRIENDSHIP_STATE')
  }

  friendship.status = 'rejected'
  await friendship.save()

  return {
    friendshipId: friendship._id.toString(),
    status: friendship.status
  }
}

export const cancelOutgoingRequest = async (userId, friendshipId) => {
  const friendship = await Friendship.findById(friendshipId)
  if (!friendship) {
    throw new AppError('Friend request not found', 404, 'FRIENDSHIP_NOT_FOUND')
  }
  if (friendship.requesterId.toString() !== userId.toString()) {
    throw new AppError('Only the sender can cancel this outgoing request', 403, 'FORBIDDEN')
  }
  if (friendship.status !== 'pending') {
    throw new AppError('Only pending friend requests can be cancelled', 400, 'INVALID_FRIENDSHIP_STATE')
  }

  await Friendship.deleteOne({ _id: friendship._id })

  return {
    friendshipId: friendshipId.toString(),
    cancelled: true
  }
}

export const removeFriend = async (userId, friendshipId) => {
  const friendship = await Friendship.findById(friendshipId)
  if (!friendship) {
    throw new AppError('Friendship not found', 404, 'FRIENDSHIP_NOT_FOUND')
  }
  const isParticipant =
    friendship.requesterId.toString() === userId.toString() ||
    friendship.addresseeId.toString() === userId.toString()

  if (!isParticipant) {
    throw new AppError('You are not authorized to remove this friendship', 403, 'FORBIDDEN')
  }
  if (friendship.status !== 'accepted') {
    throw new AppError('Only accepted friendships can be removed', 400, 'INVALID_FRIENDSHIP_STATE')
  }

  await Friendship.deleteOne({ _id: friendship._id })

  return {
    friendshipId: friendshipId.toString(),
    removed: true
  }
}

export default {
  getFriendsOverview,
  searchUsersByUsername,
  sendFriendRequest,
  acceptFriendRequest,
  rejectFriendRequest,
  cancelOutgoingRequest,
  removeFriend
}

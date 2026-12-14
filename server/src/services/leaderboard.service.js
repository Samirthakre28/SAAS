import { Friendship, User } from '../models/index.js'
import { DEFAULT_TIMEZONE } from '../utils/date.js'
import { AppError } from '../utils/errors.js'
import { getBulkUserXpStats, getWeekDateBounds } from './xp.service.js'

export const getWeeklyLeaderboard = async (userId, { scope = 'friends', limit = 50 } = {}) => {
  const normalizedScope = scope === 'global' ? 'global' : 'friends'
  const currentUser = await User.findById(userId)
    .select(
      'username displayName name avatarUrl avatar institution visibility timezone preferences.weekStartsOn preferences.leaderboardOptIn'
    )
    .lean()

  if (!currentUser) {
    throw new AppError('User account not found', 404, 'USER_NOT_FOUND')
  }

  const weekBounds = getWeekDateBounds(
    currentUser.timezone || DEFAULT_TIMEZONE,
    currentUser.preferences?.weekStartsOn || 'monday'
  )

  let candidateUsers = []
  const friendIdsSet = new Set()

  const acceptedFriendships = await Friendship.find({
    $or: [{ requesterId: userId }, { addresseeId: userId }],
    status: 'accepted'
  })
    .select('requesterId addresseeId')
    .lean()

  for (const f of acceptedFriendships) {
    const otherId =
      f.requesterId.toString() === userId.toString()
        ? f.addresseeId.toString()
        : f.requesterId.toString()
    friendIdsSet.add(otherId)
  }

  if (normalizedScope === 'friends') {
    const ids = [userId, ...Array.from(friendIdsSet)]
    const docs = await User.find({
      _id: { $in: ids },
      isActive: true
    })
      .select(
        'username displayName name avatarUrl avatar institution visibility preferences.leaderboardOptIn'
      )
      .lean()

    candidateUsers = docs.filter((u) => {
      if (u._id.toString() === userId.toString()) return true
      return u.preferences?.leaderboardOptIn !== false
    })
  } else {
    // Global opt-in leaderboard: only active, non-private, opted-in users
    candidateUsers = await User.find({
      isActive: true,
      visibility: { $in: ['public', 'friends'] },
      'preferences.leaderboardOptIn': true
    })
      .select(
        'username displayName name avatarUrl avatar institution visibility preferences.leaderboardOptIn'
      )
      .lean()
  }

  const candidateIds = candidateUsers.map((u) => u._id)
  const xpStatsMap = await getBulkUserXpStats(candidateIds, weekBounds)

  const entries = candidateUsers.map((u) => {
    const idStr = u._id.toString()
    const xpStats = xpStatsMap.get(idStr)
    const isCurrentUser = idStr === userId.toString()
    const isFriend = friendIdsSet.has(idStr)
    const isPrivate = u.visibility === 'private'

    return {
      userId: idStr,
      username: u.username,
      displayName: u.displayName || u.name || u.username,
      avatarUrl: u.avatarUrl || u.avatar || '',
      institution: !isPrivate ? u.institution || '' : '',
      visibility: u.visibility || 'private',
      level: xpStats?.level || 1,
      rankTitle: xpStats?.rankTitle || 'Starter',
      weeklyXp: xpStats?.weeklyXp ?? 0,
      totalXp: xpStats?.totalXp ?? 0,
      isCurrentUser,
      isFriend
    }
  })

  // Deterministic tie-breaking: weeklyXp desc -> totalXp desc -> username asc -> userId asc
  entries.sort((a, b) => {
    if (b.weeklyXp !== a.weeklyXp) return b.weeklyXp - a.weeklyXp
    if (b.totalXp !== a.totalXp) return b.totalXp - a.totalXp
    const usernameCmp = a.username.localeCompare(b.username)
    if (usernameCmp !== 0) return usernameCmp
    return a.userId.localeCompare(b.userId)
  })

  const ranked = entries.map((entry, idx) => ({
    rank: idx + 1,
    ...entry
  }))

  const safeLimit = Math.min(100, Math.max(1, Number(limit) || 50))
  const currentUserEntry = ranked.find((e) => e.isCurrentUser) || null

  return {
    scope: normalizedScope,
    weekBounds,
    totalParticipants: ranked.length,
    currentUserRank: currentUserEntry ? currentUserEntry.rank : null,
    currentUserParticipates: Boolean(currentUserEntry),
    currentUserOptIn: currentUser.preferences?.leaderboardOptIn !== false,
    currentUserVisibility: currentUser.visibility || 'private',
    entries: ranked.slice(0, safeLimit)
  }
}

export default {
  getWeeklyLeaderboard
}

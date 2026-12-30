import mongoose from 'mongoose'
import { User, XpLedger } from '../models/index.js'
import {
  DEFAULT_TIMEZONE,
  addDaysToDateString,
  formatDateInTimeZone,
  getTodayLocalDate,
  getWeekdayFromDateString,
  normalizeTimeZone
} from '../utils/date.js'
import { AppError } from '../utils/errors.js'

export const getLevelThreshold = (level) => {
  const normalizedLevel = Math.max(1, Math.floor(Number(level) || 1))
  if (normalizedLevel === 1) return 0
  return 50 * (normalizedLevel - 1) * (normalizedLevel + 2)
}

export const getRankForLevel = (level) => {
  if (level >= 11) return { rankTier: 'Tier V', rankTitle: 'Academic Master' }
  if (level >= 8) return { rankTier: 'Tier IV', rankTitle: 'Consistent Scholar' }
  if (level >= 5) return { rankTier: 'Tier III', rankTitle: 'Dedicated Scholar' }
  if (level >= 3) return { rankTier: 'Tier II', rankTitle: 'Focused Builder' }
  return { rankTier: 'Tier I', rankTitle: 'Starter' }
}

export const computeLevelInfo = (rawTotalXp) => {
  const totalXp = Math.max(0, Math.round(Number(rawTotalXp) || 0))
  let level = 1
  while (totalXp >= getLevelThreshold(level + 1)) {
    level += 1
  }

  const currentLevelFloor = getLevelThreshold(level)
  const nextLevelCeil = getLevelThreshold(level + 1)
  const levelInterval = Math.max(1, nextLevelCeil - currentLevelFloor)
  const currentLevelXp = totalXp - currentLevelFloor
  const xpToNextLevel = Math.max(0, nextLevelCeil - totalXp)
  const progressPercentage = Math.min(100, Math.max(0, Math.round((currentLevelXp / levelInterval) * 100)))
  const { rankTier, rankTitle } = getRankForLevel(level)

  return {
    totalXp,
    level,
    rankTier,
    rankTitle,
    currentLevelFloor,
    nextLevelCeil,
    levelInterval,
    currentLevelXp,
    xpToNextLevel,
    progressPercentage
  }
}

export const getWeekDateBounds = (
  timeZone = DEFAULT_TIMEZONE,
  weekStartsOn = 'monday',
  now = new Date()
) => {
  const tz = normalizeTimeZone(timeZone)
  const normalizedStart = weekStartsOn === 'sunday' ? 'sunday' : 'monday'
  const today = getTodayLocalDate(tz, now)
  const weekday = getWeekdayFromDateString(today)
  const daysSinceStart =
    normalizedStart === 'sunday' ? weekday : weekday === 0 ? 6 : weekday - 1
  const weekStartDate = addDaysToDateString(today, -daysSinceStart)
  const weekEndDate = addDaysToDateString(weekStartDate, 6)

  return {
    today,
    weekStartDate,
    weekEndDate,
    timeZone: tz,
    weekStartsOn: normalizedStart
  }
}

export const getUserXpSummary = async (userId, options = {}) => {
  let timeZone = options.timeZone
  let weekStartsOn = options.weekStartsOn

  if (!timeZone || !weekStartsOn) {
    const user = await User.findById(userId).select('timezone preferences.weekStartsOn').lean()
    if (!user) {
      throw new AppError('User account not found', 404, 'USER_NOT_FOUND')
    }
    timeZone = timeZone || user.timezone || DEFAULT_TIMEZONE
    weekStartsOn = weekStartsOn || user.preferences?.weekStartsOn || 'monday'
  }

  const bounds = getWeekDateBounds(timeZone, weekStartsOn, options.now || new Date())
  const limit = Math.min(100, Math.max(1, Number(options.historyLimit) || 50))
  const userObjectId =
    typeof userId === 'string' ? new mongoose.Types.ObjectId(userId) : userId

  // Single MongoDB $facet aggregation computes exact timezone-aware totals without loading entire ledger into memory
  const [agg] = await XpLedger.aggregate([
    { $match: { userId: userObjectId } },
    {
      $facet: {
        totals: [
          {
            $addFields: {
              localDate: {
                $dateToString: {
                  format: '%Y-%m-%d',
                  date: '$createdAt',
                  timezone: bounds.timeZone
                }
              }
            }
          },
          {
            $group: {
              _id: null,
              totalXp: { $sum: { $ifNull: ['$xpDelta', 0] } },
              dailyXp: {
                $sum: {
                  $cond: [{ $eq: ['$localDate', bounds.today] }, { $ifNull: ['$xpDelta', 0] }, 0]
                }
              },
              weeklyXp: {
                $sum: {
                  $cond: [
                    {
                      $and: [
                        { $gte: ['$localDate', bounds.weekStartDate] },
                        { $lte: ['$localDate', bounds.weekEndDate] }
                      ]
                    },
                    { $ifNull: ['$xpDelta', 0] },
                    0
                  ]
                }
              }
            }
          }
        ],
        history: [
          { $sort: { createdAt: -1 } },
          { $limit: limit },
          {
            $project: {
              reason: 1,
              xpDelta: 1,
              isReversed: 1,
              reversedAt: 1,
              createdAt: 1,
              metadata: 1
            }
          }
        ]
      }
    }
  ])

  const totals = agg?.totals?.[0] || { totalXp: 0, dailyXp: 0, weeklyXp: 0 }
  const levelInfo = computeLevelInfo(totals.totalXp)
  const history = (agg?.history || []).map((entry) => ({
    id: entry._id.toString(),
    reason: entry.reason,
    xpDelta: entry.xpDelta,
    isReversed: Boolean(entry.isReversed),
    reversedAt: entry.reversedAt || null,
    createdAt: entry.createdAt,
    localDate: formatDateInTimeZone(entry.createdAt, bounds.timeZone),
    metadata: entry.metadata || {}
  }))

  return {
    ...levelInfo,
    dailyXp: Math.max(0, Number(totals.dailyXp) || 0),
    weeklyXp: Math.max(0, Number(totals.weeklyXp) || 0),
    weekBounds: bounds,
    history
  }
}

export const getBulkUserXpStats = async (userIds, weekBounds) => {
  const objectIds = userIds
    .map((id) => (typeof id === 'string' ? new mongoose.Types.ObjectId(id) : id))

  const statsMap = new Map()
  for (const id of objectIds) {
    statsMap.set(id.toString(), { rawTotalXp: 0, rawWeeklyXp: 0 })
  }

  if (objectIds.length === 0) {
    return statsMap
  }

  const entries = await XpLedger.find({ userId: { $in: objectIds } })
    .select('userId xpDelta createdAt')
    .lean()

  for (const entry of entries) {
    const key = entry.userId.toString()
    const current = statsMap.get(key)
    if (!current) continue
    const delta = Number(entry.xpDelta) || 0
    current.rawTotalXp += delta
    const localDate = formatDateInTimeZone(entry.createdAt, weekBounds.timeZone)
    if (localDate >= weekBounds.weekStartDate && localDate <= weekBounds.weekEndDate) {
      current.rawWeeklyXp += delta
    }
  }

  const result = new Map()
  for (const [id, raw] of statsMap.entries()) {
    const levelInfo = computeLevelInfo(raw.rawTotalXp)
    result.set(id, {
      ...levelInfo,
      weeklyXp: Math.max(0, raw.rawWeeklyXp)
    })
  }
  return result
}

export default {
  getLevelThreshold,
  getRankForLevel,
  computeLevelInfo,
  getWeekDateBounds,
  getUserXpSummary,
  getBulkUserXpStats
}

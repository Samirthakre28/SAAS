import analyticsService from '../services/analytics.service.js'
import { getUserEntitlement } from '../services/subscription.service.js'
import { isValidDateString } from '../utils/date.js'
import { AppError } from '../utils/errors.js'

const ALLOWED_RANGES = new Set(['7d', '30d', '90d'])
const PREMIUM_RANGES = new Set(['30d', '90d'])

export const getScore = async (req, res, next) => {
  try {
    if (req.query.date !== undefined && !isValidDateString(req.query.date)) {
      throw AppError.badRequest('Query parameter "date" must be a valid YYYY-MM-DD date.')
    }

    const data = await analyticsService.getProductivityScore({
      userId: req.user._id,
      userTimeZone: req.user.timezone,
      date: req.query.date
    })

    return res.status(200).json({
      success: true,
      data
    })
  } catch (error) {
    next(error)
  }
}

export const getSummary = async (req, res, next) => {
  try {
    const range = typeof req.query.range === 'string' ? req.query.range.trim().toLowerCase() : '7d'
    if (!ALLOWED_RANGES.has(range)) {
      throw AppError.badRequest('Query parameter "range" must be one of: 7d, 30d, 90d.')
    }

    if (PREMIUM_RANGES.has(range)) {
      const entitlement = await getUserEntitlement(req.user._id)
      if (!entitlement.isPremium) {
        throw new AppError(
          '30-day and 90-day analytics trends require an active EUPRESIA Pass.',
          403,
          'PREMIUM_REQUIRED'
        )
      }
    }

    const data = await analyticsService.getAnalyticsSummary({
      userId: req.user._id,
      userTimeZone: req.user.timezone,
      range
    })

    return res.status(200).json({
      success: true,
      data
    })
  } catch (error) {
    next(error)
  }
}

export default {
  getScore,
  getSummary
}

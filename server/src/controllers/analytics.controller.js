import analyticsService from '../services/analytics.service.js'
import { isValidDateString } from '../utils/date.js'
import { AppError } from '../utils/errors.js'

const ALLOWED_RANGES = new Set(['7d', '30d', '90d'])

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

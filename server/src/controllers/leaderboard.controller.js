import { getWeeklyLeaderboard } from '../services/leaderboard.service.js'

export const getLeaderboard = async (req, res, next) => {
  try {
    const result = await getWeeklyLeaderboard(req.user.id, {
      scope: req.query.scope,
      limit: req.query.limit
    })
    return res.status(200).json({
      success: true,
      data: result
    })
  } catch (error) {
    return next(error)
  }
}

export default {
  getLeaderboard
}

import { getUserXpSummary } from '../services/xp.service.js'

export const getXpSummary = async (req, res, next) => {
  try {
    const summary = await getUserXpSummary(req.user.id, {
      historyLimit: req.query.limit
    })
    return res.status(200).json({
      success: true,
      data: summary
    })
  } catch (error) {
    return next(error)
  }
}

export default {
  getXpSummary
}

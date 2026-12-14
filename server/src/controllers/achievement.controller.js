import { evaluateAndGetAchievements } from '../services/achievement.service.js'

export const getAchievements = async (req, res, next) => {
  try {
    const result = await evaluateAndGetAchievements(req.user.id)
    return res.status(200).json({
      success: true,
      data: result
    })
  } catch (error) {
    return next(error)
  }
}

export default {
  getAchievements
}

import activityService from '../services/activity.service.js'

export const getHeatmap = async (req, res, next) => {
  try {
    const data = await activityService.getYearlyHeatmap({
      userId: req.user._id,
      userTimeZone: req.user.timezone,
      year: req.query.year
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
  getHeatmap
}

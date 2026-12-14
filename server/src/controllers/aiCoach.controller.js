import { chatWithAiCoach, getAiCoachContext } from '../services/aiCoach.service.js'

export const getContext = async (req, res, next) => {
  try {
    const data = await getAiCoachContext(req.user.id)
    return res.status(200).json({
      success: true,
      data
    })
  } catch (error) {
    return next(error)
  }
}

export const sendChatMessage = async (req, res, next) => {
  try {
    const data = await chatWithAiCoach(req.user.id, {
      message: req.body?.message
    })
    return res.status(200).json({
      success: true,
      data
    })
  } catch (error) {
    return next(error)
  }
}

export default {
  getContext,
  sendChatMessage
}

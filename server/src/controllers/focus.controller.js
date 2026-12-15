import focusService from '../services/focus.service.js'
import {
  validateCompleteFocusBody,
  validateSessionIdParam,
  validateStartFocusBody
} from '../validators/focus.validator.js'

export const startSession = async (req, res, next) => {
  try {
    const payload = validateStartFocusBody(req.body)
    const session = await focusService.startFocusSession({
      userId: req.user._id,
      userTimeZone: req.user.timezone,
      payload
    })

    return res.status(201).json({
      success: true,
      message: 'Focus session started',
      data: { session }
    })
  } catch (error) {
    next(error)
  }
}

export const pauseSession = async (req, res, next) => {
  try {
    const sessionId = validateSessionIdParam(req.params.sessionId)
    const session = await focusService.pauseFocusSession({
      userId: req.user._id,
      sessionId
    })

    return res.status(200).json({
      success: true,
      message: 'Focus session paused',
      data: { session }
    })
  } catch (error) {
    next(error)
  }
}

export const resumeSession = async (req, res, next) => {
  try {
    const sessionId = validateSessionIdParam(req.params.sessionId)
    const session = await focusService.resumeFocusSession({
      userId: req.user._id,
      sessionId
    })

    return res.status(200).json({
      success: true,
      message: 'Focus session resumed',
      data: { session }
    })
  } catch (error) {
    next(error)
  }
}

export const completeSession = async (req, res, next) => {
  try {
    const sessionId = validateSessionIdParam(req.params.sessionId)
    const payload = validateCompleteFocusBody(req.body)
    const result = await focusService.completeFocusSession({
      userId: req.user._id,
      sessionId,
      payload
    })

    return res.status(200).json({
      success: true,
      message: 'Focus session completed',
      data: result
    })
  } catch (error) {
    next(error)
  }
}

export const cancelSession = async (req, res, next) => {
  try {
    const sessionId = validateSessionIdParam(req.params.sessionId)
    const session = await focusService.cancelFocusSession({
      userId: req.user._id,
      sessionId
    })

    return res.status(200).json({
      success: true,
      message: 'Focus session cancelled',
      data: { session }
    })
  } catch (error) {
    next(error)
  }
}

export const getSessions = async (req, res, next) => {
  try {
    const result = await focusService.getFocusSessions({
      userId: req.user._id,
      limit: req.query.limit
    })

    return res.status(200).json({
      success: true,
      data: result
    })
  } catch (error) {
    next(error)
  }
}

export const getStats = async (req, res, next) => {
  try {
    const stats = await focusService.getFocusStats({
      userId: req.user._id,
      userTimeZone: req.user.timezone
    })

    return res.status(200).json({
      success: true,
      data: stats
    })
  } catch (error) {
    next(error)
  }
}

export default {
  startSession,
  pauseSession,
  resumeSession,
  completeSession,
  cancelSession,
  getSessions,
  getStats
}

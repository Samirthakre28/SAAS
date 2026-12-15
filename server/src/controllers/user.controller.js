import {
  changeUserPassword,
  deactivateUserAccount,
  deleteUserAccount,
  getUserProfileWithStats,
  updateUserProfile
} from '../services/user.service.js'
import {
  clearAuthCookie,
  generateCsrfToken,
  generateToken,
  setAuthCookie
} from '../utils/token.js'

export const getProfile = async (req, res, next) => {
  try {
    const data = await getUserProfileWithStats(req.user.id)
    return res.status(200).json({ success: true, data })
  } catch (error) {
    return next(error)
  }
}

export const patchProfile = async (req, res, next) => {
  try {
    const user = await updateUserProfile(req.user.id, req.body || {})
    return res.status(200).json({ success: true, data: { user } })
  } catch (error) {
    return next(error)
  }
}

export const postChangePassword = async (req, res, next) => {
  try {
    const result = await changeUserPassword(req.user.id, req.body || {})
    // Issue a fresh session cookie for the caller while revoking all prior sessions
    if (result.sessionUser) {
      const freshToken = generateToken(result.sessionUser)
      setAuthCookie(res, freshToken)
      res.setHeader('X-CSRF-Token', generateCsrfToken(result.sessionUser.id))
    }
    return res.status(200).json({ success: true, data: { updated: result.updated } })
  } catch (error) {
    return next(error)
  }
}

export const postDeactivateAccount = async (req, res, next) => {
  try {
    const result = await deactivateUserAccount(req.user.id, req.body || {})
    clearAuthCookie(res)
    return res.status(200).json({ success: true, data: result })
  } catch (error) {
    return next(error)
  }
}

export const postDeleteAccount = async (req, res, next) => {
  try {
    const result = await deleteUserAccount(req.user.id, req.body || {})
    clearAuthCookie(res)
    return res.status(200).json({ success: true, data: result })
  } catch (error) {
    return next(error)
  }
}

export default {
  getProfile,
  patchProfile,
  postChangePassword,
  postDeactivateAccount,
  postDeleteAccount
}

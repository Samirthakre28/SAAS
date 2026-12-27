import { AppError } from '../utils/errors.js'

const USERNAME_REGEX = /^[a-z0-9_]{3,24}$/

const ensurePlainObject = (val) => {
  return Boolean(val && typeof val === 'object' && !Array.isArray(val))
}

export const validateGoogleAuthBody = (req, res, next) => {
  if (!ensurePlainObject(req.body)) {
    return next(AppError.badRequest('Request body must be a JSON object.'))
  }

  const allowedKeys = ['idToken', 'mode']
  const unexpected = Object.keys(req.body).filter((k) => !allowedKeys.includes(k))
  if (unexpected.length > 0) {
    return next(AppError.badRequest(`Unexpected request fields: ${unexpected.join(', ')}`))
  }

  if (typeof req.body.idToken !== 'string' || !req.body.idToken.trim()) {
    return next(AppError.badRequest('Google ID token (idToken) is required.'))
  }

  if (req.body.mode !== undefined) {
    const allowedModes = ['login', 'signup', 'auto']
    if (typeof req.body.mode !== 'string' || !allowedModes.includes(req.body.mode)) {
      return next(AppError.badRequest('mode must be login, signup, or auto.'))
    }
  }

  return next()
}

export const validateGoogleLinkBody = (req, res, next) => {
  if (!ensurePlainObject(req.body)) {
    return next(AppError.badRequest('Request body must be a JSON object.'))
  }

  const allowedKeys = ['idToken']
  const unexpected = Object.keys(req.body).filter((k) => !allowedKeys.includes(k))
  if (unexpected.length > 0) {
    return next(AppError.badRequest(`Unexpected request fields: ${unexpected.join(', ')}`))
  }

  if (typeof req.body.idToken !== 'string' || !req.body.idToken.trim()) {
    return next(AppError.badRequest('Google ID token (idToken) is required.'))
  }

  return next()
}

export const validateCompleteProfileBody = (req, res, next) => {
  if (!ensurePlainObject(req.body)) {
    return next(AppError.badRequest('Request body must be a JSON object.'))
  }

  const allowedKeys = ['displayName', 'username']
  const unexpected = Object.keys(req.body).filter((k) => !allowedKeys.includes(k))
  if (unexpected.length > 0) {
    return next(AppError.badRequest(`Unexpected request fields: ${unexpected.join(', ')}`))
  }

  if (typeof req.body.displayName !== 'string') {
    return next(AppError.badRequest('Display name is required.'))
  }
  const cleanName = req.body.displayName.trim()
  if (cleanName.length < 2 || cleanName.length > 50) {
    return next(AppError.badRequest('Display name must be between 2 and 50 characters.'))
  }

  if (typeof req.body.username !== 'string') {
    return next(AppError.badRequest('Username is required.'))
  }
  const cleanUsername = req.body.username.trim().toLowerCase()
  if (!USERNAME_REGEX.test(cleanUsername)) {
    return next(
      AppError.badRequest(
        'Username must be 3–24 characters and contain only lowercase letters, numbers, and underscores.'
      )
    )
  }

  return next()
}

export default {
  validateGoogleAuthBody,
  validateGoogleLinkBody,
  validateCompleteProfileBody
}

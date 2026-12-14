import { getUserEntitlement } from '../services/subscription.service.js'
import { AppError } from '../utils/errors.js'

export const attachEntitlement = async (req, res, next) => {
  try {
    if (!req.user?.id) {
      return next(new AppError('Authentication required', 401, 'UNAUTHORIZED'))
    }
    req.entitlement = await getUserEntitlement(req.user.id)
    return next()
  } catch (error) {
    return next(error)
  }
}

export const requirePremium = async (req, res, next) => {
  try {
    if (!req.user?.id) {
      return next(new AppError('Authentication required', 401, 'UNAUTHORIZED'))
    }
    const entitlement = req.entitlement || (await getUserEntitlement(req.user.id))
    req.entitlement = entitlement
    if (!entitlement.isPremium) {
      return next(
        new AppError(
          'An active Student OS Premium pass is required for this feature.',
          403,
          'PREMIUM_REQUIRED'
        )
      )
    }
    return next()
  } catch (error) {
    return next(error)
  }
}

export default {
  attachEntitlement,
  requirePremium
}

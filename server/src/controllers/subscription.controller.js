import {
  getAvailablePlans,
  getSubscriptionHistory,
  getUserEntitlement
} from '../services/subscription.service.js'

export const getPlans = async (req, res, next) => {
  try {
    // Public read-only plan catalog (contains no user-specific data)
    res.setHeader('Cache-Control', 'public, max-age=300, stale-while-revalidate=600')
    res.removeHeader('Pragma')
    res.removeHeader('Expires')
    return res.status(200).json({
      success: true,
      data: { plans: getAvailablePlans() }
    })
  } catch (error) {
    return next(error)
  }
}

export const getCurrentSubscription = async (req, res, next) => {
  try {
    const entitlement = await getUserEntitlement(req.user.id)
    return res.status(200).json({
      success: true,
      data: entitlement
    })
  } catch (error) {
    return next(error)
  }
}

export const getHistory = async (req, res, next) => {
  try {
    const history = await getSubscriptionHistory(req.user.id)
    return res.status(200).json({
      success: true,
      data: history
    })
  } catch (error) {
    return next(error)
  }
}

export default {
  getPlans,
  getCurrentSubscription,
  getHistory
}

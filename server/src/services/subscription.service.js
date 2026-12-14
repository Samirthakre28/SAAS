import { Payment, Subscription, User } from '../models/index.js'
import { AppError } from '../utils/errors.js'

export const FREE_MONTHLY_AI_LIMIT = 5
export const PREMIUM_MONTHLY_AI_LIMIT = 100
export const FREE_ACTIVE_HABITS_LIMIT = 5

export const SUBSCRIPTION_PLANS = {
  free: {
    planCode: 'free',
    name: 'Free Starter',
    priceInr: 0,
    amountPaise: 0,
    currency: 'INR',
    durationDays: 0,
    durationMonths: 0,
    aiMonthlyLimit: FREE_MONTHLY_AI_LIMIT,
    features: [
      `Up to ${FREE_ACTIVE_HABITS_LIMIT} active habits`,
      'Daily Planner & Focus Timer',
      'Yearly Activity Heatmap & XP Levels',
      `${FREE_MONTHLY_AI_LIMIT} AI Coach requests / month`
    ]
  },
  '1_month': {
    planCode: '1_month',
    name: '1 Month Pass',
    subtitle: 'Exam Sprint',
    priceInr: 99,
    amountPaise: 9900,
    currency: 'INR',
    durationDays: 30,
    durationMonths: 1,
    aiMonthlyLimit: PREMIUM_MONTHLY_AI_LIMIT,
    features: [
      'Unlimited active habits & goals',
      'Full Analytics & Deep Insights',
      `${PREMIUM_MONTHLY_AI_LIMIT} AI Coach requests / month`,
      'Priority support & all future updates'
    ]
  },
  '3_month': {
    planCode: '3_month',
    name: '3 Months Pass',
    subtitle: 'Semester Pass',
    priceInr: 249,
    amountPaise: 24900,
    currency: 'INR',
    durationDays: 90,
    durationMonths: 3,
    savingsBadge: 'Save 16%',
    aiMonthlyLimit: PREMIUM_MONTHLY_AI_LIMIT,
    features: [
      'Unlimited active habits & goals',
      'Full Analytics & Deep Insights',
      `${PREMIUM_MONTHLY_AI_LIMIT} AI Coach requests / month`,
      'Complete semester coverage'
    ]
  },
  '6_month': {
    planCode: '6_month',
    name: '6 Months Pass',
    subtitle: 'Academic Year',
    priceInr: 449,
    amountPaise: 44900,
    currency: 'INR',
    durationDays: 180,
    durationMonths: 6,
    savingsBadge: 'Save 25%',
    isPopular: true,
    aiMonthlyLimit: PREMIUM_MONTHLY_AI_LIMIT,
    features: [
      'Unlimited active habits & goals',
      'Full Analytics & Deep Insights',
      `${PREMIUM_MONTHLY_AI_LIMIT} AI Coach requests / month`,
      'Best value for multi-semester momentum'
    ]
  }
}

export const PAID_PLAN_CODES = ['1_month', '3_month', '6_month']

export const getAvailablePlans = () => {
  return Object.values(SUBSCRIPTION_PLANS)
}

export const getPlanConfig = (planCode) => {
  return SUBSCRIPTION_PLANS[planCode] || null
}

/**
 * Authoritatively checks Subscription collection for an active, non-expired paid pass.
 * Automatically marks expired passes as 'expired' and syncs User.subscriptionStatus.
 */
export const getUserEntitlement = async (userId, now = new Date()) => {
  const user = await User.findById(userId)
    .select('subscriptionStatus currentSubscriptionId')
    .lean()
  if (!user) {
    throw new AppError('User account not found', 404, 'USER_NOT_FOUND')
  }

  // Reconcile any active paid subscriptions that have passed endsAt
  const expiredPaid = await Subscription.find({
    userId,
    planCode: { $in: PAID_PLAN_CODES },
    status: 'active',
    endsAt: { $lte: now }
  })

  if (expiredPaid.length > 0) {
    await Subscription.updateMany(
      { _id: { $in: expiredPaid.map((s) => s._id) } },
      { $set: { status: 'expired' } }
    )
  }

  // Find currently active, non-expired paid subscription
  const activePaid = await Subscription.findOne({
    userId,
    planCode: { $in: PAID_PLAN_CODES },
    status: 'active',
    endsAt: { $gt: now }
  })
    .sort({ endsAt: -1 })
    .lean()

  if (activePaid) {
    const plan = getPlanConfig(activePaid.planCode) || SUBSCRIPTION_PLANS['1_month']
    const msRemaining = Math.max(0, new Date(activePaid.endsAt).getTime() - now.getTime())
    const daysRemaining = Math.ceil(msRemaining / (1000 * 60 * 60 * 24))

    if (
      user.subscriptionStatus !== 'premium' ||
      user.currentSubscriptionId?.toString() !== activePaid._id.toString()
    ) {
      await User.updateOne(
        { _id: userId },
        {
          $set: {
            subscriptionStatus: 'premium',
            currentSubscriptionId: activePaid._id,
            subscription: activePaid._id
          }
        }
      )
    }

    return {
      isPremium: true,
      subscriptionStatus: 'premium',
      planCode: activePaid.planCode,
      planName: plan.name,
      status: activePaid.status,
      startsAt: activePaid.startsAt,
      endsAt: activePaid.endsAt,
      daysRemaining,
      aiMonthlyLimit: PREMIUM_MONTHLY_AI_LIMIT,
      activeHabitsLimit: null,
      features: plan.features,
      subscriptionId: activePaid._id.toString()
    }
  }

  // Ensure User read cache is synced back to 'free' if no active paid pass exists
  if (user.subscriptionStatus !== 'free' || user.currentSubscriptionId !== null) {
    await User.updateOne(
      { _id: userId },
      {
        $set: {
          subscriptionStatus: 'free',
          currentSubscriptionId: null,
          subscription: null
        }
      }
    )
  }

  const freePlan = SUBSCRIPTION_PLANS.free
  return {
    isPremium: false,
    subscriptionStatus: 'free',
    planCode: 'free',
    planName: freePlan.name,
    status: 'active',
    startsAt: null,
    endsAt: null,
    daysRemaining: 0,
    aiMonthlyLimit: FREE_MONTHLY_AI_LIMIT,
    activeHabitsLimit: FREE_ACTIVE_HABITS_LIMIT,
    features: freePlan.features,
    subscriptionId: null
  }
}

export const activatePaidSubscription = async ({
  userId,
  planCode,
  paymentDoc,
  session = null,
  now = new Date()
}) => {
  const plan = getPlanConfig(planCode)
  if (!plan || !PAID_PLAN_CODES.includes(planCode)) {
    throw new AppError(`Invalid paid plan code: ${planCode}`, 400, 'INVALID_PLAN_CODE')
  }

  const sessionOpt = session ? { session } : {}

  // If user already has an active paid pass, extend from its endsAt
  const existingQuery = Subscription.findOne({
    userId,
    planCode: { $in: PAID_PLAN_CODES },
    status: 'active',
    endsAt: { $gt: now }
  }).sort({ endsAt: -1 })
  if (session) existingQuery.session(session)
  const existingActive = await existingQuery.lean()

  const startsAt = existingActive ? new Date(existingActive.endsAt) : new Date(now)
  const endsAt = new Date(startsAt.getTime() + plan.durationDays * 24 * 60 * 60 * 1000)

  const [createdSub] = await Subscription.create(
    [
      {
        userId,
        planCode: plan.planCode,
        plan: plan.planCode,
        pricePaid: plan.priceInr,
        price: plan.priceInr,
        currency: plan.currency,
        durationDays: plan.durationDays,
        durationMonths: plan.durationMonths,
        startsAt,
        startDate: startsAt,
        endsAt,
        expiryDate: endsAt,
        status: 'active',
        paymentId: paymentDoc._id,
        paymentProvider: 'razorpay',
        orderId: paymentDoc.razorpayOrderId,
        transactionId: paymentDoc.razorpayPaymentId || null,
        autoRenew: false
      }
    ],
    sessionOpt
  )

  await User.updateOne(
    { _id: userId },
    {
      $set: {
        subscriptionStatus: 'premium',
        currentSubscriptionId: createdSub._id,
        subscription: createdSub._id
      }
    },
    sessionOpt
  )

  return createdSub
}

export const getSubscriptionHistory = async (userId) => {
  const [subscriptions, payments] = await Promise.all([
    Subscription.find({ userId }).sort({ createdAt: -1 }).limit(20).lean(),
    Payment.find({ userId })
      .select('provider razorpayOrderId razorpayPaymentId amount currency planCode status verifiedAt errorReason createdAt')
      .sort({ createdAt: -1 })
      .limit(20)
      .lean()
  ])

  return {
    subscriptions: subscriptions.map((s) => ({
      id: s._id.toString(),
      planCode: s.planCode,
      planName: getPlanConfig(s.planCode)?.name || s.planCode,
      pricePaid: s.pricePaid,
      currency: s.currency,
      durationDays: s.durationDays,
      startsAt: s.startsAt,
      endsAt: s.endsAt,
      status: s.status,
      orderId: s.orderId || null,
      createdAt: s.createdAt
    })),
    payments: payments.map((p) => ({
      id: p._id.toString(),
      provider: p.provider,
      orderId: p.razorpayOrderId,
      paymentId: p.razorpayPaymentId || null,
      amountInr: Math.round((p.amount || 0) / 100),
      amountPaise: p.amount,
      currency: p.currency,
      planCode: p.planCode,
      status: p.status,
      verifiedAt: p.verifiedAt || null,
      errorReason: p.errorReason || null,
      createdAt: p.createdAt
    }))
  }
}

export default {
  FREE_MONTHLY_AI_LIMIT,
  PREMIUM_MONTHLY_AI_LIMIT,
  FREE_ACTIVE_HABITS_LIMIT,
  SUBSCRIPTION_PLANS,
  PAID_PLAN_CODES,
  getAvailablePlans,
  getPlanConfig,
  getUserEntitlement,
  activatePaidSubscription,
  getSubscriptionHistory
}

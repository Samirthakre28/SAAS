export const PLATFORM_OWNER_EMAIL = 'samthackeray444@gmail.com'
export const SUPER_ADMIN_ROLE = 'SUPER_ADMIN'
export const LIFETIME_PREMIUM_PLAN = 'LIFETIME_PREMIUM'

export const normalizeEmail = (value) =>
  typeof value === 'string' ? value.trim().toLowerCase() : ''

export const isPlatformOwnerEmail = (email) =>
  normalizeEmail(email) === PLATFORM_OWNER_EMAIL

/**
 * Authoritatively checks whether a database-loaded User record represents
 * the verified Google platform owner.
 * Never call this with unverified client-submitted request fields.
 *
 * @param {any} user
 * @returns {boolean}
 */
export const isPlatformOwnerUser = (user) => {
  if (!user || typeof user !== 'object') return false
  if (user.isActive === false) return false
  if (!isPlatformOwnerEmail(user.email)) return false
  if (user.provider !== 'google') return false
  if (typeof user.providerSubject !== 'string' || !user.providerSubject.trim()) return false
  if (user.isEmailVerified !== true) return false
  if (user.providerEmail && !isPlatformOwnerEmail(user.providerEmail)) return false
  return true
}

/**
 * Builds the permanent LIFETIME_PREMIUM entitlement payload for the verified platform owner.
 */
export const buildLifetimePremiumEntitlement = () => ({
  isPremium: true,
  isLifetime: true,
  isPlatformOwner: true,
  subscriptionStatus: 'premium',
  planCode: LIFETIME_PREMIUM_PLAN,
  planName: 'Lifetime Premium (Platform Owner)',
  status: 'active',
  startsAt: null,
  endsAt: null,
  daysRemaining: null,
  activeHabitsLimit: null,
  activeGoalsLimit: null,
  features: [
    'Unlimited active habits & goals',
    '30-day & 90-day Analytics trends',
    'Permanent platform owner access (no billing required)'
  ],
  subscriptionId: null
})

export default {
  PLATFORM_OWNER_EMAIL,
  SUPER_ADMIN_ROLE,
  LIFETIME_PREMIUM_PLAN,
  normalizeEmail,
  isPlatformOwnerEmail,
  isPlatformOwnerUser,
  buildLifetimePremiumEntitlement
}

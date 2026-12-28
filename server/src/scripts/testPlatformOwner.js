import '../config/env.js'
import assert from 'node:assert/strict'
import mongoose from 'mongoose'
import { connectDB, disconnectDB } from '../config/db.js'
import { config } from '../config/env.js'
import {
  LIFETIME_PREMIUM_PLAN,
  PLATFORM_OWNER_EMAIL,
  SUPER_ADMIN_ROLE,
  isPlatformOwnerUser
} from '../config/owner.js'
import { requireAdmin, requireSuperAdmin } from '../middleware/auth.middleware.js'
import { requirePremium } from '../middleware/entitlement.middleware.js'
import { Goal, Habit, User } from '../models/index.js'
import { sanitizeUser } from '../services/auth.service.js'
import { createGoal } from '../services/goal.service.js'
import { createHabit } from '../services/habit.service.js'
import { createCheckoutOrder } from '../services/payment.service.js'
import { getUserEntitlement } from '../services/subscription.service.js'
import { updateUserProfile } from '../services/user.service.js'
import { assertSafeTestEnvironment } from './testAuthHelper.js'

const invokeMiddleware = (mw, req) =>
  new Promise((resolve) => {
    const res = {}
    mw(req, res, (err) => resolve(err || null))
  })

let passed = 0
let failed = 0

const test = async (name, fn) => {
  try {
    await fn()
    console.log(`  PASS: ${name}`)
    passed += 1
  } catch (err) {
    console.error(`  FAIL: ${name}\n    ${err.stack || err.message}`)
    failed += 1
  }
}

const run = async () => {
  assertSafeTestEnvironment({ mongoUri: config.mongoUri })
  console.log('Starting EUPRESIA Platform Owner Authorization & Isolation Tests...\n')
  await connectDB()

  const ownerEmail = PLATFORM_OWNER_EMAIL
  const regularEmail = 'regular.owner.test@example.com'
  const spoofEmail = 'spoof.local.test@example.com'
  const cleanupIds = []

  try {
    await User.deleteMany({ email: { $in: [ownerEmail, regularEmail, spoofEmail] } })

    // 1. Create existing un-upgraded Google owner record (simulates upgrading an existing record without duplicating)
    const ownerUser = await User.create({
      username: 'platform_owner_qa',
      email: ownerEmail,
      displayName: 'Platform Owner',
      provider: 'google',
      providerSubject: 'google_sub_owner_qa_001',
      providerEmail: ownerEmail,
      isEmailVerified: true,
      profileCompleted: true,
      role: 'student',
      subscriptionStatus: 'free',
      isPlatformOwner: false,
      isLifetimePremium: false,
      isActive: true
    })
    cleanupIds.push(ownerUser._id)

    const regularUser = await User.create({
      username: 'regular_user_qa',
      email: regularEmail,
      displayName: 'Regular User',
      provider: 'google',
      providerSubject: 'google_sub_regular_qa_002',
      providerEmail: regularEmail,
      isEmailVerified: true,
      profileCompleted: true,
      role: 'student',
      subscriptionStatus: 'free',
      isActive: true
    })
    cleanupIds.push(regularUser._id)

    // 2. Spoof check: local or unverified user must NEVER be recognized as owner
    await test('Unverified or non-Google record matching owner email is rejected', () => {
      assert.equal(
        isPlatformOwnerUser({
          email: ownerEmail,
          provider: 'local',
          providerSubject: null,
          isEmailVerified: true,
          isActive: true
        }),
        false
      )
      assert.equal(
        isPlatformOwnerUser({
          email: ownerEmail,
          provider: 'google',
          providerSubject: 'some_sub',
          isEmailVerified: false,
          isActive: true
        }),
        false
      )
      assert.equal(
        isPlatformOwnerUser({
          email: regularEmail,
          provider: 'google',
          providerSubject: 'google_sub_regular_qa_002',
          isEmailVerified: true,
          isActive: true
        }),
        false
      )
    })

    // 3. Safe in-place upgrade via getUserEntitlement (no duplicates)
    await test('Existing verified Google owner upgrades in-place to SUPER_ADMIN + LIFETIME_PREMIUM', async () => {
      const ent = await getUserEntitlement(ownerUser._id)
      assert.equal(ent.isPremium, true)
      assert.equal(ent.isLifetime, true)
      assert.equal(ent.isPlatformOwner, true)
      assert.equal(ent.planCode, LIFETIME_PREMIUM_PLAN)
      assert.equal(ent.activeHabitsLimit, null)
      assert.equal(ent.activeGoalsLimit, null)

      const count = await User.countDocuments({ email: ownerEmail })
      assert.equal(count, 1)

      const refreshed = await User.findById(ownerUser._id)
      assert.equal(refreshed.role, SUPER_ADMIN_ROLE)
      assert.equal(refreshed.subscriptionStatus, 'premium')
      assert.equal(refreshed.isPlatformOwner, true)
      assert.equal(refreshed.isLifetimePremium, true)

      const sanitized = sanitizeUser(refreshed)
      assert.equal(sanitized.role, SUPER_ADMIN_ROLE)
      assert.equal(sanitized.isPlatformOwner, true)
      assert.equal(sanitized.isLifetimePremium, true)
    })

    // 4. Middleware checks
    await test('requireSuperAdmin, requireAdmin, requirePremium allow verified owner and block regular user', async () => {
      const refreshedOwner = await User.findById(ownerUser._id)
      const refreshedRegular = await User.findById(regularUser._id)

      assert.equal(await invokeMiddleware(requireAdmin, { user: refreshedOwner }), null)
      assert.equal(await invokeMiddleware(requireSuperAdmin, { user: refreshedOwner }), null)
      assert.equal(await invokeMiddleware(requirePremium, { user: refreshedOwner }), null)

      const regAdminErr = await invokeMiddleware(requireAdmin, { user: refreshedRegular })
      assert.equal(regAdminErr?.statusCode, 403)
      const regSuperErr = await invokeMiddleware(requireSuperAdmin, { user: refreshedRegular })
      assert.equal(regSuperErr?.statusCode, 403)
      const regPremErr = await invokeMiddleware(requirePremium, { user: refreshedRegular })
      assert.equal(regPremErr?.statusCode, 403)
    })

    // 5. Bypass payment checkout for owner
    await test('Owner cannot be billed via checkout order creation', async () => {
      await assert.rejects(
        () => createCheckoutOrder(ownerUser._id, { planCode: '1_month' }),
        (err) => err.statusCode === 400 && err.details === 'LIFETIME_PREMIUM_ACTIVE'
      )
    })

    // 6. Owner bypasses free habit/goal limits while regular user stays limited
    await test('Owner bypasses 5-habit and 1-goal free limits; regular user stays enforced', async () => {
      for (let i = 1; i <= 6; i += 1) {
        await createHabit({
          userId: ownerUser._id,
          userTimeZone: 'Asia/Kolkata',
          payload: {
            title: `Owner Habit ${i}`,
            category: 'study',
            scheduleType: 'daily',
            targetValue: 1,
            targetUnit: 'session'
          }
        })
      }
      for (let i = 1; i <= 2; i += 1) {
        await createGoal({
          userId: ownerUser._id,
          userTimeZone: 'Asia/Kolkata',
          payload: {
            title: `Owner Goal ${i}`,
            category: 'study',
            durationDays: 30,
            targetMetric: 10,
            currentMetric: 0,
            unit: 'items'
          }
        })
      }

      for (let i = 1; i <= 5; i += 1) {
        await createHabit({
          userId: regularUser._id,
          userTimeZone: 'Asia/Kolkata',
          payload: {
            title: `Regular Habit ${i}`,
            category: 'study',
            scheduleType: 'daily',
            targetValue: 1,
            targetUnit: 'session'
          }
        })
      }
      await assert.rejects(
        () =>
          createHabit({
            userId: regularUser._id,
            userTimeZone: 'Asia/Kolkata',
            payload: {
              title: 'Regular Habit 6',
              category: 'study',
              scheduleType: 'daily',
              targetValue: 1,
              targetUnit: 'session'
            }
          }),
        (err) => err.statusCode === 403
      )

      await createGoal({
        userId: regularUser._id,
        userTimeZone: 'Asia/Kolkata',
        payload: {
          title: 'Regular Goal 1',
          category: 'study',
          durationDays: 30,
          targetMetric: 10,
          currentMetric: 0,
          unit: 'items'
        }
      })
      await assert.rejects(
        () =>
          createGoal({
            userId: regularUser._id,
            userTimeZone: 'Asia/Kolkata',
            payload: {
              title: 'Regular Goal 2',
              category: 'study',
              durationDays: 30,
              targetMetric: 10,
              currentMetric: 0,
              unit: 'items'
            }
          }),
        (err) => err.statusCode === 403
      )
    })

    // 7. Reject client-submitted privilege escalation via profile update
    await test('Client cannot self-promote role, owner flag, or lifetime premium via profile update', async () => {
      for (const badPayload of [
        { role: SUPER_ADMIN_ROLE },
        { isPlatformOwner: true },
        { isLifetimePremium: true },
        { subscriptionStatus: 'premium' },
        { email: ownerEmail }
      ]) {
        await assert.rejects(
          () => updateUserProfile(regularUser._id, badPayload),
          (err) => err.statusCode === 400 && err.details === 'UNEXPECTED_FIELDS'
        )
      }
    })

    // 8. Data isolation between owner and regular user
    await test('Owner and regular user habits remain strictly isolated by userId', async () => {
      const ownerHabits = await Habit.find({ userId: ownerUser._id }).lean()
      const regularHabits = await Habit.find({ userId: regularUser._id }).lean()
      assert.equal(ownerHabits.length, 6)
      assert.equal(regularHabits.length, 5)
      assert.ok(ownerHabits.every((h) => h.userId.toString() === ownerUser._id.toString()))
      assert.ok(regularHabits.every((h) => h.userId.toString() === regularUser._id.toString()))
    })
  } finally {
    if (cleanupIds.length > 0) {
      await Promise.all([
        Habit.deleteMany({ userId: { $in: cleanupIds } }),
        Goal.deleteMany({ userId: { $in: cleanupIds } }),
        User.deleteMany({ _id: { $in: cleanupIds } })
      ])
    }
    await disconnectDB()
  }

  console.log(`\nPLATFORM OWNER TEST SUMMARY: ${passed}/${passed + failed} passed (${failed} failed)`)
  if (failed > 0) process.exit(1)
}

run().catch((err) => {
  console.error('Fatal error:', err)
  if (mongoose.connection.readyState !== 0) mongoose.disconnect().finally(() => process.exit(1))
  else process.exit(1)
})

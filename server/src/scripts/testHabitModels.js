/**
 * EUPRESIA — Phase 3 Step 1: Habit, HabitLog & XpLedger Model Verification
 *
 * Tests schema validation rules synchronously AND verifies live MongoDB indexes
 * (duplicate HabitLog protection, XpLedger immutability & partial unique reversal index)
 * using synthetic isolated ObjectIds, cleaning up only those synthetic records.
 */

import mongoose from 'mongoose'
import { connectDB, disconnectDB } from '../config/db.js'
import { Habit, HabitLog, XpLedger } from '../models/index.js'
import { assertSafeTestEnvironment } from './testAuthHelper.js'

let total = 0
let passed = 0
let failed = 0

const assert = (condition, label) => {
  total++
  if (condition) {
    passed++
    console.log(`  ✅ PASS: ${label}`)
  } else {
    failed++
    console.error(`  ❌ FAIL: ${label}`)
  }
}

const validateDoc = async (doc) => {
  try {
    await doc.validate()
    return null
  } catch (err) {
    return err
  }
}

const run = async () => {
  console.log('🧪 Starting Habit, HabitLog & XpLedger Model Verification...\n')

  const syntheticUserId = new mongoose.Types.ObjectId()

  // -------------------------------------------------------------
  // GROUP 1: HABIT MODEL VALIDATION
  // -------------------------------------------------------------
  console.log('--- Group 1: Habit Schema Validation ---')

  const validBool = new Habit({
    userId: syntheticUserId,
    title: 'Morning DSA',
    category: 'study',
    scheduleType: 'daily',
    targetValue: 1,
    targetUnit: 'boolean',
    startDate: '2026-12-12'
  })
  assert((await validateDoc(validBool)) === null, 'Valid boolean habit passes validation')
  assert(
    JSON.stringify(validBool.selectedWeekdays) === JSON.stringify([0, 1, 2, 3, 4, 5, 6]),
    'Daily schedule normalizes selectedWeekdays to [0..6]'
  )

  const validMeasurable = new Habit({
    userId: syntheticUserId,
    title: 'Read OS Textbook',
    category: 'study',
    scheduleType: 'weekdays',
    targetValue: 15,
    targetUnit: 'pages',
    startDate: '2026-12-12',
    endDate: '2026-12-31'
  })
  assert((await validateDoc(validMeasurable)) === null, 'Valid measurable habit passes validation')
  assert(
    JSON.stringify(validMeasurable.selectedWeekdays) === JSON.stringify([1, 2, 3, 4, 5]),
    'Weekdays schedule normalizes selectedWeekdays to [1..5]'
  )

  const zeroTarget = new Habit({
    userId: syntheticUserId,
    title: 'Invalid Zero Target',
    category: 'study',
    scheduleType: 'daily',
    targetValue: 0,
    targetUnit: 'minutes',
    startDate: '2026-12-12'
  })
  assert(Boolean((await validateDoc(zeroTarget))?.errors?.targetValue), 'Rejects targetValue = 0')

  const negTarget = new Habit({
    userId: syntheticUserId,
    title: 'Invalid Negative Target',
    category: 'study',
    scheduleType: 'daily',
    targetValue: -5,
    targetUnit: 'minutes',
    startDate: '2026-12-12'
  })
  assert(Boolean((await validateDoc(negTarget))?.errors?.targetValue), 'Rejects negative targetValue')

  const badBoolTarget = new Habit({
    userId: syntheticUserId,
    title: 'Boolean With Target 3',
    category: 'study',
    scheduleType: 'daily',
    targetValue: 3,
    targetUnit: 'boolean',
    startDate: '2026-12-12'
  })
  assert(
    Boolean((await validateDoc(badBoolTarget))?.errors?.targetValue),
    'Rejects boolean habit with targetValue !== 1'
  )

  const emptyWeekdays = new Habit({
    userId: syntheticUserId,
    title: 'Empty Custom Weekdays',
    category: 'study',
    scheduleType: 'custom_weekly',
    selectedWeekdays: [],
    targetValue: 1,
    targetUnit: 'boolean',
    startDate: '2026-12-12'
  })
  assert(
    Boolean((await validateDoc(emptyWeekdays))?.errors?.selectedWeekdays),
    'Rejects empty selectedWeekdays on custom_weekly'
  )

  const outOfRangeWeekdays = new Habit({
    userId: syntheticUserId,
    title: 'Out of Range Weekday',
    category: 'study',
    scheduleType: 'custom_weekly',
    selectedWeekdays: [1, 7],
    targetValue: 1,
    targetUnit: 'boolean',
    startDate: '2026-12-12'
  })
  assert(
    Boolean((await validateDoc(outOfRangeWeekdays))?.errors?.selectedWeekdays),
    'Rejects weekday outside 0..6'
  )

  const badDateRange = new Habit({
    userId: syntheticUserId,
    title: 'Bad Date Range',
    category: 'study',
    scheduleType: 'daily',
    targetValue: 1,
    targetUnit: 'boolean',
    startDate: '2026-12-12',
    endDate: '2026-12-01'
  })
  assert(
    Boolean((await validateDoc(badDateRange))?.errors?.endDate),
    'Rejects endDate earlier than startDate'
  )

  // -------------------------------------------------------------
  // GROUP 2: HABITLOG MODEL VALIDATION
  // -------------------------------------------------------------
  console.log('\n--- Group 2: HabitLog Schema Validation ---')

  const syntheticHabitId = new mongoose.Types.ObjectId()

  const zeroActualLog = new HabitLog({
    userId: syntheticUserId,
    habitId: syntheticHabitId,
    scheduledDate: '2026-12-12',
    status: 'pending',
    actualValue: 0
  })
  assert((await validateDoc(zeroActualLog)) === null, 'Accepts valid actualValue = 0')
  assert(zeroActualLog.value === 0, 'Syncs legacy value = 0 when actualValue = 0')

  const negActualLog = new HabitLog({
    userId: syntheticUserId,
    habitId: syntheticHabitId,
    scheduledDate: '2026-12-12',
    status: 'pending',
    actualValue: -1
  })
  assert(
    Boolean((await validateDoc(negActualLog))?.errors?.actualValue),
    'Rejects negative actualValue'
  )

  // -------------------------------------------------------------
  // GROUP 3: LIVE MONGODB INDEX & HOOK VERIFICATION
  // -------------------------------------------------------------
  console.log('\n--- Group 3: Live MongoDB Constraints & Hooks ---')
  assertSafeTestEnvironment()
  const conn = await connectDB()
  if (!conn) {
    console.error('MongoDB unavailable for live constraint checks.')
    process.exit(1)
  }

  try {
    await Habit.syncIndexes()
    await HabitLog.syncIndexes()
    await XpLedger.syncIndexes()

    // Save first HabitLog
    const log1 = await HabitLog.create({
      userId: syntheticUserId,
      habitId: syntheticHabitId,
      scheduledDate: '2026-12-12',
      status: 'completed',
      actualValue: 1
    })
    assert(Boolean(log1._id) && log1.completed === true, 'Creates canonical HabitLog in MongoDB')

    // Attempt duplicate HabitLog for same (habitId, scheduledDate)
    let dupLogRejected = false
    try {
      await HabitLog.create({
        userId: syntheticUserId,
        habitId: syntheticHabitId,
        scheduledDate: '2026-12-12',
        status: 'completed',
        actualValue: 1
      })
    } catch (err) {
      dupLogRejected = err.code === 11000
    }
    assert(dupLogRejected, 'Unique index rejects duplicate HabitLog for same (habitId, scheduledDate)')

    // XpLedger: two awards with originalLedgerId: null + immutability check + single reversal
    const suffix = Date.now().toString(36)
    const award1 = await XpLedger.create({
      userId: syntheticUserId,
      sourceEventId: `test_award_1_${suffix}`,
      reason: 'habit_completion',
      xpDelta: 10
    })
    const award2 = await XpLedger.create({
      userId: syntheticUserId,
      sourceEventId: `test_award_2_${suffix}`,
      reason: 'habit_completion',
      xpDelta: 10
    })
    assert(
      Boolean(award1._id) && Boolean(award2._id),
      'XpLedger allows multiple awards with originalLedgerId: null'
    )

    // Immutability check on save
    let immutabilityBlocked = false
    try {
      award1.xpDelta = 999
      await award1.save()
    } catch (err) {
      immutabilityBlocked = err.message.includes('IMMUTABLE_RECORD')
    }
    assert(immutabilityBlocked, 'XpLedger pre(save) blocks modifying xpDelta on existing record')

    // Reversal uniqueness on originalLedgerId
    await XpLedger.create({
      userId: syntheticUserId,
      sourceEventId: `test_rev_1_${suffix}`,
      originalLedgerId: award1._id,
      reason: 'habit_reversal',
      xpDelta: -10
    })
    let dupRevBlocked = false
    try {
      await XpLedger.create({
        userId: syntheticUserId,
        sourceEventId: `test_rev_2_${suffix}`,
        originalLedgerId: award1._id,
        reason: 'habit_reversal',
        xpDelta: -10
      })
    } catch (err) {
      dupRevBlocked = err.code === 11000
    }
    assert(dupRevBlocked, 'XpLedger partial unique index blocks duplicate reversal for same originalLedgerId')
  } finally {
    await HabitLog.deleteMany({ userId: syntheticUserId })
    await XpLedger.deleteMany({ userId: syntheticUserId })
    await disconnectDB()
  }

  console.log('\n========================================')
  console.log(`MODEL TEST SUMMARY: ${passed}/${total} passed (${failed} failed)`)
  console.log('========================================\n')

  if (failed > 0) process.exit(1)
}

run().catch((err) => {
  console.error('Fatal model test error:', err)
  process.exit(1)
})

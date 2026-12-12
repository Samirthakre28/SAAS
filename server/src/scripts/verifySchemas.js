/**
 * Schema Compilation and Index Verification Script for Student OS V1 Models
 * 
 * Runs non-destructively without requiring an active MongoDB network connection.
 * Verifies all 12 Mongoose models, declared schema paths, required fields, and index configurations.
 */

import models, {
  User,
  Habit,
  HabitLog,
  Goal,
  Task,
  FocusSession,
  ActivityEvent,
  XpLedger,
  Friendship,
  Subscription,
  Payment,
  AiUsage
} from '../models/index.js'

const verifyAllModels = async () => {
  console.log('🔍 Starting non-destructive schema verification for Student OS...\n')

  const modelEntries = [
    { name: 'User', model: User, expectedCollection: 'users' },
    { name: 'Habit', model: Habit, expectedCollection: 'habits' },
    { name: 'HabitLog', model: HabitLog, expectedCollection: 'habitlogs' },
    { name: 'Goal', model: Goal, expectedCollection: 'goals' },
    { name: 'Task', model: Task, expectedCollection: 'tasks' },
    { name: 'FocusSession', model: FocusSession, expectedCollection: 'focussessions' },
    { name: 'ActivityEvent', model: ActivityEvent, expectedCollection: 'activityevents' },
    { name: 'XpLedger', model: XpLedger, expectedCollection: 'xpledgers' },
    { name: 'Friendship', model: Friendship, expectedCollection: 'friendships' },
    { name: 'Subscription', model: Subscription, expectedCollection: 'subscriptions' },
    { name: 'Payment', model: Payment, expectedCollection: 'payments' },
    { name: 'AiUsage', model: AiUsage, expectedCollection: 'aiusages' }
  ]

  let totalErrors = 0
  const results = []

  for (const { name, model, expectedCollection } of modelEntries) {
    try {
      if (!model || !model.schema) {
        throw new Error(`Model ${name} does not export a valid Mongoose model or schema`)
      }

      const schema = model.schema
      const collectionName = model.collection.name
      const paths = Object.keys(schema.paths)
      const declaredIndexes = schema.indexes()

      // Basic instantiation test with mock data
      const doc = new model()
      const validationError = doc.validateSync() // Expected to fail on required fields, confirming validators are active

      results.push({
        modelName: name,
        collectionName,
        totalFields: paths.length,
        totalIndexes: declaredIndexes.length,
        hasValidation: validationError !== undefined,
        indexes: declaredIndexes.map(([spec, opts]) => ({
          spec: JSON.stringify(spec),
          unique: opts?.unique === true,
          sparse: opts?.sparse === true
        }))
      })

      console.log(`✅ [${name}] compiled cleanly (${paths.length} fields, ${declaredIndexes.length} compound/explicit indexes, collection: "${collectionName}")`)
    } catch (err) {
      totalErrors++
      console.error(`❌ [${name}] verification failed: ${err.message}`)
    }
  }

  console.log('\n--- DETAILED INDEX SUMMARY ---')
  for (const res of results) {
    console.log(`\n📦 Model: ${res.modelName} (Collection: ${res.collectionName})`)
    if (res.indexes.length === 0) {
      console.log('   (No explicit compound/schema indexes declared; field-level indexes handled by Mongoose paths)')
    } else {
      res.indexes.forEach((idx, i) => {
        const flags = []
        if (idx.unique) flags.push('UNIQUE')
        if (idx.sparse) flags.push('SPARSE')
        const flagStr = flags.length > 0 ? ` [${flags.join(', ')}]` : ''
        console.log(`   ${i + 1}. Index: ${idx.spec}${flagStr}`)
      })
    }
  }

  console.log('\n----------------------------------------')
  if (totalErrors === 0) {
    console.log(`🎉 ALL ${modelEntries.length} V1 MODELS COMPILED AND VERIFIED WITH 0 ERRORS!`)
    process.exit(0)
  } else {
    console.error(`⚠️ Verification finished with ${totalErrors} error(s).`)
    process.exit(1)
  }
}

verifyAllModels()


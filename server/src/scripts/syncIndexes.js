/**
 * EUPRESIA — Safe, Explicit, Non-Destructive MongoDB Index Creator
 *
 * Uses Model.createIndexes() ONLY (idempotent, never drops existing indexes,
 * never runs automatically during normal server startup).
 *
 * Required safety flags:
 *   node src/scripts/syncIndexes.js --confirm --db=<exact_database_name>
 *
 * Example (local QA):
 *   node src/scripts/syncIndexes.js --confirm --db=student_os_qa
 *
 * Example (production Atlas — run intentionally with MONGO_URI set):
 *   node src/scripts/syncIndexes.js --confirm --db=student_os
 */

import '../config/env.js'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import mongoose from 'mongoose'
import { maskMongoUri } from '../config/db.js'
import { config } from '../config/env.js'
import {
  ActivityEvent,
  FocusSession,
  Friendship,
  Goal,
  Habit,
  HabitLog,
  Payment,
  Subscription,
  Task,
  User,
  UserAchievement,
  XpLedger
} from '../models/index.js'

export const MODELS = [
  User,
  Habit,
  HabitLog,
  Goal,
  Task,
  FocusSession,
  ActivityEvent,
  XpLedger,
  UserAchievement,
  Friendship,
  Subscription,
  Payment
]

const parseArgs = (argv) => {
  const confirmed = argv.includes('--confirm')
  const dbArg = argv.find((a) => a.startsWith('--db='))
  const expectedDb = dbArg ? dbArg.slice('--db='.length).trim() : ''
  return { confirmed, expectedDb }
}

const extractDbName = (uri) => {
  if (!uri || typeof uri !== 'string') return ''
  try {
    const parsed = new URL(uri.trim())
    const rawPath = String(parsed.pathname || '').replace(/^\/+/, '').trim()
    if (!rawPath || rawPath.includes('/')) return ''
    return decodeURIComponent(rawPath)
  } catch {
    return ''
  }
}

const run = async () => {
  const { confirmed, expectedDb } = parseArgs(process.argv.slice(2))

  if (!confirmed || !expectedDb) {
    console.error(
      'SAFETY BLOCK: Refusing to run. Pass both --confirm and --db=<exact_database_name>.'
    )
    process.exit(1)
  }

  if (!config.mongoUri) {
    console.error('SAFETY BLOCK: MONGO_URI is not configured.')
    process.exit(1)
  }

  const targetDb = extractDbName(config.mongoUri)
  if (!targetDb) {
    console.error('SAFETY BLOCK: Unable to determine database name from MONGO_URI.')
    process.exit(1)
  }

  if (targetDb !== expectedDb) {
    console.error(
      `SAFETY BLOCK: Target DB mismatch. URI specifies "${targetDb}", but --db passed "${expectedDb}".`
    )
    process.exit(1)
  }

  console.log(`Connecting to ${maskMongoUri(config.mongoUri)} (db: ${targetDb})...`)
  await mongoose.connect(config.mongoUri, {
    serverSelectionTimeoutMS: 8000,
    autoIndex: false
  })

  try {
    console.log('Creating missing indexes non-destructively (no indexes will be dropped)...')
    for (const Model of MODELS) {
      await Model.createIndexes()
      const indexes = await Model.collection.indexes()
      console.log(`  OK [${Model.modelName}] ${indexes.length} indexes verified`)
    }
    console.log(`\nAll ${MODELS.length} model indexes synchronized non-destructively.`)
  } finally {
    await mongoose.disconnect()
  }
}

const isDirectExecution =
  process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)

if (isDirectExecution) {
  run().catch((err) => {
    console.error('INDEX SYNC ERROR:', maskMongoUri(err?.message || 'Unknown error'))
    process.exit(1)
  })
}

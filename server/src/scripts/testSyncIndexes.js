/**
 * EUPRESIA — Non-destructive Index Sync Coverage & Safety Test
 *
 * Verifies:
 * 1. syncIndexes.js includes all 12 registered Mongoose models exactly once.
 * 2. No model mixes sparse + partialFilterExpression on the same index.
 * 3. CLI safety gates block execution without --confirm / --db or on DB mismatch.
 */

import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import allModels from '../models/index.js'
import { MODELS } from './syncIndexes.js'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const syncScriptPath = path.join(__dirname, 'syncIndexes.js')

let passed = 0
let failed = 0

const pass = (label) => {
  passed += 1
  console.log(`  PASS: ${label}`)
}

const fail = (label, err) => {
  failed += 1
  console.error(`  FAIL: ${label}:`, err?.message || err)
}

try {
  const registered = Object.values(allModels)
  const registeredNames = registered.map((m) => m.modelName).sort()
  const syncedNames = MODELS.map((m) => m.modelName)
  const uniqueSyncedNames = new Set(syncedNames)

  assert.equal(registered.length, 12, 'Expected 12 registered Mongoose models')
  assert.equal(MODELS.length, 12, 'syncIndexes.js MODELS must contain exactly 12 entries')
  assert.equal(uniqueSyncedNames.size, 12, 'syncIndexes.js MODELS must not contain duplicates')
  assert.deepEqual([...uniqueSyncedNames].sort(), registeredNames)
  assert.ok(uniqueSyncedNames.has('UserAchievement'), 'UserAchievement must be included')
  pass('syncIndexes.js covers all 12 registered models exactly once (including UserAchievement)')
} catch (err) {
  fail('Model coverage check', err)
}

try {
  for (const Model of MODELS) {
    for (const [, opts] of Model.schema.indexes()) {
      assert.ok(
        !(opts?.sparse && opts?.partialFilterExpression),
        `${Model.modelName} mixes sparse and partialFilterExpression on an index`
      )
    }
  }
  pass('No model mixes incompatible sparse and partialFilterExpression index options')
} catch (err) {
  fail('Index option compatibility check', err)
}

try {
  const testEnv = {
    ...process.env,
    MONGO_URI: 'mongodb://127.0.0.1:27017/student_os_qa'
  }

  const noFlags = spawnSync(process.execPath, [syncScriptPath], { env: testEnv, encoding: 'utf8' })
  assert.equal(noFlags.status, 1)
  assert.match(noFlags.stderr, /SAFETY BLOCK/)

  const noConfirm = spawnSync(process.execPath, [syncScriptPath, '--db=student_os_qa'], {
    env: testEnv,
    encoding: 'utf8'
  })
  assert.equal(noConfirm.status, 1)
  assert.match(noConfirm.stderr, /SAFETY BLOCK/)

  const mismatch = spawnSync(process.execPath, [syncScriptPath, '--confirm', '--db=wrong_db'], {
    env: testEnv,
    encoding: 'utf8'
  })
  assert.equal(mismatch.status, 1)
  assert.match(mismatch.stderr, /Target DB mismatch/)

  const emptyDb = spawnSync(process.execPath, [syncScriptPath, '--confirm', '--db=student_os_qa'], {
    env: { ...process.env, MONGO_URI: 'mongodb://127.0.0.1:27017/' },
    encoding: 'utf8'
  })
  assert.equal(emptyDb.status, 1)
  assert.match(emptyDb.stderr, /Unable to determine database name/)

  pass('CLI safety gates block missing flags, missing DB name, and DB mismatch')
} catch (err) {
  fail('CLI safety gates check', err)
}

console.log(`\nSYNC INDEXES TEST SUMMARY: ${passed}/${passed + failed} passed (${failed} failed)`)
process.exit(failed > 0 ? 1 : 0)

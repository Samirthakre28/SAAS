/**
 * EUPRESIA — Test Database Safety Guard Verification Suite
 *
 * Verifies assertSafeTestEnvironment() fails closed on every unsafe runtime
 * configuration and accepts only explicit local *_test or *_qa MongoDB URIs.
 * Never connects to any database and never prints secrets or credentials.
 */

import assert from 'node:assert/strict'
import { config } from '../config/env.js'
import { assertSafeTestEnvironment } from './testAuthHelper.js'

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

const origNodeEnv = process.env.NODE_ENV
const origRender = process.env.RENDER
const origConfigEnv = config.env
const origMongoUri = config.mongoUri

try {
  // 1. Reject NODE_ENV=production
  try {
    assert.throws(
      () =>
        assertSafeTestEnvironment({
          env: { NODE_ENV: 'production', RENDER: 'false' },
          configEnv: 'test',
          mongoUri: 'mongodb://127.0.0.1:27017/student_os_qa'
        }),
      /NODE_ENV=production/
    )
    pass('Rejects NODE_ENV=production')
  } catch (err) {
    fail('Rejects NODE_ENV=production', err)
  }

  // 2. Reject RENDER=true
  try {
    assert.throws(
      () =>
        assertSafeTestEnvironment({
          env: { NODE_ENV: 'test', RENDER: 'true' },
          configEnv: 'test',
          mongoUri: 'mongodb://127.0.0.1:27017/student_os_qa'
        }),
      /RENDER=true/
    )
    pass('Rejects RENDER=true')
  } catch (err) {
    fail('Rejects RENDER=true', err)
  }

  // 3. Reject app config production env
  try {
    assert.throws(
      () =>
        assertSafeTestEnvironment({
          env: { NODE_ENV: 'test' },
          configEnv: 'production',
          mongoUri: 'mongodb://127.0.0.1:27017/student_os_qa'
        }),
      /production/
    )
    pass('Rejects application config env=production')
  } catch (err) {
    fail('Rejects application config env=production', err)
  }

  // 4. Reject missing MONGO_URI
  try {
    assert.throws(
      () =>
        assertSafeTestEnvironment({
          env: { NODE_ENV: 'test' },
          configEnv: 'test',
          mongoUri: ''
        }),
      /MONGO_URI is missing/
    )
    pass('Rejects missing MONGO_URI')
  } catch (err) {
    fail('Rejects missing MONGO_URI', err)
  }

  // 5. Reject invalid MongoDB URI (fail closed)
  try {
    assert.throws(
      () =>
        assertSafeTestEnvironment({
          env: { NODE_ENV: 'test' },
          configEnv: 'test',
          mongoUri: 'not-a-valid-uri'
        }),
      /Invalid MONGO_URI/
    )
    pass('Rejects invalid MongoDB URI')
  } catch (err) {
    fail('Rejects invalid MongoDB URI', err)
  }

  // 6. Reject remote MongoDB host & mongodb+srv Atlas protocol (no credential leakage)
  try {
    assert.throws(
      () =>
        assertSafeTestEnvironment({
          env: { NODE_ENV: 'test' },
          configEnv: 'test',
          mongoUri: 'mongodb://user:supersecret@db.example.com:27017/student_os_qa'
        }),
      (err) => /non-local MongoDB host/.test(err.message) && !err.message.includes('supersecret')
    )
    assert.throws(
      () =>
        assertSafeTestEnvironment({
          env: { NODE_ENV: 'test' },
          configEnv: 'test',
          mongoUri: 'mongodb+srv://user:supersecret@cluster0.example.mongodb.net/student_os_qa'
        }),
      (err) => /Unsupported MongoDB protocol/.test(err.message) && !err.message.includes('supersecret')
    )
    pass('Rejects remote MongoDB hosts and mongodb+srv:// without leaking credentials')
  } catch (err) {
    fail('Rejects remote MongoDB hosts and mongodb+srv://', err)
  }

  // 7. Reject missing database name
  try {
    assert.throws(
      () =>
        assertSafeTestEnvironment({
          env: { NODE_ENV: 'test' },
          configEnv: 'test',
          mongoUri: 'mongodb://127.0.0.1:27017/'
        }),
      /database name is missing/
    )
    pass('Rejects MongoDB URI with missing database name')
  } catch (err) {
    fail('Rejects MongoDB URI with missing database name', err)
  }

  // 8. Reject local MongoDB with production or non-suffixed DB names
  try {
    for (const badDb of ['student_os', 'eupresia', 'habitflow', 'student_os_prod', 'my_production_qa']) {
      assert.throws(
        () =>
          assertSafeTestEnvironment({
            env: { NODE_ENV: 'test' },
            configEnv: 'test',
            mongoUri: `mongodb://127.0.0.1:27017/${badDb}`
          }),
        /protected\/production database/
      )
    }
    assert.throws(
      () =>
        assertSafeTestEnvironment({
          env: { NODE_ENV: 'test' },
          configEnv: 'test',
          mongoUri: 'mongodb://127.0.0.1:27017/random_local_db'
        }),
      /must explicitly end with "_test" or "_qa"/
    )
    pass('Rejects local MongoDB with production or non-_test/_qa database names')
  } catch (err) {
    fail('Rejects local MongoDB with production or non-_test/_qa database names', err)
  }

  // 9. Accept local MongoDB with _qa database
  try {
    const res = assertSafeTestEnvironment({
      env: { NODE_ENV: 'test' },
      configEnv: 'test',
      mongoUri: 'mongodb://127.0.0.1:27017/student_os_qa'
    })
    assert.equal(res.hostname, '127.0.0.1')
    assert.equal(res.dbName, 'student_os_qa')
    pass('Accepts local 127.0.0.1 MongoDB with _qa database')
  } catch (err) {
    fail('Accepts local 127.0.0.1 MongoDB with _qa database', err)
  }

  // 10. Accept local MongoDB with _test database
  try {
    const res = assertSafeTestEnvironment({
      env: { NODE_ENV: 'development' },
      configEnv: 'development',
      mongoUri: 'mongodb://localhost:27017/eupresia_integration_test'
    })
    assert.equal(res.hostname, 'localhost')
    assert.equal(res.dbName, 'eupresia_integration_test')
    pass('Accepts local localhost MongoDB with _test database')
  } catch (err) {
    fail('Accepts local localhost MongoDB with _test database', err)
  }

  // 11. Verify ambient process.env / config mutation guard (and restore immediately)
  try {
    process.env.NODE_ENV = 'production'
    assert.throws(() => assertSafeTestEnvironment(), /NODE_ENV=production/)
    process.env.NODE_ENV = 'test'
    config.mongoUri = 'mongodb://127.0.0.1:27017/student_os'
    assert.throws(() => assertSafeTestEnvironment(), /protected\/production database/)
    pass('Blocks unsafe ambient process.env / config defaults cleanly')
  } catch (err) {
    fail('Blocks unsafe ambient process.env / config defaults', err)
  }
} finally {
  if (origNodeEnv === undefined) delete process.env.NODE_ENV
  else process.env.NODE_ENV = origNodeEnv
  if (origRender === undefined) delete process.env.RENDER
  else process.env.RENDER = origRender
  config.env = origConfigEnv
  config.mongoUri = origMongoUri
}

console.log(`\nSAFETY GUARD TEST SUMMARY: ${passed}/${passed + failed} passed (${failed} failed)`)
process.exit(failed > 0 ? 1 : 0)

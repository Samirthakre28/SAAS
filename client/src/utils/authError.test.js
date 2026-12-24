import assert from 'node:assert/strict'
import { test } from 'node:test'
import { isTransientAuthError } from './authError.js'

test('401 Unauthorized is NOT transient (clears expired/invalid session)', () => {
  assert.equal(isTransientAuthError({ response: { status: 401 } }), false)
})

test('403 Forbidden is NOT transient (clears unauthorized/deactivated session)', () => {
  assert.equal(isTransientAuthError({ response: { status: 403 } }), false)
})

test('429 Too Many Requests IS transient (preserves existing session)', () => {
  assert.equal(isTransientAuthError({ response: { status: 429 } }), true)
})

test('5xx responses (500, 502, 503, 504) ARE transient (preserve existing session)', () => {
  for (const status of [500, 502, 503, 504]) {
    assert.equal(isTransientAuthError({ response: { status } }), true)
  }
})

test('Network errors (ERR_NETWORK or missing response) ARE transient (preserve existing session)', () => {
  assert.equal(isTransientAuthError({ code: 'ERR_NETWORK' }), true)
  assert.equal(isTransientAuthError(new Error('Network Error')), true)
  assert.equal(isTransientAuthError({ code: 'ERR_NETWORK', response: { status: 401 } }), false)
})

test('Null/undefined error is NOT transient', () => {
  assert.equal(isTransientAuthError(null), false)
  assert.equal(isTransientAuthError(undefined), false)
})

import test from 'node:test'
import assert from 'node:assert/strict'
import { allowLegacyIdentityFallback, cooldownSeconds, signInIdentity, unlockBody, validSignIn } from '../src/utils/studySignIn.js'

const access = { mode: 'access', role: 'owner' }
const invite = { mode: 'invite' }
const token = 'a'.repeat(43)
const state = { points: 0 }
test('Access identity must be supplied by the server and have a known role', () => {
  assert.deepEqual(signInIdentity(access), access)
  assert.deepEqual(signInIdentity({ mode: 'access', role: 'admin' }), { mode: 'access', role: 'admin' })
  assert.equal(signInIdentity({ mode: 'access', role: 'visitor' }), null)
  assert.equal(signInIdentity({ role: 'owner' }), null)
})
test('network, gateway and missing API responses fail closed on the production origin', () => {
  assert.equal(allowLegacyIdentityFallback('/api'), false)
  assert.equal(allowLegacyIdentityFallback('https://example.com/api'), false)
  assert.equal(allowLegacyIdentityFallback('https://127.0.0.1.example.com/'), false)
  for (const status of [0, 401, 403, 404, 500]) assert.equal(signInIdentity({ status, json: true }), null)
  assert.deepEqual(signInIdentity(invite), invite)
  assert.equal(allowLegacyIdentityFallback('http://127.0.0.1:12345'), true)
  assert.equal(allowLegacyIdentityFallback('http://localhost:12345'), true)
  assert.deepEqual(signInIdentity({ status: 404, json: true }, true), invite)
  assert.equal(signInIdentity({ status: 404 }, true), null)
  assert.equal(signInIdentity({ status: 401, json: true }, true), null)
})
test('Access unlock never sends invitation, browser device or explicit role', () => {
  assert.throws(() => unlockBody(access, undefined, token, token))
  assert.deepEqual(unlockBody(access, '9876', token, token), { code: '9876' })
  assert.deepEqual(unlockBody(invite, '9876', token, token), { code: '9876', invitation: token })
  assert.deepEqual(unlockBody(invite, '9876', null, token), { code: '9876', device: token })
  assert.throws(() => unlockBody(null, '9876'))
})
test('Access sign-in rejects a stale or unexpected role and does not depend on localStorage device', () => {
  assert.equal(validSignIn(access, { role: 'owner', session: token, state }), true)
  assert.equal(validSignIn(access, { role: 'admin', session: token, state }), false)
  assert.equal(validSignIn(access, { role: 'owner', session: token, state, error: 'error' }), false)
  assert.equal(validSignIn(access, { role: 'owner', session: 'wrong', state }), false)
  assert.equal(validSignIn(invite, { role: 'owner', session: token, state }), false)
  assert.equal(validSignIn(invite, { role: 'owner', session: token, state, device: token }), true)
})
test('429 responses provide a bounded countdown; other errors do not fake a cooldown', () => {
  assert.equal(cooldownSeconds({ status: 429, retryAfter: 15 }), 15)
  assert.equal(cooldownSeconds({ status: 429 }), 300)
  assert.equal(cooldownSeconds({ status: 429, retryAfter: 100000 }), 300)
  assert.equal(cooldownSeconds({ status: 401, retryAfter: 15 }), 0)
})

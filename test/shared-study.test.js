import assert from 'node:assert/strict'
import { once } from 'node:events'
import { randomBytes, randomUUID } from 'node:crypto'
import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { test } from 'node:test'
import { digest, openStudyDatabase } from '../server/database.js'
import { createStudyServer } from '../server/http.js'

const origin = 'https://study.example.test'
const makeInvite = () => randomBytes(32).toString('base64url')

async function start(t) {
  const dir = mkdtempSync(join(tmpdir(), 'quhan-test-'))
  const file = join(dir, 'study.sqlite')
  const invitations = { owner: makeInvite(), admin: makeInvite() }
  const digests = { owner: digest(invitations.owner), admin: digest(invitations.admin) }
  const database = openStudyDatabase(file, digests)
  const server = createStudyServer(database, origin).listen(0, '127.0.0.1')
  t.after(async () => {
    await new Promise((resolve) => server.close(resolve))
    database.close()
    rmSync(dir, { recursive: true, force: true })
  })
  await once(server, 'listening')

  async function request(path, { session, body, requestOrigin = origin, method = body ? 'POST' : 'GET' } = {}) {
    const response = await fetch(`http://127.0.0.1:${server.address().port}${path}`, {
      method,
      headers: {
        Origin: requestOrigin,
        ...(session ? { Authorization: `Bearer ${session}` } : {}),
        ...(body ? { 'Content-Type': 'application/json' } : {}),
      },
      body: body && JSON.stringify(body),
    })
    return { ...(await response.json()), status: response.status }
  }

  return {
    file, digests, invitations, request,
    unlock: (role) => request('/unlock', { body: { invitation: invitations[role], code: role === 'owner' ? '520' : '1314' } }),
    action: (session, action, requestId = randomUUID()) => request('/action', { session, body: { action, requestId } }),
  }
}

test('private credentials gate both roles; codes alone, wrong role and revoked bindings are refused', async (t) => {
  const { file, digests, invitations, request, unlock, action } = await start(t)
  assert.equal((await request('/unlock', { body: { code: '520' } })).status, 401)
  assert.equal((await request('/unlock', { body: { invitation: invitations.owner, code: '1314' } })).status, 401)
  assert.equal((await request('/study')).status, 401)
  assert.equal((await request('/health', { requestOrigin: 'https://other.example.test' })).status, 403)
  const owner = await unlock('owner')
  const admin = await unlock('admin')
  assert.equal(owner.role, 'owner')
  assert.equal(admin.role, 'admin')
  assert.equal((await action(owner.session, { type: 'adjustPoints', delta: 10, reason: '测试' })).status, 403)
  assert.equal((await action(owner.session, { type: 'sendGift', min: 1, max: 1, message: '测试' })).status, 403)
  assert.equal((await action(owner.session, { type: 'claimGiftPoints', amount: 100 })).status, 403)
  assert.equal((await action(owner.session, { type: 'importJournal', journal: owner.state })).status, 403)
  assert.equal((await action(admin.session, { type: 'checkIn' })).status, 403)
  assert.equal((await action(admin.session, { type: 'claimGift', id: 'test' })).status, 403)
  for (let attempt = 0; attempt < 5; attempt++) {
    const result = await request('/unlock', { body: { device: admin.device, code: '520' } })
    assert.equal(result.status, 401)
  }
  assert.equal((await request('/unlock', { body: { device: admin.device, code: '1314' } })).status, 429)
  assert.equal((await request('/lock', { session: owner.session, method: 'POST' })).status, 200)
  assert.equal((await request('/study', { session: owner.session })).status, 401)

  const rotated = openStudyDatabase(file, { owner: digests.owner, admin: digest(makeInvite()) })
  try {
    assert.equal(rotated.authenticate(admin.session), null)
    assert.equal(rotated.unlock({ device: admin.device, code: '1314' }).status, 401)
    assert.equal(rotated.unlock({ invitation: invitations.admin, code: '1314' }).status, 401)
    assert.equal(rotated.unlock({ device: owner.device, code: '520' }).role, 'owner')
  } finally {
    rotated.close()
  }
})

test('new room starts from zero, awards welcome once across devices, and persists scores on reopen', async (t) => {
  const { file, digests, request, unlock, action } = await start(t)
  const [first, second, admin] = await Promise.all([unlock('owner'), unlock('owner'), unlock('admin')])
  assert.equal(first.state.points, 0)
  assert.deepEqual(first.state.checkins, [])
  assert.deepEqual(first.state.history, [])
  assert.deepEqual(first.gifts, [])
  assert.deepEqual(first.state.coupons.map((coupon) => coupon.itemId), ['milk-tea', 'baji-card'])
  assert.equal(first.state.adminPin, undefined)
  const entrances = await Promise.all([
    action(first.session, { type: 'enterRoom' }),
    action(second.session, { type: 'enterRoom' }),
  ])
  assert.equal(entrances.filter((result) => result.coupon).length, 1)
  const adjust = { type: 'adjustPoints', delta: 30, reason: '测试加分' }
  const id = randomUUID()
  assert.equal((await action(admin.session, adjust, id)).state.points, 30)
  assert.equal((await action(admin.session, adjust, id)).state.points, 30)
  assert.equal((await action(admin.session, { ...adjust, delta: 31 }, id)).status, 409)
  assert.equal((await action(admin.session, { ...adjust, delta: -32 })).status, 409)
  assert.equal((await action(admin.session, { ...adjust, delta: -5 })).state.points, 25)
  const refreshed = await request('/unlock', { body: { device: second.device, code: '520' } })
  assert.equal(refreshed.state.points, 25)
  assert.equal(refreshed.state.coupons.length, 3)

  const reopened = openStudyDatabase(file, digests)
  try {
    assert.equal(reopened.snapshot().state.points, 25)
    assert.equal(reopened.snapshot().state.coupons.length, 3)
  } finally {
    reopened.close()
  }
})

test('fixed and random gift boundaries, private totals until claim, and concurrent claims credit once', async (t) => {
  const { request, unlock, action } = await start(t)
  const [admin, first, second] = await Promise.all([unlock('admin'), unlock('owner'), unlock('owner')])
  for (const [min, max] of [[0, 2], [5, 4], [1, 10001], [1.1, 2], ['2', 2]]) {
    assert.equal((await action(admin.session, { type: 'sendGift', min, max, message: '测试' })).status, 400)
  }
  let balance = 0
  for (const [min, max] of [[10, 50], [1, 1], [10000, 10000]]) {
    const send = { type: 'sendGift', min, max, message: '给你的祝福' }
    const id = randomUUID()
    const gift = await action(admin.session, send, id)
    assert.equal((await action(admin.session, send, id)).giftId, gift.giftId)
    const before = await request('/study', { session: first.session })
    const unopened = before.gifts.find((item) => item.id === gift.giftId)
    assert.deepEqual([unopened.minimum, unopened.maximum, unopened.amount, unopened.message], [min, max, null, send.message])

    const claim = { type: 'claimGift', id: gift.giftId }
    const requests = await Promise.all(Array.from({ length: 12 }, (_, index) =>
      action(index % 2 ? first.session : second.session, claim)
    ))
    const value = requests[0].amount
    assert.ok(Number.isInteger(value) && value >= min && value <= max)
    balance += value
    assert.ok(requests.every((result) => result.amount === value && result.state.points === balance))
    const third = await unlock('owner')
    assert.equal((await action(third.session, claim)).amount, value)
    assert.equal(third.state.history.filter((entry) => entry.reason.includes('积分红包')).length, third.gifts.length)
    assert.equal(third.state.points, balance)
  }
})

import assert from 'node:assert/strict'
import { createHash, randomBytes, randomInt, randomUUID } from 'node:crypto'
import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { test } from 'node:test'
import { DECOR_ITEMS } from '../src/data/decor.js'
import { GACHA_COST } from '../src/data/presets.js'
import { studyWeek } from '../src/utils/studyClock.js'
import { runLocalWorker } from '../server/local-runtime.js'

test('legacy flower enters the album without erasing care, frozen points or the moon gift',async t=>{
  const {database,unlock,request,action}=await start(t)
  const owner=(await unlock('owner')).session
  const admin=(await unlock('admin')).session
  const db=await database()
  await action(admin,{type:'adjustPoints',delta:90,reason:'旧花园'})
  await action(admin,{type:'setPointsFrozen',frozen:true})
  const study=()=>request('/study',{session:owner})
  const before=(await study()).state
  const api=body=>request('/greenhouse',{session:owner,body})
  await db.prepare("INSERT INTO greenhouse_plant VALUES(1,'hyacinth',1)").run()
  for(let i=1;i<=13;i++) await db.prepare("INSERT INTO greenhouse_care VALUES(?,'owner',?)").bind('old'+i,i).run()
  const inventory=await api({type:'claimSeed'})
  assert.equal(inventory.care.length,13)
  assert.equal((await api({type:'sow',seed:inventory.oldest})).status,409)
  const harvest={type:'harvest',id:'legacy'}
  assert.equal((await api(harvest)).status,409)
  await api({type:'water',id:'legacy'})
  const results=await Promise.all([api(harvest),api(harvest)])
  assert.equal(results.filter(r=>r.status===200).length,1)
  const garden=await api()
  assert.equal(garden.bloomGift,'ready')
  assert.equal(garden.album[0].species,'hyacinth')
  assert.equal(garden.album[0].points,1)
  assert.equal(garden.plant,null)
  assert.equal((await db.prepare('select count(*) as n from greenhouse_care').first()).n,14)
  const after=(await study()).state
  assert.equal(after.points,before.points+1)
  assert.equal(after.heldPoints,before.heldPoints)
  assert.deepEqual(after.shopItems,before.shopItems)
  assert.equal((await api({type:'sow',seed:inventory.oldest})).plant.species,'mystery')
  assert.equal((await api(harvest)).status,409)
})

test('moon garden persists through midnight, races, harvest retries and daily cap', async t=>{
  const {unlock,request,database,restart}=await start(t)
  const a=(await unlock('owner')).session, b=(await unlock('owner')).session
  const visitor=(await unlock('admin')).session
  const api=(session,body)=>request('/greenhouse',{session,body})
  const before=(await request('/study',{session:a})).state.points
  const db=await database()
  const {studyGreenhouse}=await import('../server/greenhouse.js')
  const {pickSeed}=await import('../server/garden.js')
  const {FLOWERS,flowerStage}=await import('../src/data/greenhouse.js')
  assert.deepEqual([0,69,70,94,95,99].map(n=>FLOWERS[pickSeed(n,0)].points),[1,1,2,2,3,3])
  for(const type of ['claimSeed','sow','water','harvest'])
    assert.equal((await api(visitor,{type,id:'forged'})).status,403)
  const midnight=Math.floor((Date.now()+8*3600000)/86400000)*86400000-8*3600000
  let time=midnight-30*86400000-1
  const garden=studyGreenhouse(db,()=>time)
  const run=(body,session=a)=>garden.update('owner',body,digest(session))
  await Promise.all([a,b,a].map(token=>run({type:'claimSeed'},token)))
  const inventory=await garden.snapshot('owner')
  assert.equal(inventory.stock,1)
  const {plant}=await run({type:'sow',seed:inventory.oldest})
  assert.equal(plant.species,'mystery')
  const id=plant.id
  time+=2
  const tomorrow=await run({type:'claimSeed'})
  assert.notEqual(tomorrow.today,inventory.today)
  assert.equal(tomorrow.stock,1)
  assert.equal((await run({type:'sow',seed:tomorrow.oldest})).status,409)
  assert.equal((await api(visitor,{type:'water',id})).status,403)
  assert.equal((await api(a,{type:'harvest',id})).status,409)
  const stages=new Set([0])
  for(let i=1;i<=plant.goal;i++){
    time+=86400000*(i===2?8:1)
    await Promise.all([a,b].map(token=>run({type:'water',id},token)))
    const next=await garden.snapshot('owner')
    assert.equal(next.care.length,i)
    assert.equal(next.plant.species==='mystery',i<plant.goal-1)
    stages.add(flowerStage(i,plant.goal).level)
  }
  assert.equal(stages.size,5)
  const mature=await api(visitor)
  assert.ok(mature.plant.bloomedAt)
  const points=FLOWERS[mature.plant.species].points
  const harvest={type:'harvest',id,note:'第一朵',points:500}
  assert.equal((await api(visitor,harvest)).status,403)
  const responses=await Promise.all([a,b,b,a].map(token=>api(token,harvest)))
  assert.equal(responses.filter(r=>r.status===200).length,1)
  assert.equal((await request('/study',{session:a})).state.points,before+points)
  for(const key of ['second','third']){
    await db.prepare("INSERT INTO garden_seeds(id,species,variant,goal,planted,bloomed) VALUES(?,'moon',1,8,1,2)").bind(key).run()
    assert.equal((await api(a,{type:'harvest',id:key})).status,200)
  }
  await restart()
  const album=await api(b)
  assert.equal(album.plant,null)
  assert.equal(album.album.length,3)
  assert.equal(album.earned,3)
  assert.equal(album.album[2].note,'第一朵')
  assert.equal((await api(b,harvest)).status,409)
  assert.equal((await request('/study',{session:b})).state.points,before+3)
})
const origin = 'https://study.example.test'
const digest = (value) => createHash('sha256').update(value).digest('hex')
const makeInvite = () => randomBytes(32).toString('base64url')

async function start(t) {
  const dir = mkdtempSync(join(tmpdir(), 'quhan-test-'))
  const invitations = { owner: makeInvite(), admin: makeInvite() }
  // New role-specific entry codes for every isolated Worker. Disjoint ranges ensure the
  // wrong-role rejection below cannot pass accidentally because the codes match.
  const codes = { owner: String(randomInt(100, 1000)), admin: String(randomInt(1000, 10000)) }
  let bindings = {
    QUHAN_FRONTEND_ORIGIN: origin,
    QUHAN_TIME_ZONE: 'Asia/Shanghai',
    QUHAN_OWNER_INVITE_SHA256: digest(invitations.owner),
    QUHAN_ADMIN_INVITE_SHA256: digest(invitations.admin),
    QUHAN_OWNER_ENTRY_CODE: codes.owner,
    QUHAN_ADMIN_ENTRY_CODE: codes.admin,
  }
  let runtime = await runLocalWorker({ bindings, d1Persist: dir })
  t.after(async () => {
    await runtime.dispose()
    rmSync(dir, { recursive: true, force: true })
  })

  async function restart(overrides = {}) {
    await runtime.dispose()
    bindings = { ...bindings, ...overrides }
    runtime = await runLocalWorker({ bindings, d1Persist: dir })
  }

  async function request(path, { session, body, requestOrigin = origin, method = body ? 'POST' : 'GET' } = {}) {
    const response = await runtime.dispatchFetch(new URL(path, await runtime.ready), {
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
    restart, invitations, codes, request,
    database: () => runtime.getD1Database('STUDY_DB'),
    unlock: (role) => request('/unlock', { body: { invitation: invitations[role], code: codes[role] } }),
    action: (session, action, requestId = randomUUID()) => request('/action', { session, body: { action, requestId } }),
  }
}

test('future letters are private until delivery, cancellable only by author, published once', async t => {
  const { unlock, action, request, database } = await start(t)
  const a = (await unlock('admin')).session
  const b = (await unlock('owner')).session
  const send = {type:'scheduleNote',at:Date.now()+600000,body:'待到花开',atLamp:true}
  assert.equal((await action(b, send)).status,403)
  const key = randomUUID()
  const first = await action(a,send,key)
  const id = first.pendingLetters[0].id
  assert.equal((await action(a,send,key)).pendingLetters.length,1)
  const study = () => request('/study',{session:b})
  const before = await study()
  assert.equal(JSON.stringify(before).includes(send.body),false)
  assert.equal(before.unreadNotes,0)
  assert.equal((await action(b,{type:'wall',pin:true,id,revision:before.revision})).status,409)
  assert.equal((await action(b,{type:'cancelNote',id})).status,409)
  const own = await action(b,{...send,atLamp:false})
  assert.equal((await action(b,{type:'cancelNote',id:own.pendingLetters[0].id})).pendingLetters.length,0)
  await (await database()).prepare('UPDATE future_letters SET deliver_at=?').bind(Date.now()-1).run()
  const [one,two] = await Promise.all([study(),study()])
  assert.equal(one.lampPaper.body,send.body)
  assert.equal(two.notes.length,1)
  assert.equal(two.notes[0].author,'admin')
  assert.equal(two.unreadNotes,1)
  assert.equal((await action(b,{type:'wall',pin:true,id,revision:two.revision})).memories.length,1)
})

test('eight shared slots preserve older notes, lamp paper, order and session boundaries', async t => {
  const { unlock, action, request, restart } = await start(t)
  const a = (await unlock('admin')).session
  const b = (await unlock('owner')).session
  const ids = []
  let data
  for (let i = 0; i < 31; i++) {
    data = await action(i % 2 ? b : a, { type:'sendNote', body:'星光' + i, atLamp:i === 0 })
    ids.push(data.noteId)
  }
  const wall = (session, id, pin = true, revision = data.revision) =>
    action(session, { type:'wall', id, pin, revision })
  assert.equal((await wall('invalid', ids[0])).status, 401)
  assert.equal((await wall(a, 'missing')).status, 409)
  for (let i = 0; i < 8; i++) {
    const rev = data.revision
    data = await wall(i % 2 ? a : b, ids[i])
    assert.equal(data.revision, rev + 1)
  }
  assert.equal((await wall(a, ids[8])).status, 409)
  assert.equal(data.memories[0].atLamp, 1)
  const stale = data.revision
  data = await wall(a, ids[0], false)
  assert.equal((await wall(b, ids[0], true, stale)).status, 409)
  data = await wall(b, ids[8])
  await restart()
  const other = await request('/study', { session:(await unlock('admin')).session })
  assert.deepEqual(other.memories.map(c => c.id), [ids[8], ...ids.slice(1,8)])
  assert.equal((await request('/notes?before=2', {session:b})).notes[0].body, '星光0')
})

test('private credentials gate both roles; codes alone, wrong role and revoked bindings are refused', async (t) => {
  const { restart, invitations, codes, request, unlock, action } = await start(t)
  assert.equal((await request('/unlock', { body: { code: codes.owner } })).status, 401)
  assert.equal((await request('/unlock', { body: { invitation: invitations.owner, code: codes.admin } })).status, 401)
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
    const result = await request('/unlock', { body: { device: admin.device, code: codes.owner } })
    assert.equal(result.status, 401)
  }
  assert.equal((await request('/unlock', { body: { device: admin.device, code: codes.admin } })).status, 429)
  assert.equal((await request('/lock', { session: owner.session, method: 'POST' })).status, 200)
  assert.equal((await request('/study', { session: owner.session })).status, 401)

  await restart({ QUHAN_ADMIN_INVITE_SHA256: digest(makeInvite()) })
  assert.equal((await request('/study', { session: admin.session })).status, 401)
  assert.equal((await request('/unlock', { body: { device: admin.device, code: codes.admin } })).status, 401)
  assert.equal((await request('/unlock', { body: { invitation: invitations.admin, code: codes.admin } })).status, 401)
  assert.equal((await request('/unlock', { body: { device: owner.device, code: codes.owner } })).role, 'owner')
})

test('the shared room Worker accepts short, custom and long timers and only credits the upgrade', async (t) => {
  const { database, action, unlock } = await start(t)
  const { session } = await unlock('owner')
  const db = await database()
  const deadline = Date.now() - 60_000
  for (const modeId of ['minute-14','minute-91','minute-19.5']) {
    const denied = await action(session, { type: 'startFocus', modeId })
    assert.equal(denied.status, 409)
    assert.match(denied.error, /15 到 90/)
  }
  for (const [modeId, minutes, reward, delta] of [
    ['quick',15,5,5], ['standard',25,8,3], ['minute-37',37,13,5],
    ['deep',45,16,3], ['hour',60,20,4], ['extended',90,25,5],
  ]) {
    const before = Date.now()
    const started = await action(session, { type: 'startFocus', modeId })
    assert.equal(started.status, 200)
    const timer = started.state.focusSession
    assert.equal(timer.reward, reward)
    assert.ok(timer.endsAt >= before + minutes * 60_000 && timer.endsAt <= Date.now() + minutes * 60_000)

    // Fast-forward only this isolated test database, not a live session.
    await db.prepare("UPDATE journal SET data=json_set(data, '$.state.focusSession.endsAt', ?) WHERE id=1")
      .bind(deadline).run()
    const finishAction = { type: 'finishFocus', id: timer.id }
    const requestId = randomUUID()
    const finished = await action(session, finishAction, requestId)
    assert.equal(finished.status, 200)
    assert.equal(finished.delta, delta)
    assert.equal(finished.state.points, reward)
    assert.equal(finished.state.focusSession, null)
    assert.equal((await action(session, finishAction, requestId)).state.points, reward)
  }
})

test('legacy Christmas tree gives one redeemable tea across devices, retries and restarts',async t=>{
  const {unlock,action,database,restart}=await start(t)
  const [{session:a},{session:b},{session:admin}]=await Promise.all([unlock('owner'),unlock('owner'),unlock('admin')])
  const light={type:'winterLight'}
  assert.equal((await action(admin,light)).status,403)
  const db=await database()
  const all=[0,1,2,3,4,5,6,7]
  await db.prepare("UPDATE journal SET data=json_set(data,'$.state.winter',json(?)) WHERE id=1")
    .bind(JSON.stringify({owned:all,hung:all})).run()
  const ids=[randomUUID(),randomUUID()]
  const results=await Promise.all([action(a,light,ids[0]),action(b,light,ids[1])])
  assert.deepEqual(results.map(r=>r.status).sort(),[200,409])
  const retry=await action(a,light,ids[results.findIndex(r=>r.status===200)])
  assert.equal(retry.state.points,0)
  assert.equal(retry.state.coupons.filter(c=>c.source==='winter-tree').length,1)
  const tea=retry.state.coupons.find(c=>c.source==='winter-tree')
  assert.equal((await action(a,{type:'useCoupon',id:tea.uid})).status,200)
  await restart()
  const next=await unlock('owner')
  assert.equal(next.state.winter.treeTea,true)
  assert.equal((await action(next.session,light)).status,409)
})

test('winter placement uses server ownership and survives simultaneous devices and restart',async t=>{
  const {unlock,action,database,restart}=await start(t)
  const [{session:a},{session:b},{session:admin}]=await Promise.all([unlock('owner'),unlock('owner'),unlock('admin')])
  const db=await database()
  const wear=item=>({type:'winterEquip',item,wear:true})
  await db.prepare("UPDATE journal SET data=json_set(data,'$.state.winter',json(?)) WHERE id=1")
    .bind(JSON.stringify({boxes:{'2026-12-23':{index:6},'2026-12-24':{index:5}}})).run()
  assert.equal((await action(admin,wear('box-6'))).status,403)
  assert.equal((await action(a,wear('box-1'))).status,409)
  const results=await Promise.all([action(a,wear('box-6')),action(b,wear('box-5'))])
  assert.ok(results.every(r=>r.status===200))
  await restart()
  const next=await unlock('admin')
  assert.deepEqual(next.state.winter.equipped.sort(),['box-5','box-6'])
})

test('sealed winter media stays private and simultaneous opening issues just one gift',async t=>{
  const {unlock,action,database,request}=await start(t)
  const [{session:a},{session:b},{session:admin}]=await Promise.all([unlock('owner'),unlock('owner'),unlock('admin')])
  const db=await database()
  const letter={id:'sealed',at:Date.now()+60000,body:'private-winter',coupon:'热可可',photo:'data:image/jpeg;base64,AAAA',audio:''}
  await db.prepare("UPDATE journal SET data=json_set(data,'$.state.winter',json(?)) WHERE id=1").bind(JSON.stringify({letter})).run()
  const read=session=>request('/winter',{session})
  const open={type:'winterOpen'}
  assert.equal((await action(a,open)).status,409)
  assert.equal((await action(admin,open)).status,403)
  assert.equal((await action(b,{type:'winterLetter'})).status,403)
  assert.equal((await read(a)).status,403)
  assert.equal((await read(admin)).photo,letter.photo)
  await db.prepare("UPDATE journal SET data=json_set(data,'$.state.winter.letter.at',1) WHERE id=1").run()
  assert.equal((await read(b)).status,403)
  const before=await request('/study',{session:a})
  assert.equal(before.state.winter.ready,true)
  assert.equal(JSON.stringify(before).includes(letter.body),false)
  const pair=await Promise.all([action(a,open),action(b,open)])
  assert.deepEqual(pair.map(r=>r.status).sort(),[200,409])
  const after=await request('/study',{session:b})
  assert.equal(after.state.coupons.filter(c=>c.source==='winter').length,1)
  assert.equal(after.state.winter.letter.body,letter.body)
  assert.equal((await read(a)).photo,letter.photo)
})

test('owner-only milestone claim persists across devices, duplicate requests and restart',async t=>{
  const {unlock,action,database,restart}=await start(t)
  const [a,b,admin]=await Promise.all([unlock('owner'),unlock('owner'),unlock('admin')])
  const claim={type:'claimAchievements',points:999}
  assert.equal((await action(admin.session,claim)).status,403)
  const db=await database()
  await db.prepare("UPDATE journal SET data=json_set(data,'$.state.focusStats.totalMinutes',30000,'$.state.focusStats.totalSessions',300) WHERE id=1").run()
  const requestId=randomUUID()
  const pair=await Promise.all([action(a.session,claim,requestId),action(b.session,claim)])
  assert.deepEqual(pair.map(r=>r.achievementAward.points).sort((x,y)=>x-y),[0,40])
  const retry=await action(a.session,claim,requestId)
  assert.equal(retry.state.points,40)
  assert.equal(retry.state.coupons.filter(c=>c.source==='achievement').length,1)
  await restart()
  const next=await unlock('owner')
  assert.equal(next.state.history.filter(row=>row.reason.includes('成就册')).length,1)
  assert.equal((await action(next.session,claim)).achievementAward.points,0)
  const view=await unlock('admin')
  assert.equal(view.state.achievementClaims.tea,true)
  assert.ok(view.state.coupons.every(c=>!c.code))
})

test('new room starts from zero, awards welcome once across devices, and persists scores on reopen', async (t) => {
  const { restart, codes, request, unlock, action } = await start(t)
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
  const refreshed = await request('/unlock', { body: { device: second.device, code: codes.owner } })
  assert.equal(refreshed.state.points, 25)
  assert.equal(refreshed.state.coupons.length, 3)

  await restart()
  const reopened = await request('/study', { session: refreshed.session })
  assert.equal(reopened.state.points, 25)
  assert.equal(reopened.state.coupons.length, 3)
})

test('fixed and random gift boundaries, private totals until claim, and concurrent claims credit once', async (t) => {
  const { request, unlock, action, restart } = await start(t)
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
  const recorded = await request('/study', { session: first.session })
  await restart()
  const reopened = await request('/study', { session: first.session })
  assert.deepEqual(reopened.gifts, recorded.gifts)
  assert.equal(reopened.state.points, balance)
  const existing = reopened.gifts[0]
  assert.equal((await action(second.session, { type: 'claimGift', id: existing.id })).amount, existing.amount)
  assert.equal((await request('/study', { session: first.session })).state.points, balance)
})

test('D1 preserves every award when two different claims race with an administrative adjustment', async (t) => {
  const { request, unlock, action } = await start(t)
  const [admin, owner] = await Promise.all([unlock('admin'), unlock('owner')])
  const send = (amount) => action(admin.session, { type: 'sendGift', min: amount, max: amount, message: '测试' })
  const [first, second] = await Promise.all([send(7), send(11)])
  const results = await Promise.all([
    action(admin.session, { type: 'adjustPoints', delta: 10, reason: '测试加分' }),
    action(owner.session, { type: 'claimGift', id: first.giftId }),
    action(owner.session, { type: 'claimGift', id: second.giftId }),
  ])
  assert.ok(results.every((result) => result.status === 200))
  const final = await request('/study', { session: owner.session })
  assert.equal(final.state.points, 28)
  assert.equal(final.state.history.length, 3)
})

test('both roles can reply, retries deduplicate and each read marker only tracks incoming notes', async (t) => {
  const { request, unlock, action, restart } = await start(t)
  const [admin, owner, secondDevice] = await Promise.all([unlock('admin'), unlock('owner'), unlock('owner')])
  assert.deepEqual(owner.notes, [])
  assert.equal(owner.notesReadThrough, 0)
  const body = '合成留言 🌿\n第二行 <img src=x onerror=alert(1)>'
  const send = { type: 'sendNote', body }
  assert.equal((await action(owner.session, { ...send, atLamp: true })).status, 403)
  assert.equal((await request('/action', { body: { action: send, requestId: randomUUID() } })).status, 401)
  assert.equal((await action(admin.session, { ...send, body: ' '.repeat(20) })).status, 400)
  assert.equal((await action(admin.session, { ...send, body: '香'.repeat(1001) })).status, 400)

  const idem = randomUUID()
  const sends = await Promise.all(Array.from({ length: 8 }, () => action(admin.session, send, idem)))
  assert.ok(sends.every((response) => response.status === 200 && response.noteId === sends[0].noteId))
  assert.equal((await action(admin.session, { ...send, body: '不同内容' }, idem)).status, 409)
  const first = (await request('/study', { session: owner.session })).notes[0]
  assert.equal(first.body, body)
  assert.equal(first.author, 'admin')
  assert.equal(first.id, sends[0].noteId)
  assert.equal(sends[0].notes.length, 1)
  assert.ok(first.sentAt > 0)
  const sentAgain = await action(admin.session, { type: 'sendNote', body: '猫'.repeat(1000) })
  assert.equal(sentAgain.status, 200)
  const latest = sentAgain.notes[0]

  assert.equal((await action(admin.session, { type: 'readNotes', id: latest.id })).notesReadThrough, 0)
  assert.equal((await action(owner.session, { type: 'readNotes', id: 'missing' })).status, 404)
  assert.equal((await action(secondDevice.session, { type: 'readNotes', id: latest.id })).notesReadThrough, latest.sequence)
  assert.equal((await action(owner.session, { type: 'readNotes', id: first.id })).notesReadThrough, latest.sequence)
  const reply = { type: 'sendNote', body: '我收到啦', replyTo: first.id }
  assert.equal((await action(owner.session, { ...reply, replyTo: 'missing' })).status, 404)
  const ownReply = await action(owner.session, reply)
  assert.equal(ownReply.notes[0].replyExcerpt, body)
  assert.equal(ownReply.notes[0].author, 'owner')
  assert.equal(ownReply.unreadNotes, 0)
  assert.equal((await request('/study', { session: admin.session })).unreadNotes, 1)
  const adminRead = await action(admin.session, { type: 'readNotes', id: ownReply.noteId })
  assert.equal(adminRead.unreadNotes, 0)
  assert.equal(adminRead.notesReadThrough, ownReply.notes[0].sequence)
  const older = await request(`/notes?before=${ownReply.notes[0].sequence}`, { session: admin.session })
  assert.deepEqual(older.notes.map((note) => note.id), [latest.id, first.id])
  await restart()
  const persisted = await request('/study', { session: owner.session })
  assert.deepEqual(persisted.notes.map((note) => note.id), [ownReply.noteId, latest.id, first.id])
  assert.equal(persisted.notesReadThrough, latest.sequence)
  assert.equal(persisted.state.points, 0)
  assert.deepEqual(persisted.state.history, [])
})

test('a decor point purchase is atomic and owned placements survive a new device and restart', async (t) => {
  const { request, unlock, action, restart } = await start(t)
  const [admin, owner, secondDevice] = await Promise.all([unlock('admin'), unlock('owner'), unlock('owner')])
  const item = 'terracotta-plant'
  const buy = { type: 'buyDecor', id: item }
  const equip = { type: 'equipDecor', id: item, slot: 'desk' }
  assert.equal((await action(owner.session, buy)).status, 409)
  assert.equal((await action(owner.session, equip)).status, 409)
  assert.equal((await action(admin.session, buy)).status, 403)
  await action(admin.session, { type: 'adjustPoints', delta: 100, reason: '装扮测试' })
  const firstRequest = randomUUID()
  const results = await Promise.all([
    action(owner.session, buy, firstRequest), action(secondDevice.session, buy),
  ])
  assert.deepEqual(results.map(({ status }) => status).sort(), [200, 409])
  const purchased = await request('/study', { session: owner.session })
  assert.equal(purchased.state.points, 80)
  assert.equal(purchased.state.history.filter(({ reason }) => reason.startsWith('购买装扮')).length, 1)
  assert.deepEqual(purchased.state.decor.owned, [item])
  assert.equal((await action(owner.session, { ...equip, slot: 'rug' })).status, 409)
  assert.equal((await action(owner.session, equip)).status, 200)
  await restart()
  assert.deepEqual((await request('/study', { session: secondDevice.session })).state.decor.equipped, { desk: item })
  assert.equal((await action(secondDevice.session, { ...equip, id: 'porcelain-vase' })).state.points, 80)
  assert.deepEqual((await action(secondDevice.session, { ...equip, id: null })).state.decor.equipped, {})
})

test('legacy notes keep their author, lamp placement, read progress and older pages', async (t) => {
  const { database, unlock, request } = await start(t)
  const db = await database()
  const inserts = Array.from({ length: 32 }, (_, index) => db.prepare(
    'INSERT INTO study_notes (id, request_id, body, sent_at) VALUES (?, ?, ?, ?)',
  ).bind(`old-${index}`, `req-${index}`, `旧留言 ${index}`, index))
  await db.batch([
    ...inserts,
    db.prepare("INSERT INTO study_lamp_notes (note_id) VALUES ('old-0')"),
    db.prepare("INSERT INTO study_notes_read (id, sequence, write_id) VALUES (1, 2, 'legacy')"),
  ])
  const owner = await unlock('owner')
  const admin = await unlock('admin')
  assert.equal(owner.notes.length, 30)
  assert.equal(owner.unreadNotes, 30)
  assert.equal(owner.notesReadThrough, 2)
  assert.equal(owner.hasOlderNotes, true)
  assert.equal(owner.lampPaper.id, 'old-0')
  assert.equal(admin.unreadNotes, 0)
  const path = `/notes?before=${owner.notes.at(-1).sequence}`
  assert.equal((await request(path)).status, 401)
  const older = await request(path, { session: owner.session })
  assert.deepEqual(older.notes.map(({ id, author, atLamp }) => [id, author, atLamp]), [
    ['old-1', 'admin', 0], ['old-0', 'admin', 1],
  ])
  assert.equal(older.hasOlderNotes, false)
})

test('3D visits show committed decor, expire on departure, and leave a separate cup', async (t) => {
  const { request, action, unlock, database, restart } = await start(t)
  const [admin, owner, otherAdmin] = await Promise.all([unlock('admin'), unlock('owner'), unlock('admin')])
  const id = randomUUID()
  const requestId = randomUUID()
  const visit = (session, type, extra = {}) => request('/visit', { session, body: { type, id, ...extra } })
  const arrive = () => visit(admin.session, 'enter')
  const ownerView = () => request('/visit', { session: owner.session })
  assert.equal((await request('/visit')).status, 401)
  assert.equal((await visit(owner.session, 'enter')).status, 403)
  assert.equal((await ownerView()).activeUntil, null)
  await action(owner.session, { type: 'equipDecor', id: 'porcelain-vase', slot: 'desk' })
  await action(owner.session, { type: 'saveGoal', body: '她的私人目标' })
  assert.deepEqual((await arrive()).equipped, { desk: 'porcelain-vase' })
  const arrival = await ownerView()
  assert.ok(arrival.activeUntil > Date.now())
  assert.ok(arrival.arrivalAt > Date.now() - 6000)
  assert.equal((await arrive()).arrivalAt, arrival.arrivalAt)
  assert.equal((await visit(otherAdmin.session, 'wave')).status, 409)
  assert.ok((await visit(admin.session, 'wave')).waveUntil > Date.now())
  assert.ok((await ownerView()).waveUntil > Date.now())
  assert.equal((await visit(admin.session, 'cup', { message: '字'.repeat(21), requestId })).status, 400)
  const first = await visit(admin.session, 'cup', { message: '新地毯真好看', requestId })
  const second = await visit(admin.session, 'cup', { message: '我下次再来', requestId: randomUUID() })
  assert.deepEqual((await visit(admin.session, 'cup', { message: '新地毯真好看', requestId })).cup, second.cup)
  assert.equal(first.cup.message, '新地毯真好看')
  assert.equal(second.cup.expiresAt - second.cup.leftAt, 86_400_000)
  const parallelId = randomUUID()
  await visit(otherAdmin.session, 'enter', { id: parallelId })
  assert.equal((await visit(otherAdmin.session, 'emoji', { id: parallelId, emoji: '🔔' })).status, 400)
  const db = await database()
  await db.prepare("UPDATE study_visit_effects SET sent_at=0 WHERE kind='emoji'").run()
  const emojiRequests = await Promise.all([
    visit(admin.session, 'emoji', { emoji: '🐈' }),
    visit(otherAdmin.session, 'emoji', { id: parallelId, emoji: '💛' }),
  ])
  assert.deepEqual(emojiRequests.map(({ status }) => status).sort(), [200, 429])
  assert.deepEqual((await ownerView()).reaction, emojiRequests.find(({ status }) => status === 200).reaction)
  const oneLeft = await visit(admin.session, 'leave')
  assert.ok(oneLeft.activeUntil > Date.now())
  assert.equal(oneLeft.waveUntil, null)
  const left = await visit(otherAdmin.session, 'leave', { id: parallelId })
  assert.equal(left.activeUntil, null)
  assert.equal((await arrive()).status, 409)
  await restart()
  const stored = await ownerView()
  assert.deepEqual(stored.cup, second.cup)
  assert.equal(stored.activeUntil, null)
  assert.equal(stored.equipped, undefined)
  const room = await request('/visit', { session: admin.session })
  assert.deepEqual(Object.keys(room).sort(), ['activeUntil', 'arrivalAt', 'cup', 'equipped', 'reaction', 'serverTime', 'status', 'waveUntil'])
  await (await database()).prepare('UPDATE study_visit_effects SET sent_at=0').run()
  const quiet = await ownerView()
  assert.equal(quiet.arrivalAt, null)
  assert.equal(quiet.reaction, null)
  const restartedDb = await database()
  await restartedDb.prepare('UPDATE study_visit_cup SET left_at=0').run()
  assert.equal((await ownerView()).cup, null)
  const late = randomUUID()
  await visit(admin.session, 'enter', { id: late })
  await restartedDb.prepare('UPDATE study_visits SET expires_at=0 WHERE id=?').bind(late).run()
  assert.equal((await ownerView()).activeUntil, null)
})

test('admin data uses the authenticated snapshot without exposing voucher codes or homework text', async (t) => {
  const { request, unlock, action } = await start(t)
  const [admin, owner] = await Promise.all([unlock('admin'), unlock('owner')])
  assert.deepEqual(admin.state.checkins, { total: 0, recent: [] })
  assert.deepEqual(admin.state.completedDailyTasks, [])
  assert.equal(admin.state.focusStats.totalSessions, 0)
  assert.ok(admin.state.coupons.every((coupon) => !Object.hasOwn(coupon, 'code')))
  assert.equal((await action(owner.session, { type: 'addHomework', text: '合成的私有作业' })).status, 200)
  await action(owner.session, { type: 'checkIn' })
  await action(owner.session, { type: 'setDailyTask', id: 'eat-well', done: true })
  const used = await action(owner.session, { type: 'useCoupon', id: owner.state.coupons[0].uid })
  const dashboard = await request('/study', { session: admin.session })
  assert.equal(dashboard.state.points, used.state.points)
  assert.equal(dashboard.state.checkins.total, 1)
  assert.equal(dashboard.state.checkins.recent.length, 1)
  assert.deepEqual(dashboard.state.completedDailyTasks[0][1], ['eat-well'])
  assert.equal(dashboard.state.taskTotal,1)
  assert.equal(dashboard.state.history.length, 2)
  assert.equal(dashboard.state.coupons[0].used, true)
  assert.ok(dashboard.state.coupons[0].usedAt)
  assert.equal(dashboard.state.coupons[0].code, undefined)
  assert.equal(dashboard.state.homeworkList, undefined)
  assert.equal(used.state.coupons[0].code, owner.state.coupons[0].code)
  assert.equal((await request('/study')).status, 401)
})

test('lamp paper and private tomorrow goal leave the existing journal and gifts unchanged', async (t) => {
  const { request, unlock, action } = await start(t)
  const [owner, admin] = await Promise.all([unlock('owner'), unlock('admin')])
  await action(owner.session, { type: 'enterRoom' })
  await action(admin.session, { type: 'adjustPoints', delta: 61, reason: 'Synthetic baseline' })
  const before = await request('/study', { session: owner.session })
  assert.equal(before.state.coupons.length, 3)
  assert.equal(before.state.points, 61)
  assert.equal((await action(admin.session, { type: 'saveGoal', body: 'Private' })).status, 403)
  const goal = { type: 'saveGoal', body: '明天做一件重要的事' }
  const goalId = randomUUID()
  assert.equal((await action(owner.session, goal, goalId)).tomorrowGoal.body, goal.body)
  const sent = await action(admin.session, { type: 'sendNote', body: 'Synthetic lamp paper', atLamp: true })
  assert.equal(sent.notes[0].atLamp, 1)
  assert.ok(!Object.hasOwn(sent, 'tomorrowGoal'))
  assert.equal((await action(owner.session, { type: 'sendNote', body: 'Unauthorized', atLamp: true })).status, 403)
  await action(owner.session, { type: 'saveGoal', body: '后来保存的目标' })
  await action(owner.session, goal, goalId)
  const otherDevice = await unlock('owner')
  assert.equal(otherDevice.tomorrowGoal.body, '后来保存的目标')
  assert.deepEqual(otherDevice.state, before.state)
  assert.deepEqual(otherDevice.gifts, before.gifts)
})

test('room phases use Beijing clock boundaries', async () => {
  const { studyPhase } = await import('../src/utils/studyClock.js')
  for (const [time, phase] of [
    ['2026-12-04T21:59:59Z', 'night'], ['2026-12-04T22:00:00Z', 'day'],
    ['2026-12-04T09:59:59Z', 'day'], ['2026-12-04T10:00:00Z', 'dusk'],
    ['2026-12-04T11:59:59Z', 'dusk'], ['2026-12-04T12:00:00Z', 'night'],
  ]) assert.equal(studyPhase(new Date(time)), phase)
})

test('reward rollout preserves a pre-update room, reprices only presets and commits one concurrent award', async (t) => {
  const { database, restart, request, unlock, action } = await start(t)
  const owner = await unlock('owner')
  const admin = await unlock('admin')
  assert.deepEqual([owner.state.roomRewards.compensation, owner.state.roomRewards.free], [null, 1])

  const db = await database()
  const writeRoom = async (targetDb, room) => targetDb.prepare('UPDATE journal SET data=?, revision=revision+1 WHERE id=1')
    .bind(JSON.stringify(room)).run()
  const { roomRewards: _newFeature, ...state } = owner.state
  const priorPrices = [100, 150, 120, 80, 180, 200, 300]
  const custom = { id: randomUUID(), name: '自定义', cost: 81 }
  const oldRoom = {
    state: {
      ...state, points: 425, totalEarned: 500, welcomeCouponStatus: 'issued',
      history: Array.from({ length: 50 }, (_, index) => ({ id: `old-${index}`, delta: index + 1 })),
      checkins: ['2026-11-01'], homeworkList: [{ id: 'private', text: '旧书房任务' }],
      coupons: state.coupons.map((coupon, i) => i ? coupon : { ...coupon, used: true, usedAt: '11月1日' }),
      shopItems: [...state.shopItems.map((item, i) => ({ ...item, cost: priorPrices[i] })), custom],
      decor: { owned: ['ruby-rug'], equipped: { desk: 'porcelain-vase', rug: 'ruby-rug' } },
    },
    gifts: [{ id: 'old-gift', amount: 8, claimedAt: 1 }],
  }
  await db.prepare('DROP TABLE study_visit_effects').run()
  await writeRoom(db, oldRoom)
  await restart()
  assert.equal((await request('/health')).ready, true)

  const [first, second] = await Promise.all([unlock('owner'), unlock('owner')])
  const { roomRewards, shopItems, decor, ...preserved } = first.state
  const { shopItems: _oldPrices, decor: _oldDecor, ...oldState } = oldRoom.state
  assert.deepEqual(preserved, oldState)
  assert.deepEqual(first.gifts, oldRoom.gifts)
  assert.deepEqual(shopItems.map((item) => item.cost), [200, 270, 215, 145, 325, 360, 540, 81])
  assert.deepEqual(shopItems.at(-1), custom)
  assert.equal(GACHA_COST, 70)
  assert.deepEqual(DECOR_ITEMS.filter(({ limited }) => !limited).map(({ cost }) => cost), [0, 20, 35, 40, 45, 55, 50])
  assert.deepEqual(decor.equipped, oldRoom.state.decor.equipped)
  assert.deepEqual(decor.owned, ['ruby-rug', roomRewards.compensation])
  assert.ok(DECOR_ITEMS.some((item) => item.id === roomRewards.compensation && item.cost > 0))
  assert.deepEqual(second.state, first.state)

  const requestId = randomUUID()
  const freeDraw = { type: 'drawMoon', allowPoints: false }
  const results = await Promise.all([
    action(first.session, freeDraw, requestId),
    action(second.session, freeDraw),
  ])
  assert.deepEqual(results.map(({ status }) => status).sort(), [200, 409])
  const winner = results.find(({ status }) => status === 200)
  assert.ok([3, 5, 8].includes(winner.moonDays))
  assert.equal(winner.state.points, oldRoom.state.points)
  assert.equal(winner.state.roomRewards.free, 0)
  assert.equal((await request('/study', { session: first.session })).state.roomRewards.free, 0)
  assert.equal((await action(admin.session, freeDraw)).status, 403)

  const paid = { type: 'drawMoon', allowPoints: true }
  const paidId = randomUUID()
  const beforePaid = { ...winner.state, roomRewards: { ...winner.state.roomRewards, days: 29 } }
  const restartedDb = await database()
  await writeRoom(restartedDb, { ...oldRoom, state: beforePaid })
  const [draw, repeat] = await Promise.all([
    action(first.session, paid, paidId),
    action(second.session, paid, paidId),
  ])
  assert.equal(draw.moonDays, repeat.moonDays)
  assert.equal(draw.state.points, 365)
  assert.equal(draw.state.roomRewards.days, 29 + draw.moonDays - 30)
  assert.equal(draw.state.coupons.filter(({ itemId }) => itemId === 'moon-card').length, 1)
  assert.deepEqual(draw.state.coupons.slice(1), oldRoom.state.coupons)
  assert.deepEqual(draw.state.history.slice(1), oldRoom.state.history)
  assert.equal(draw.state.history[0].delta, -60)
  const used = await action(first.session, { type: 'useCoupon', id: draw.state.coupons[0].uid })
  assert.equal(used.coupon.used, true)

  const finding = { type: 'findWeekly', finding: 'bookmark' }
  const hits = await Promise.all([action(first.session, finding), action(second.session, finding)])
  assert.deepEqual(hits.map(({ status }) => status).sort(), [200, 409])
  const afterFinding = hits.find(({ status }) => status === 200)
  assert.equal(afterFinding.state.points, 368)
  const week = studyWeek()
  const aged = { ...afterFinding.state, roomRewards: { ...afterFinding.state.roomRewards, freeWeek: week - 5, claimed: { bookmark: week - 1 } } }
  await writeRoom(restartedDb, { ...oldRoom, state: aged })
  assert.equal((await request('/study', { session: first.session })).state.roomRewards.free, 2)
  assert.equal((await action(first.session, finding)).delta, 3)

  const allOwned = { ...oldRoom.state, decor: { ...oldRoom.state.decor, owned: DECOR_ITEMS.filter(({ cost }) => cost > 0).map(({ id }) => id) } }
  await writeRoom(restartedDb, { ...oldRoom, state: allOwned })
  const limited = (await unlock('owner')).state
  assert.equal(limited.roomRewards.compensation, 'lavender-cushion')
  assert.deepEqual(limited.decor.equipped, allOwned.decor.equipped)
  assert.ok(limited.decor.owned.includes('lavender-cushion'))
})

test('greenhouse games keep both players’ strokes and share the mosaic across sessions', async (t) => {
  const { unlock, request, restart } = await start(t)
  const owner = (await unlock('owner')).session
  const admin = (await unlock('admin')).session
  const games = (session, body) => request('/greenhouse', { session, body })
  const drawing = (points, sheet = 0) => ({ type: 'windowStroke', sheet, id: randomUUID(), points })
  const first = drawing([[100, 200], [150, 250]])
  const second = drawing([[0, 0]])
  assert.equal((await games(undefined, first)).status, 401)
  assert.equal((await games(admin, drawing([[1001, 17]]))).status, 400)
  await Promise.all([games(owner, first), games(admin, second)])
  await games(owner, first)
  const reloaded = (await unlock('admin')).session
  let view = (await games(reloaded)).games
  assert.deepEqual(view.window.strokes.map((stroke) => stroke.role).sort(), ['admin', 'owner'])
  assert.deepEqual(view.window.strokes.find((stroke) => stroke.id === first.id).points, first.points)
  assert.equal((await games(owner, { type: 'windowNext', sheet: 0 })).games.window.sheet, 1)
  assert.equal((await games(admin, drawing([[4, 5]]))).status, 409)
  view = (await games(admin)).games
  assert.deepEqual(view.window.strokes, [])
  assert.equal(view.window.previous.length, 2)

  const swap = (session, from, to, revision) => games(session, { type: 'mosaicSwap', from, to, revision })
  assert.equal((await swap(owner, -1, 0, 0)).status, 400)
  assert.equal((await games(owner, { type: 'mosaicNext', round: 0, revision: 0 })).status, 409)
  const raced = await Promise.all([swap(owner, 1, 0, 0), swap(admin, 1, 0, 0)])
  assert.equal(raced.filter((reply) => reply.status === 409).length, 1)
  assert.deepEqual((await games(admin)).games.mosaic.cells.slice(0, 2), [1, 0])
  await swap(admin, 3, 2, 1)
  await swap(owner, 5, 6, 2)
  view = (await swap(admin, 7, 8, 3)).games
  assert.deepEqual(view.mosaic.cells, [1, 0, 1, 0, 0, 0, 1, 0, 1])
  assert.equal((await games(owner, { type: 'mosaicNext', round: 0, revision: 4 })).games.mosaic.round, 1)
  await restart()
  view = (await games(reloaded)).games
  assert.equal(view.window.previous.length, 2)
  assert.equal(view.mosaic.round, 1)
})

test('greenhouse syncs once-per-role Beijing care and leaves a legacy journal intact', async (t) => {
  const { database, unlock, request, action } = await start(t)
  const owner = await unlock('owner')
  const secondOwner = await unlock('owner')
  const admin = await unlock('admin')
  const db = await database()
  await action(admin.session, { type: 'adjustPoints', delta: 250, reason: '合成旧积分' })
  await action(admin.session, { type: 'sendGift', min: 9, max: 9, message: '合成红包' })
  await action(owner.session, { type: 'buyDecor', id: 'ruby-rug' })
  await action(owner.session, { type: 'equipDecor', id: 'ruby-rug', slot: 'rug' })
  await action(owner.session, { type: 'checkIn' })
  const old = (await db.prepare('SELECT revision,data FROM journal WHERE id=1').first())
  const greenhouse = (session, body) => request('/greenhouse', { session, body })
  assert.equal((await greenhouse()).status, 401)
  assert.equal((await greenhouse(owner.session)).plant, null)
  assert.deepEqual((await greenhouse(admin.session, { type: 'water' })).care, [])
  assert.equal((await greenhouse(admin.session, { type: 'plant', species: 'daisy' })).status, 403)
  assert.equal((await greenhouse(owner.session, { type: 'plant', species: 'other' })).status, 400)
  await db.prepare("INSERT INTO greenhouse_plant VALUES(1,'hyacinth',?)").bind(Date.now()).run()
  const plant = await greenhouse(owner.session)
  assert.equal(plant.plant.species, 'hyacinth')
  assert.equal((await greenhouse(secondOwner.session, { type: 'plant', species: 'daisy' })).status,400)
  assert.deepEqual((await greenhouse(secondOwner.session)).plant, plant.plant)
  await Promise.all([owner.session, secondOwner.session, admin.session, admin.session].map((session) =>
    greenhouse(session, { type: 'water' }),
  ))
  const firstDay = await greenhouse(secondOwner.session)
  assert.deepEqual(firstDay.care.map(({ role }) => role).sort(), ['admin', 'owner'])
  assert.ok(firstDay.care.every(({ day }) => day === firstDay.today))

  const { studyGreenhouse } = await import('../server/greenhouse.js')
  const { digest: hash } = await import('../server/credentials.js')
  const ownerHash = await hash(owner.session)
  // A fixed historical midnight keeps this calendar check independent of session expiry.
  const nextMidnight = Date.parse('2001-10-04T16:00:00Z')
  assert.equal((await studyGreenhouse(db, () => nextMidnight - 1000).update('owner', { type: 'water' }, ownerHash)).care.length, 3)
  const nextDay = await studyGreenhouse(db, () => nextMidnight + 1000).update('owner', { type: 'water' }, ownerHash)
  assert.equal(nextDay.care.length, 4)
  assert.ok(nextDay.care.some(({ day }) => day === nextDay.today))

  for (let i = 1; i <= 9; i++) {
    await db.prepare("INSERT INTO greenhouse_care VALUES (?, 'owner', ?)")
      .bind(`2000-01-${String(i).padStart(2, '0')}`, i).run()
  }
  const tomorrow = studyGreenhouse(db, () => nextMidnight + 86_400_000 + 1000)
  await Promise.all([
    tomorrow.update('owner', { type: 'water' }, ownerHash),
    tomorrow.update('admin', { type: 'water' }, await hash(admin.session)),
  ])
  assert.equal((await tomorrow.snapshot()).care.length, 14)
  assert.deepEqual(await db.prepare('SELECT revision,data FROM journal WHERE id=1').first(), old)
})

test('one bloom gift survives a full weekly allowance and commits with the existing moon prize', async (t) => {
  const { database, unlock, request, action, restart } = await start(t)
  const [owner, second, admin] = await Promise.all([unlock('owner'), unlock('owner'), unlock('admin')])
  const greenhouse = (session, body) => request('/greenhouse', { session, body })
  const draw = { type: 'drawBloomMoon' }
  const db = await database()
  assert.equal((await greenhouse(owner.session)).bloomGift, 'pending')
  assert.equal((await action(owner.session, draw)).status, 409)
  assert.equal((await action(admin.session, draw)).status, 403)
  await db.prepare("INSERT INTO greenhouse_plant VALUES(1,'daisy',?)").bind(Date.now()).run()
  await action(admin.session, { type: 'adjustPoints', delta: 125, reason: '花开测试' })
  const room = JSON.parse((await db.prepare('SELECT data FROM journal WHERE id=1').first()).data)
  room.state.roomRewards = { ...room.state.roomRewards, free: 2, days: 29 }
  await db.batch([
    db.prepare('UPDATE journal SET data=?, revision=revision+1 WHERE id=1').bind(JSON.stringify(room)),
    ...Array.from({ length: 13 }, (_, i) => db.prepare("INSERT INTO greenhouse_care VALUES (?, 'owner', ?)")
      .bind(`2000-01-${String(i + 1).padStart(2, '0')}`, i)),
  ])
  assert.equal((await greenhouse(owner.session)).bloomGift, 'pending')
  assert.equal((await action(owner.session, draw)).status, 409)
  const finalCare = await greenhouse(admin.session, { type: 'water' })
  assert.equal(finalCare.care.length, 14)
  assert.equal(finalCare.bloomGift, undefined)
  assert.equal((await greenhouse(second.session)).bloomGift, 'ready')

  // Restart with a fully grown plant and a journal that has never stored the gift flag.
  await restart()
  assert.equal((await greenhouse(owner.session)).bloomGift, 'ready')
  const ids = [randomUUID(), randomUUID()]
  const results = await Promise.all([action(owner.session, draw, ids[0]), action(second.session, draw, ids[1])])
  assert.deepEqual(results.map(({ status }) => status).sort(), [200, 409])
  const index = results.findIndex(({ status }) => status === 200)
  const prize = results[index]
  assert.ok([3, 5, 8].includes(prize.moonDays))
  assert.equal(prize.moonCost, 0)
  assert.equal(prize.moonCouponIssued, true)
  assert.equal(prize.state.roomRewards.days, prize.moonDays - 1)
  assert.equal(prize.state.roomRewards.free, 2)
  assert.equal(prize.state.points, 125)
  assert.deepEqual(prize.state.history, room.state.history)
  assert.equal(prize.state.coupons.filter(({ itemId }) => itemId === 'moon-card').length, 1)
  assert.equal((await action(second.session, draw, ids[index])).moonDays, prize.moonDays)
  assert.equal((await action(owner.session, { ...draw, allowPoints: true })).status, 409)
  assert.equal((await greenhouse(second.session)).bloomGift, 'used')
  await restart()
  assert.equal((await greenhouse(owner.session)).bloomGift, 'used')
  const weekly = await action(owner.session, { type: 'drawMoon', allowPoints: false })
  assert.equal(weekly.state.roomRewards.free, 1)
  assert.equal(weekly.state.points, 125)
})

test('both devices see one preset flower mark per role without changing care or journal', async (t) => {
  const { database, unlock, request, restart } = await start(t)
  const [owner, second, admin] = await Promise.all([unlock('owner'), unlock('owner'), unlock('admin')])
  const greenhouse = (session, body) => request('/greenhouse', { session, body })
  const mark = (session, value, role) => greenhouse(session, { type: 'markFlower', mark: value, role })
  assert.equal((await mark(undefined, 'star')).status, 401)
  assert.equal((await mark(owner.session, 'star')).status, 409)
  await (await database()).prepare("INSERT INTO greenhouse_plant VALUES(1,'hyacinth',?)").bind(Date.now()).run()
  assert.equal((await mark(admin.session, 'a message instead of a mark')).status, 400)
  const db = await database()
  const journal = () => db.prepare('SELECT revision,data FROM journal WHERE id=1').first()
  const before = await journal()
  await Promise.all([mark(owner.session, 'moon'), mark(admin.session, 'rain', 'owner')])
  assert.deepEqual((await greenhouse(second.session)).marks, { owner: 'moon', admin: 'rain' })
  assert.deepEqual((await mark(second.session, 'star')).marks, { owner: 'star', admin: 'rain' })
  assert.deepEqual((await mark(second.session, 'star')).marks, { owner: 'star', admin: 'rain' })
  assert.deepEqual((await greenhouse(admin.session)).care, [])
  assert.deepEqual(await journal(), before)
  await restart()
  assert.deepEqual((await greenhouse(admin.session)).marks, { owner: 'star', admin: 'rain' })
})

test('wind chime waits quietly for the owner and a stale listen cannot clear a newer ring', async (t) => {
  const { database, unlock, request } = await start(t)
  const [admin, owner, second] = await Promise.all([unlock('admin'), unlock('owner'), unlock('owner')])
  const greenhouse = (session, body) => request('/greenhouse', { session, body })
  const ring = { type: 'ringChime' }
  const hear = (id) => ({ type: 'hearChime', id })
  const db = await database()
  const journal = () => db.prepare('SELECT revision,data FROM journal WHERE id=1').first()
  const before = await journal()
  assert.equal((await greenhouse(undefined, ring)).status, 401)
  assert.equal((await greenhouse(owner.session, ring)).status, 403)
  assert.equal((await greenhouse(owner.session)).chime, null)

  assert.equal((await greenhouse(admin.session, ring)).status, 200)
  assert.equal((await greenhouse(admin.session, ring)).status, 409)
  assert.equal((await greenhouse(admin.session)).chime, null)
  const first = (await greenhouse(owner.session)).chime.id
  assert.equal((await greenhouse(second.session)).chime.id, first)
  assert.equal((await greenhouse(admin.session, hear(first))).status, 403)

  // Age the synthetic record without slowing the test.
  await db.prepare('UPDATE greenhouse_wind_chime SET rung_at=0').run()
  assert.equal((await greenhouse(admin.session, ring)).status, 200)
  const next = (await greenhouse(second.session)).chime.id
  assert.notEqual(first, next)
  assert.equal((await greenhouse(owner.session, hear(first))).chime.id, next)
  assert.equal((await greenhouse(owner.session, hear(next))).chime, null)
  assert.equal((await greenhouse(second.session)).chime, null)
  assert.deepEqual((await greenhouse(owner.session)).care, [])
  assert.deepEqual(await journal(), before)
})

test('admin freezes spending, not earning or using owned gifts; thaw keeps the exact balance', async (t) => {
  const { unlock, action, request, restart } = await start(t)
  const [admin, owner] = await Promise.all([unlock('admin'), unlock('owner')])
  const set = (session, frozen, key, note) => action(session, { type: 'setPointsFrozen', frozen, note }, key)
  const spend = (type, rest = {}) => action(owner.session, { type, ...rest })
  assert.equal(owner.state.pointsFrozen, false)
  assert.equal((await set(owner.session, true)).status, 403)
  assert.equal((await set(admin.session, 1)).status, 400)
  await action(admin.session, { type: 'adjustPoints', delta: 750, reason: '测试余额' })
  const key = randomUUID()
  const before = await request('/study', { session: owner.session })
  assert.equal((await set(admin.session, true, key, '先歇一下')).state.pointsFrozen, true)
  for (const [type, args] of [['draw'], ['drawStarlight'], ['redeem', { id: 'milk-tea' }], ['buyDecor', { id: 'ruby-rug' }]]) {
    assert.match((await spend(type, args)).error, /冻结/)
  }
  const frozen = await request('/study', { session: owner.session })
  const { pointsMail, ...frozenState } = frozen.state
  const { pointsMail: emptyInbox, ...beforeState } = before.state
  assert.deepEqual(emptyInbox, [])
  assert.deepEqual(frozenState, { ...beforeState, pointsFrozen: true, heldPoints: 750 })
  const [check] = pointsMail
  assert.equal(check.points, 750)
  assert.equal(check.note, '先歇一下')
  assert.equal(check.kind, 'freeze')
  assert.equal(check.read, false)
  assert.equal(await action(admin.session, { type: 'readPointsMail', id: check.id }).then(r => r.status), 403)
  await set(admin.session, true)
  assert.equal(await request('/study', { session: owner.session }).then(r => r.state.pointsMail.length), 1)
  const opened = await action(owner.session, { type: 'readPointsMail', id: check.id })
  assert.equal(opened.state.pointsMail[0].read, true)
  assert.equal(opened.state.points, 750)
  assert.equal((await spend('drawMoon', { allowPoints: true })).moonCost, 0)
  assert.match((await spend('drawMoon', { allowPoints: true })).error, /冻结/)
  assert.equal((await spend('useCoupon', { id: owner.state.coupons[0].uid })).coupon.used, true)
  assert.equal((await spend('equipDecor', { slot: 'desk', id: 'porcelain-vase' })).status, 200)
  const earned = await spend('checkIn')
  assert.ok(earned.state.points > before.state.points)
  await restart()
  assert.equal((await request('/study', { session: admin.session })).state.pointsFrozen, true)
  assert.equal(earned.state.heldPoints, 750)
  const thaw = await action(admin.session, {type: 'changeHeldPoints', delta: -750, note: '留这一刻'})
  assert.equal(thaw.state.points, earned.state.points)
  assert.equal(thaw.state.pointsFrozen, false)
  assert.equal((await set(admin.session, true, key, '先歇一下')).state.pointsFrozen, false)
  const inbox = (await request('/study', { session: owner.session })).state.pointsMail
  assert.deepEqual(inbox.map(({ kind, points, note, read }) => [kind, points, note, read]), [
    ['thaw', earned.state.points, '留这一刻', false], ['freeze', 750, '先歇一下', true],
  ])
  const bought = await spend('buyDecor', { id: 'ruby-rug' })
  assert.equal(bought.state.points, earned.state.points - 35)
})

test('only admin can send a goodnight letter; retry and opening never change the balance', async (t) => {
  const { unlock, action, request } = await start(t)
  const [admin, owner] = await Promise.all([unlock('admin'), unlock('owner')])
  const letter = { type: 'sendGoodnightMail', note: '  晚安，今天辛苦啦。  ' }
  const key = randomUUID()
  assert.equal((await action(owner.session, letter)).status, 403)
  assert.equal((await action(admin.session, { ...letter, note: '  ' })).status, 400)
  const sent = await action(admin.session, letter, key)
  assert.equal(sent.status, 200)
  assert.equal((await action(admin.session, letter, key)).mailId, sent.mailId)
  const snapshot = await request('/study', { session: owner.session })
  assert.equal(snapshot.state.pointsMail.length, 1)
  assert.deepEqual(snapshot.state.pointsMail[0], {
    id: sent.mailId, kind: 'goodnight', note: '晚安，今天辛苦啦。',
    sentAt: snapshot.state.pointsMail[0].sentAt, read: false,
  })
  assert.equal(snapshot.state.points, owner.state.points)
  assert.equal(snapshot.state.pointsFrozen, false)
  const opened = await action(owner.session, { type: 'readPointsMail', id: sent.mailId })
  assert.equal(opened.state.pointsMail[0].read, true)
  assert.equal(opened.state.points, owner.state.points)
})

test('partial frost reserves only the named points and a single owned voucher', async t => {
  const { unlock, action, request, database } = await start(t)
  const a = (await unlock('admin')).session, owner = await unlock('owner'), o = owner.session
  const hold = (delta, key) => action(a, { type: 'changeHeldPoints', delta }, key)
  const vhold = (id, frozen, key) => action(a, { type: 'setVoucherHold', id, frozen }, key)
  const first = owner.state.coupons[0]
  const welcome = await action(o, {type: 'enterRoom'})
  const another = welcome.state.coupons.find(c => c.itemId === first.itemId && c.uid !== first.uid)
  assert.ok(another)
  await action(a, {type: 'adjustPoints', delta: 240, reason: '隔离验证'})
  assert.equal((await action(o, {type:'changeHeldPoints', delta:60})).status,403)
  assert.equal((await action(o, {type:'setVoucherHold', id:first.uid, frozen:true})).status,403)
  for (const delta of [0, 1.5]) assert.equal((await hold(delta)).status,400)
  const key = randomUUID()
  assert.equal((await hold(60,key)).state.heldPoints,60)
  assert.equal((await hold(60,key)).state.heldPoints,60)
  assert.equal((await hold(181)).status,409)
  assert.equal((await hold(-61)).status,409)
  assert.equal((await action(a,{type:'adjustPoints',delta:-181,reason:'不可扣除封存'})).status,409)
  assert.equal((await action(o,{type:'redeem',id:'milk-tea'})).status,409)
  assert.equal((await action(o,{type:'drawMoon',allowPoints:true})).moonCost,0)
  const paid = await action(o,{type:'drawStarlight'})
  // Starlight can return a points rebate even when part of the balance is held.
  const balance = 240 - GACHA_COST + paid.bonusPoints
  assert.equal(paid.state.points,balance)
  assert.equal(paid.state.heldPoints,60)
  const spent = await action(o,{type:'buyDecor',id:'ruby-rug'})
  assert.equal(spent.state.points,balance - 35)
  const earned = await action(o,{type:'checkIn'})
  assert.ok(earned.state.points>spent.state.points)
  assert.equal(earned.state.heldPoints,60)
  assert.equal((await hold(-20)).state.heldPoints,40)
  const vkey=randomUUID()
  await vhold(first.uid,true,vkey)
  await vhold(first.uid,true,vkey)
  let view=await request('/study',{session:o})
  assert.equal(view.state.pointsMail.filter(x=>x.kind==='voucherFreeze').length,1)
  assert.equal(view.state.pointsMail.find(x=>x.kind==='freeze').available,180)
  assert.equal((await action(o,{type:'useCoupon',id:first.uid})).status,409)
  assert.equal((await action(o,{type:'useCoupon',id:another.uid})).status,200)
  assert.equal((await vhold(another.uid,true)).status,409)
  await vhold(first.uid,false)
  assert.equal((await action(o,{type:'useCoupon',id:first.uid})).status,200)
  await hold(-40)
  // Simulate a persisted pre-upgrade whole-wallet lock: first earning must NOT enlarge the held amount.
  const db = await database()
  const row = JSON.parse((await db.prepare('SELECT data FROM journal WHERE id=1').first()).data)
  const oldBalance = row.state.points
  row.state.pointsFrozen = true
  delete row.state.heldPoints
  await db.prepare('UPDATE journal SET data=?, revision=revision+1 WHERE id=1').bind(JSON.stringify(row)).run()
  const migrated=await action(a,{type:'adjustPoints',delta:9,reason:'新积分自由可用'})
  assert.equal(migrated.state.points,oldBalance+9)
  assert.equal(migrated.state.heldPoints,oldBalance)
})

test('admin voucher redemption uses the same rules and exactly one receipt with no points change', async t => {
  const { unlock, action, request, database } = await start(t)
  const a = (await unlock('admin')).session, owner = await unlock('owner'), o = owner.session
  const redeem = (session,id,game,key) => action(session,{type:'adminUseVoucher',id,...(game ? {game} : {})},key)
  const c=owner.state.coupons[0], b=owner.state.coupons[1]
  assert.equal((await redeem(o,c.uid)).status,403)
  await action(a,{type:'setVoucherHold',id:c.uid,frozen:true})
  assert.equal((await redeem(a,c.uid)).status,409)
  await action(a,{type:'setVoucherHold',id:c.uid,frozen:false})
  const key=randomUUID()
  const race=await Promise.all([redeem(a,c.uid,undefined,key),redeem(a,c.uid,undefined,key)])
  assert.deepEqual(race.map(x=>x.status),[200,200])
  assert.equal((await redeem(a,c.uid)).status,409)
  assert.equal((await action(o,{type:'useCoupon',id:c.uid})).status,409)
  const both=await Promise.all([redeem(a,b.uid),action(o,{type:'useCoupon',id:b.uid})])
  assert.deepEqual(both.map(x=>x.status).sort(),[200,409])
  const db=await database()
  const room=JSON.parse((await db.prepare('SELECT data FROM journal WHERE id=1').first()).data)
  const game={...c,uid:randomUUID(),itemId:'game-fund-6'}, collectible={...b,uid:randomUUID(),redeemable:false}
  room.state.coupons.push(game,collectible)
  await db.prepare('UPDATE journal SET data=?, revision=revision+1 WHERE id=1').bind(JSON.stringify(room)).run()
  assert.equal((await redeem(a,collectible.uid)).status,409)
  assert.equal((await redeem(a,game.uid)).status,409)
  assert.equal((await redeem(a,game.uid,'invalid')).status,409)
  assert.equal((await redeem(a,game.uid,'nishuihan')).status,200)
  const end=await request('/study',{session:o})
  assert.equal(end.state.points,owner.state.points)
  assert.equal(end.state.coupons.find(x=>x.uid===game.uid).game,'nishuihan')
  assert.equal(end.state.pointsMail.filter(x=>x.kind==='voucherUsed' && x.voucherSuffix===c.code.slice(-4) && !x.game).length,1)
})

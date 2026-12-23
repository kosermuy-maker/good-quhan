import assert from 'node:assert/strict'
import { test } from 'node:test'
import { DAILY_POINTS_TARGET, FOCUS_MODES, GACHA_COST } from '../src/data/presets.js'
import { applyJournalAction, canUseCoupon, createStarterJournal } from '../src/utils/journal.js'
import { getInitialState, getTodayStr } from '../src/utils/storage.js'

const morning = (day) => new Date(2026, 11, day, 9).getTime()

function completeFocus(state, modeId, now) {
  const started = applyJournalAction(state, { type: 'startFocus', modeId }, { now }).state
  return finishStartedFocus(started)
}

function completeLegacyFocus(state, modeId, now) {
  const mode = FOCUS_MODES.find(mode => mode.id === modeId)
  const focusSession = { id: `legacy-${modeId}`, modeId, reward: mode.reward, endsAt: now + mode.seconds * 1000 }
  return finishStartedFocus({ ...state, focusSession })
}

function finishStartedFocus(started) {
  const { id, endsAt } = started.focusSession
  assert.equal(applyJournalAction(started, { type: 'finishFocus', id }, { now: endsAt - 1 }), null)
  const finished = applyJournalAction(started, { type: 'finishFocus', id }, { now: endsAt + 1 })
  assert.equal(applyJournalAction(finished.state, { type: 'finishFocus', id }, { now: endsAt + 1 }), null)
  return finished
}

test('the 60-minute day earns 44 points and milk tea still costs 200', () => {
  assert.equal(DAILY_POINTS_TARGET, 44)
  let state = getInitialState()
  for (const day of [1, 2, 3, 4, 5]) {
    const now = morning(day)
    state = applyJournalAction(state, { type: 'checkIn' }, { now }).state
    assert.equal(applyJournalAction(state, { type: 'checkIn' }, { now }), null)
    for (const id of ['homework-early', 'sleep-early']) {
      const action = { type: 'setDailyTask', id, done: true }
      state = applyJournalAction(state, action, { now }).state
      assert.equal(applyJournalAction(state, action, { now }), null)
    }
    state = completeFocus(state, 'hour', now).state
    assert.equal(state.points, DAILY_POINTS_TARGET * day)
  }

  const redeem = { type: 'redeem', id: 'milk-tea' }
  const redeemed = applyJournalAction(state, redeem, { now: morning(5) })
  assert.equal(redeemed.state.points, 20)
  assert.equal(redeemed.state.coupons.length, 1)
  assert.equal(redeemed.state.history[0].delta, -200)
  assert.ok(applyJournalAction(redeemed.state, redeem).error)

  const use = { type: 'useCoupon', id: redeemed.coupon.uid }
  const used = applyJournalAction(redeemed.state, use, { now: morning(3) })
  assert.equal(used.coupon.used, true)
  assert.ok(applyJournalAction(used.state, use).error)
})

test('focus credits only the highest completed tier and the demo leaves activity totals unchanged', () => {
  const now = morning(3)
  const date = getTodayStr(new Date(now))
  const initial = getInitialState()
  const demo = completeFocus(initial, 'demo', now)
  assert.equal(demo.demo, true)
  assert.deepEqual(demo.state.focusStats, initial.focusStats)
  assert.equal(demo.state.points, 0)
  const day = ['quick', 'standard', 'deep', 'standard'].reduce((state, mode) => {
    return completeLegacyFocus(state, mode, now).state
  }, demo.state)
  assert.equal(day.points, 16)
  assert.equal(day.focusStats.todayMinutes, 110)
  assert.equal(day.focusStats.totalSessions, 4)
  assert.deepEqual(day.completedDailyTasks[date], ['focus-session'])
  assert.equal(applyJournalAction(day, { type: 'setDailyTask', id: 'focus-session', done: false }, { now }), null)
})

test('focus snapshots the offered tier, credits only the upgrade and ignores client reward fields', () => {
  const now = morning(3)
  const start = { type: 'startFocus', modeId: 'hour', reward: 999 }
  const opened = applyJournalAction(getInitialState(), start, { now }).state
  const { id, endsAt, reward } = opened.focusSession
  assert.equal(reward, 20)
  const first = applyJournalAction(opened, { type: 'finishFocus', id, reward: 10 }, { now: endsAt })
  assert.equal(first.delta, 20)
  const upgrade = completeFocus(first.state, 'extended', endsAt)
  assert.equal(upgrade.delta, 5)
  assert.equal(upgrade.state.points, 25)
  assert.equal(completeFocus(upgrade.state, 'hour', endsAt + 3_600_000).delta, 0)
})

test('every whole minute from 15 to 90 starts and settles, and 25 completes the daily task', () => {
  const now=morning(3)
  let last=0
  for(let minutes=15; minutes<=90; minutes++){
    const mode=FOCUS_MODES.find(m=>m.minutes===minutes)
    const start=applyJournalAction(getInitialState(),{type:'startFocus',modeId:mode.id,reward:999,seconds:1},{now}).state
    assert.equal(start.focusSession.endsAt,now+minutes*60000)
    const {state,delta}=finishStartedFocus(start)
    assert.ok(Number.isInteger(delta) && delta>=last && delta<=25)
    assert.equal(state.focusStats.totalMinutes,minutes)
    assert.equal(state.completedDailyTasks[getTodayStr(new Date(now))]?.includes('focus-session')??false,minutes>=25)
    last=delta
  }
  for(const modeId of ['minute-14','minute-91','minute-22.5','minute-015','fake']){
    assert.match(applyJournalAction(getInitialState(),{type:'startFocus',modeId}).error,/15 到 90/)
  }
})

test('the 60- and 90-minute tiers preserve full durations and cap same-day points at 25', () => {
  const now = morning(3)
  const date = getTodayStr(new Date(now))
  for (const [modeId, minutes, reward] of [['hour', 60, 20], ['extended', 90, 25]]) {
    const started = applyJournalAction(getInitialState(), { type: 'startFocus', modeId, reward: 999 }, { now }).state
    assert.equal(started.focusSession.endsAt, now + minutes * 60_000)
    assert.equal(started.focusSession.reward, reward)
    const result = completeFocus(getInitialState(), modeId, now)
    assert.equal(result.delta, reward)
    assert.equal(result.state.focusStats.todayMinutes, minutes)
  }

  const initial = getInitialState()
  const sixty = completeFocus(initial, 'hour', now)
  const ninety = completeFocus(sixty.state, 'extended', now + 60 * 60_000)
  assert.equal(ninety.delta, 5)
  assert.equal(ninety.state.points, 25)
  assert.equal(ninety.state.focusAwards[date], 25)
  assert.equal(completeFocus(ninety.state, 'hour', now + 150 * 60_000).delta, 0)
  assert.equal(completeFocus(ninety.state, 'hour', morning(4)).delta, 20)
})

test('pre-update timers keep their original awards and settled points are never clawed back', () => {
  const now = morning(3)
  const date = getTodayStr(new Date(now))
  for (const [modeId, tier] of [['standard', 10], ['deep', 14]]) {
    const pending = { ...getInitialState(), focusSession: { id: 'legacy', modeId, endsAt: now } }
    const old = applyJournalAction(pending, { type: 'finishFocus', id: 'legacy' }, { now })
    assert.equal(old.delta, tier)
    const next = completeLegacyFocus(old.state, 'standard', now)
    assert.equal(next.delta, 0)
    assert.equal(next.state.focusAwards[date], tier)
    assert.deepEqual(next.state.history, old.state.history)
    const upgrade = completeFocus(next.state, 'hour', now + 1_500_000)
    assert.equal(upgrade.delta, 20 - tier)
    assert.equal(upgrade.state.points, 20)
    assert.deepEqual(upgrade.state.history.slice(1), old.state.history)
  }
})

test('old daily task awards reverse at the historical rate', () => {
  const now = morning(2)
  const date = getTodayStr(new Date(now))
  const action = { type: 'setDailyTask', id: 'sleep-early', done: false }
  const legacy = {
    ...getInitialState(),
    points: 40,
    totalEarned: 40,
    completedDailyTasks: { [date]: ['sleep-early'] },
  }
  const reversed = applyJournalAction(legacy, action, { now })
  assert.equal(reversed.state.points, 10)
  assert.equal(reversed.state.totalEarned, 10)
  assert.equal(reversed.state.history[0].delta, -30)
  assert.ok(applyJournalAction({ ...legacy, points: 10 }, action, { now }).error)
  const redone = applyJournalAction(reversed.state, { ...action, done: true }, { now })
  assert.equal(redone.state.history[0].delta, 12)
})

test('a draw charges once, applies a rebate, and records its card as a collectible', () => {
  const initial = { ...getInitialState(), points: GACHA_COST, totalEarned: GACHA_COST }
  const draw = { type: 'drawStarlight' }
  const outcome = applyJournalAction(initial, draw, { random: () => 0.895 })
  assert.equal(outcome.state.points, 30)
  assert.equal(outcome.state.totalEarned, GACHA_COST)
  assert.deepEqual(outcome.state.history.map((entry) => entry.delta), [30, -GACHA_COST])
  assert.equal(canUseCoupon(outcome.coupon), false)
  assert.ok(applyJournalAction(outcome.state, draw).error)
  assert.ok(applyJournalAction(outcome.state, { type: 'useCoupon', id: outcome.coupon.uid }).error)
})

test('starter and welcome coupons are independent free vouchers across saved visits', () => {
  const starter = createStarterJournal()
  assert.deepEqual(starter.coupons.map(c => c.itemId), ['milk-tea', 'baji-card'])
  let state = applyJournalAction(starter, { type: 'enterRoom' }).state
  assert.deepEqual(state.coupons.map(c => c.itemId), ['milk-tea', 'milk-tea', 'baji-card'])
  assert.equal(new Set(state.coupons.map(c => c.code)).size, 3)
  for (const coupon of state.coupons) {
    assert.ok(canUseCoupon(coupon))
    state = applyJournalAction(state, { type: 'useCoupon', id: coupon.uid }).state
    assert.equal(applyJournalAction(JSON.parse(JSON.stringify(state)), { type: 'enterRoom' }), null)
  }
  assert.ok(state.coupons.every(c => c.used))
  assert.equal(state.points, 0)
  assert.equal(state.totalEarned, 0)
  assert.deepEqual(state.history, [])
})

test('entering with a legacy journal does not modify it', () => {
  const legacy = { ...getInitialState(), points: 87, coupons: [{ uid: 'existing' }] }
  assert.equal(applyJournalAction(legacy, { type: 'enterRoom' }), null)
})

test('shared check-ins use the configured calendar across the UTC date boundary', () => {
  const now = Date.parse('2026-12-03T17:00:00Z')
  const result = applyJournalAction(getInitialState(), { type: 'checkIn' }, { now, timeZone: 'Asia/Shanghai' })
  assert.deepEqual(result.state.checkins, ['2026-12-04'])
})

test('Beijing Monday resets both finds and the moon puzzle uses the exact prize thresholds', async () => {
  const { studyWeek } = await import('../src/utils/studyClock.js')
  const { moonPrize } = await import('../src/data/roomRewards.js')
  const { newRoomRewards, updateRoomRewards } = await import('../server/room-rewards.js')
  const sunday = Date.UTC(2026, 11, 6, 15, 59)
  const monday = Date.UTC(2026, 11, 6, 16)
  assert.equal(studyWeek(new Date(monday)), studyWeek(new Date(sunday)) + 1)
  const state = { ...getInitialState(), roomRewards: newRoomRewards() }
  const star = { type: 'findWeekly', finding: 'star' }
  const bookmark = { type: 'findWeekly', finding: 'bookmark' }
  const run = (state, action, now) => updateRoomRewards(state, action, { now, draw: () => 0, id: crypto.randomUUID(), timeZone: 'Asia/Shanghai' })
  assert.ok(run(state, star, Date.UTC(2026, 11, 6, 4)).error)
  const evening = run(state, star, sunday)
  assert.equal(evening.state.roomRewards.free, 1)
  assert.equal(evening.state.points, 3)
  assert.ok(run(evening.state, star, sunday).error)
  const together = run(evening.state, bookmark, sunday)
  assert.equal(together.state.points, 6)
  assert.ok(run(together.state, bookmark, sunday).error)
  const next = run(together.state, star, monday)
  assert.equal(next.state.points, 9)
  assert.equal(next.state.roomRewards.free, 2)
  assert.deepEqual([0, 49, 50, 84, 85, 99].map(moonPrize), [3, 3, 5, 5, 8, 8])
})

test('focus deadlines survive a reopen, and a saved pause stops time until resume', () => {
  const begin = Date.parse('2026-12-06T15:54:00Z')
  const options = { timeZone: 'Asia/Shanghai', id: 'one-timer' }
  const action = (state, type, now) => applyJournalAction(state, { type, id: 'one-timer', modeId: 'quick' }, { ...options, now })
  const original = { ...getInitialState(), points: 18, totalEarned: 18 }
  const running = { ...original, focusSession: { id: 'one-timer', modeId: 'quick', reward: 5, endsAt: begin + 15 * 60_000 } }
  const reopened = JSON.parse(JSON.stringify(running))
  assert.equal(reopened.focusSession.endsAt, begin + 15 * 60_000)
  assert.equal(action(reopened, 'finishFocus', begin + 2 * 60_000), null)

  const paused = action(reopened, 'pauseFocus', begin + 3 * 60_000).state
  const savedPause = JSON.parse(JSON.stringify(paused))
  assert.deepEqual(savedPause.focusSession, { id: 'one-timer', modeId: 'quick', reward: 5, endsAt: 8.64e15, remainingMs: 12 * 60_000 })
  assert.equal(action(savedPause, 'finishFocus', begin + 3_600_000), null)
  assert.equal(action(savedPause, 'pauseFocus', begin + 3_600_000), null)
  assert.equal(action(savedPause, 'cancelFocus', begin + 3_600_000).state.points, 18)

  const resumedAt = begin + 3_600_000
  const resumed = action(savedPause, 'resumeFocus', resumedAt).state
  const deadline = resumed.focusSession.endsAt
  assert.equal(deadline, resumedAt + 12 * 60_000)
  assert.equal(action(resumed, 'resumeFocus', resumedAt + 1_000), null)
  assert.equal(action(resumed, 'pauseFocus', deadline), null)
  const finished = action(resumed, 'finishFocus', deadline + 86_400_000)
  assert.equal(finished.delta, 5)
  assert.equal(finished.state.focusStats.totalSessions, 1)
  assert.equal(finished.state.focusStats.todayDate, '2026-12-07')
  assert.equal(finished.state.history.length, 1)
  assert.equal(action(finished.state, 'finishFocus', deadline + 86_400_000), null)
})

test('Starlight uses 70 points and distributes each of the 100 outcomes as approved', () => {
  const starter = { ...getInitialState(), points: 70 }
  const awards = {}
  let gameFund
  for (let ticket = 0; ticket < 100; ticket++) {
    const result = applyJournalAction(starter, { type: 'drawStarlight' }, { random: () => (ticket + .5) / 100 })
    const key = `${result.rarity}:${result.coupon.itemId}`
    awards[key] = (awards[key] ?? 0) + 1
    assert.equal(result.state.history.find(({ delta }) => delta < 0).delta, -70)
    if (result.coupon.itemId === 'game-fund-6') gameFund = result
  }
  assert.deepEqual(awards, {
    'SSR:big-meal': 3, 'SSR:milk-tea': 3, 'SSR:mystery-box': 3,
    'SR:milk-tea': 12, 'SR:little-cake': 12, 'SR:baji-card': 11,
    'R:hug-massage': 18, 'R:snack-pack': 17, 'R:lucky-pts': 15, 'R:game-fund-6': 6,
  })
  assert.ok(applyJournalAction({ ...starter, points: 69 }, { type: 'drawStarlight' }).error)
  assert.equal(canUseCoupon(gameFund.coupon), true)
  const redeem = { type: 'useGameFund', id: gameFund.coupon.uid }
  assert.ok(applyJournalAction(gameFund.state, { type: 'useCoupon', id: gameFund.coupon.uid, game: 'swords' }).error)
  assert.ok(applyJournalAction(starter, { type: 'draw' }).error)
  const legacy = applyJournalAction({ ...starter, points: 90 }, { type: 'draw' }, { random: () => .99 })
  assert.equal(legacy.coupon.itemId, 'lucky-pts')
  assert.equal(legacy.state.history[1].delta, -90)
  assert.ok(applyJournalAction(gameFund.state, redeem).error)
  assert.ok(applyJournalAction(gameFund.state, { ...redeem, game: ['swords'] }).error)
  const used = applyJournalAction(gameFund.state, { ...redeem, game: 'swords' })
  assert.equal(used.coupon.game, 'swords')
  assert.equal(used.coupon.used, true)
  assert.equal(used.state.points, gameFund.state.points)
  assert.ok(applyJournalAction(used.state, { ...redeem, game: 'nishuihan' }).error)
})

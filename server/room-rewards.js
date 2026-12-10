import { spendError } from '../src/utils/frost.js'
import { DECOR_ITEMS, ownsDecor } from '../src/data/decor.js'
import { MOON_CARD_DAYS, MOON_DRAW_COST, WEEKLY_FINDINGS, moonPrize } from '../src/data/roomRewards.js'
import { changePoints, formatJournalTime, makeCoupon } from '../src/utils/journal.js'
import { studyPhase, studyWeek } from '../src/utils/studyClock.js'

export function newRoomRewards() {
  return { compensation: null, free: 0, days: 0, freeWeek: null, claimed: {} }
}

function weeklyAllowance(rewards, week) {
  if (rewards.freeWeek !== null && rewards.freeWeek >= week) return rewards
  return { ...rewards, freeWeek: week, free: Math.min(2, rewards.free + (rewards.freeWeek === null ? 1 : week - rewards.freeWeek)) }
}

export function roomRewardsView(state, now = Date.now()) {
  return weeklyAllowance(state.roomRewards ?? newRoomRewards(), studyWeek(new Date(now)))
}

export function updateRoomRewards(state, action, { now, id, draw, timeZone }) {
  const stamp = new Date(now)
  const week = studyWeek(stamp)
  const entry = { id, time: formatJournalTime(now, timeZone), timestamp: now }
  let rewards = roomRewardsView(state, now)
  let next = state
  let details = {}
  if (!state.roomRewards) {
    const missing = DECOR_ITEMS.filter((item) => item.cost > 0 && !ownsDecor(state.decor, item))
    const item = missing.length ? missing[draw(0, missing.length - 1)] : DECOR_ITEMS.find((item) => item.limited)
    rewards = { ...rewards, compensation: item.id }
    next = { ...next, decor: { ...state.decor, owned: [...(state.decor?.owned ?? []), item.id] } }
  }

  if (action.type === 'findWeekly') {
    const { finding } = action
    if (rewards.claimed[finding] >= week) return { error: '这个彩蛋本周已收下。' }
    if (finding === 'star' && studyPhase(stamp) !== 'night') return { error: '夜色落下后，星星才会出现。' }
    next = changePoints(next, 3, `书房彩蛋 · ${WEEKLY_FINDINGS[finding]}`, entry, 3, false)
    rewards = { ...rewards, claimed: { ...rewards.claimed, [finding]: week } }
    details = { delta: 3 }
  }

  const bloomDraw = action.type === 'drawBloomMoon'
  if (bloomDraw || action.type === 'drawMoon') {
    if (bloomDraw && rewards.bloomGiftUsed) return { error: '花开礼物已经用过了。' }
    if (!bloomDraw && !rewards.free && !action.allowPoints) return { error: '免费券已用完。本次未扣积分。' }
    const cost = bloomDraw || rewards.free ? 0 : MOON_DRAW_COST
    if (spendError(next, cost)) return { error: spendError(next, cost) }
    if (next.points < cost) return { error: '当前积分不足。' }
    const days = moonPrize(draw(0, 99))
    const total = rewards.days + days
    next = changePoints(next, -cost, '刀剑乱舞 · 月卡拼图', entry, 0, false)
    if (total >= MOON_CARD_DAYS) {
      const coupon = makeCoupon(next, {
        id: 'moon-card', name: '刀剑乱舞 · 完整月卡兑换券', enName: 'MONTH PASS',
        subtitle: '凭券联系对方安排兑换。', icon: 'gift', tone: 'gold',
      }, entry, 'moon-puzzle')
      next = { ...next, coupons: [coupon, ...next.coupons] }
      details.moonCouponIssued = true
    }
    rewards = { ...rewards, days: total % MOON_CARD_DAYS,
      ...(bloomDraw ? { bloomGiftUsed: true } : { free: rewards.free - Number(!cost) }) }
    details = { ...details, moonDays: days, moonCost: cost }
  }

  if (next === state && rewards === state.roomRewards) return null
  return { state: { ...next, roomRewards: rewards }, ...details }
}

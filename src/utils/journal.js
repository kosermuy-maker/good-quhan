import { availablePoints, ownVoucher, spendError } from './frost.js'
import { CHECK_IN_POINTS, currentShopPrices, DAILY_FORTUNES, DEFAULT_DAILY_TASKS, FOCUS_MODES, FOCUS_TASK_MINUTES, GACHA_COST, GAME_FUND_GAMES, GAME_FUND_ITEM_ID, MYSTERY_REWARDS } from '../data/presets.js'
import { generateCouponCode, getInitialState, getTodayStr } from './storage.js'
import { focusDeadline, focusReward, isFocusPaused } from './focusTimer.js'
import { DECOR_ITEMS, DECOR_SLOTS, ownsDecor } from '../data/decor.js'
import { achievementBook } from '../game/milestones.js'
import { DEFAULT_SHOP_ITEMS } from '../data/presets.js'

const LEGACY_TASK_AWARDS = { 'homework-early': 25, 'sleep-early': 30, 'eat-well': 10, 'be-sweet': 10 }
const FOCUS_TASK_ID = 'focus-session'
// Older Workers compare the stored deadline directly. During a rollback a saved
// pause must remain ineligible for settlement, including the ten-second demo.
const PAUSED_FOCUS_DEADLINE = 8.64e15
const LEGACY_STARLIGHT_COST = 90

export function formatJournalTime(timestamp, timeZone) {
  return new Date(timestamp).toLocaleString('zh-CN', {
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    timeZone,
  })
}

const GACHA_POOL = [
  // SSR 9%
  { rarity: 'SSR', weight: 3, rarityLabel: 'LEGENDARY', itemId: 'big-meal', name: '心动大餐指定权', enName: 'SSR · CHEF INVITE', subtitle: '日料、火锅、烤肉或西餐，今晚的菜单全听你的', icon: 'utensils', tone: 'gold' },
  { rarity: 'SSR', weight: 3, rarityLabel: 'LEGENDARY', itemId: 'milk-tea', name: '双倍奶茶暴击卡', enName: 'SSR · DOUBLE TEA', subtitle: '任意手摇奶茶两杯！今天一杯，明天再来一杯', icon: 'cup', tone: 'gold' },
  { rarity: 'SSR', weight: 3, rarityLabel: 'LEGENDARY', itemId: 'mystery-box', name: '全日绝对听话特权卡', enName: 'SSR · ROYAL PASS', subtitle: '今日所有决定权归驱寒所有，男朋友无条件执行', icon: 'gift', tone: 'obsidian' },
  // SR 35%
  { rarity: 'SR', weight: 12, rarityLabel: 'SUPER RARE', itemId: 'milk-tea', name: '任意手摇奶茶礼券', enName: 'SR · MILK TEA', subtitle: '品牌、甜度、加料全由你指定，凭券即刻安排', icon: 'cup', tone: 'cream' },
  { rarity: 'SR', weight: 12, rarityLabel: 'SUPER RARE', itemId: 'little-cake', name: '法式切片小蛋糕券', enName: 'SR · PATISSERIE', subtitle: '草莓奶油、提拉米苏或巴斯克，甜品续命必备', icon: 'cake', tone: 'rose' },
  { rarity: 'SR', weight: 11, rarityLabel: 'SUPER RARE', itemId: 'baji-card', name: '心愿吧唧 / 谷子券', enName: 'SR · BADGE PASS', subtitle: '自选一枚心仪吧唧或周边谷子，凭券即刻安排入手', icon: 'badge', tone: 'rose' },
  // R 56%
  { rarity: 'R', weight: 18, rarityLabel: 'COLLECTIBLE', itemId: 'hug-massage', name: '肩颈舒缓与专属顺毛券', enName: 'R · RELAXATION', subtitle: '15 分钟专属肩颈按摩，附赠全程温柔夸夸', icon: 'feather', tone: 'stone' },
  { rarity: 'R', weight: 17, rarityLabel: 'COLLECTIBLE', itemId: 'snack-pack', name: '小零食即时投喂券', enName: 'R · SNACK TREAT', subtitle: '任选一款心仪小零食，写作业时专属补给', icon: 'package', tone: 'amber' },
  { rarity: 'R', weight: 15, rarityLabel: 'LUCKY BONUS', itemId: 'lucky-pts', name: '星芒幸运返利卡', enName: 'R · LUCKY REBATE', subtitle: '欧气爆发！凭此纪念卡额外返还 +30 乖巧积分', icon: 'badge', tone: 'amber', bonusPoints: 30 },
  { rarity: 'R', weight: 6, rarityLabel: 'COLLECTIBLE', itemId: GAME_FUND_ITEM_ID, name: '6 元游戏基金', enName: 'R · GAME FUND', subtitle: '刀刀或逆水寒二选一，核销后凭券联系对方兑现。', icon: 'gift', tone: 'amber' },
]

const gachaWeight = GACHA_POOL.reduce((sum, card) => sum + card.weight, 0)

const legacyGachaPool = GACHA_POOL.filter((card) => card.itemId !== GAME_FUND_ITEM_ID)
  .map((card) => card.rarity === 'SSR' ? { ...card, weight: 5 } : card)

function pickGachaCard(random, pool) {
  let r = random() * gachaWeight
  for (const card of pool) {
    r -= card.weight
    if (r < 0) return card
  }
  return pool[0]
}

function gachaPercent(match) {
  const weight = GACHA_POOL.filter(match).reduce((sum, card) => sum + card.weight, 0)
  return Math.round(100 * weight / gachaWeight)
}

export const GACHA_MILK_TEA_PERCENT = gachaPercent((card) => card.itemId === 'milk-tea')
export const GACHA_GAME_FUND_PERCENT = gachaPercent((card) => card.itemId === GAME_FUND_ITEM_ID)
export const GACHA_RARITY_PERCENT = Object.fromEntries(['SSR', 'SR', 'R'].map((rarity) =>
  [rarity, gachaPercent((card) => card.rarity === rarity)],
))

export function canUseCoupon(coupon) {
  return ownVoucher(coupon) && coupon.frozen !== true
}

export function getRewardProgress(points, item) {
  if (!item) return null
  return {
    missing: Math.max(0, item.cost - points),
    percent: Math.min(100, Math.max(0, (points / item.cost) * 100)),
  }
}

export function changePoints(state, delta, reason, entry, earnedDelta = Math.max(0, delta), limitHistory = true) {
  if (!delta) return state
  const history = [{ ...entry, delta, reason }, ...state.history]
  return {
    ...state,
    points: state.points + delta,
    totalEarned: Math.max(0, state.totalEarned + earnedDelta),
    history: limitHistory ? history.slice(0, Math.max(50, state.history.length)) : history,
  }
}

export function makeCoupon(state, item, entry, source) {
  let code = generateCouponCode()
  while (state.coupons.some((coupon) => coupon.code === code)) code = generateCouponCode()
  return {
    uid: entry.id,
    itemId: item.itemId ?? item.id,
    name: item.name,
    enName: item.enName || 'EXCLUSIVE CARD',
    subtitle: item.subtitle,
    icon: item.icon || 'gift',
    tone: item.tone || 'cream',
    source,
    redeemable: item.redeemable !== false,
    code,
    obtainedAt: entry.time,
    used: false,
    usedAt: null,
  }
}

function giftCoupon(state, itemId, entry, source) {
  const item = state.shopItems.find((product) => product.id === itemId)
  return makeCoupon(state, item, entry, source)
}

export function createStarterJournal({ timeZone } = {}) {
  const state = getInitialState()
  state.welcomeCouponStatus = 'pending'
  const time = formatJournalTime(Date.now(), timeZone)
  for (const itemId of ['milk-tea', 'baji-card']) {
    state.coupons.push(giftCoupon(state, itemId, { id: crypto.randomUUID(), time }, 'starter'))
  }
  return state
}

export function applyJournalAction(state, action, {
  now = Date.now(),
  id = crypto.randomUUID(),
  random = Math.random,
  timeZone,
} = {}) {
  const today = getTodayStr(new Date(now), timeZone)
  const entry = { id, time: formatJournalTime(now, timeZone), timestamp: now }
  const result = (next, details) => ({ state: next, ...details })

  switch (action.type) {
    case 'enterRoom': {
      // Older versions only recorded the entrance in sessionStorage until the first journal action.
      if (state.welcomeCouponStatus === 'previous-visit') {
        return result({ ...state, welcomeCouponStatus: 'ineligible' })
      }
      if (state.welcomeCouponStatus !== 'pending') return null
      const coupon = giftCoupon(state, 'milk-tea', entry, 'welcome')
      return result({ ...state, welcomeCouponStatus: 'issued', coupons: [coupon, ...state.coupons] }, { coupon })
    }
    case 'claimAchievements': {
      const book=achievementBook(state)
      if (!book.pending) return result(state, {achievementAward:{points:0,tea:false}})
      const claims=Object.fromEntries(book.tracks.map(track=>[track.id,track.lit]))
      claims.tea=book.teaReady || book.teaClaimed
      const reason='月光成就册 · '+book.stars+' 星'+(book.teaReady?' · 奶茶券 1 张':'')
      const next={...changePoints(state,book.points,reason,entry),achievementClaims:claims}
      if (book.teaReady) {
        const milkTea=DEFAULT_SHOP_ITEMS.find(item=>item.id==='milk-tea')
        const coupon=makeCoupon(state,milkTea,{...entry,id:id+'-tea'},'achievement')
        next.coupons=[coupon,...state.coupons]
      }
      return result(next,{achievementAward:{points:book.points,tea:book.teaReady}})
    }
    case 'checkIn': {
      if (state.checkins.includes(today)) return null
      const fortune = DAILY_FORTUNES[Math.floor(random() * DAILY_FORTUNES.length)]
      return result({
        ...changePoints(state, CHECK_IN_POINTS, '每日乖巧签到', entry),
        checkins: [...state.checkins, today],
        todayFortune: { ...state.todayFortune, [today]: fortune },
      }, { delta: CHECK_IN_POINTS })
    }
    case 'setDailyTask': {
      const task = DEFAULT_DAILY_TASKS.find((item) => item.id === action.id)
      if (!task || task.automatic) return null
      const completed = state.completedDailyTasks[today] ?? []
      if (completed.includes(task.id) === action.done) return null
      const awards = state.dailyTaskAwards[today] ?? {}
      const delta = action.done ? task.points : -(awards[task.id] ?? LEGACY_TASK_AWARDS[task.id])
      if (delta < 0 && availablePoints(state) + delta < 0) return { error: '余额不足，暂时无法撤回这条已入账的契约。' }
      return result({
        ...changePoints(state, delta, `${action.done ? '完成契约' : '撤回契约'}：${task.title}`, entry, delta),
        completedDailyTasks: {
          ...state.completedDailyTasks,
          [today]: action.done ? [...completed, task.id] : completed.filter((taskId) => taskId !== task.id),
        },
        dailyTaskAwards: { ...state.dailyTaskAwards, [today]: { ...awards, [task.id]: action.done ? delta : 0 } },
      }, { delta })
    }
    case 'addHomework':
      return result({
        ...state,
        homeworkList: [{ id, text: action.text, done: false, createdAt: today }, ...state.homeworkList],
      })
    case 'setHomework': {
      const task = state.homeworkList.find((item) => item.id === action.id)
      if (!task || task.done === action.done) return null
      return result({
        ...state,
        homeworkList: state.homeworkList.map((item) => item.id === task.id
          ? { ...item, done: action.done, completedAt: action.done ? today : null }
          : item),
      })
    }
    case 'deleteHomework':
      return result({ ...state, homeworkList: state.homeworkList.filter((item) => item.id !== action.id) })
    case 'startFocus': {
      const mode = FOCUS_MODES.find(item => item.id === action.modeId)
      if (state.focusSession) return null
      if (!mode) return { error: '请选择 15 到 90 分钟之间的整数时长。' }
      return result({ ...state, focusSession: { id, modeId: mode.id, reward: mode.reward, endsAt: now + mode.seconds * 1000 } })
    }
    case 'pauseFocus': {
      const session = state.focusSession
      const deadline = focusDeadline(session)
      if (!session || session.id !== action.id || deadline === null || deadline <= now) return null
      return result({
        ...state, focusSession: { ...session, endsAt: PAUSED_FOCUS_DEADLINE, remainingMs: deadline - now },
      })
    }
    case 'resumeFocus': {
      const session = state.focusSession
      if (!session || session.id !== action.id || !isFocusPaused(session)) return null
      const { remainingMs, ...running } = session
      return result({ ...state, focusSession: { ...running, endsAt: now + remainingMs } })
    }
    case 'cancelFocus': {
      const session = state.focusSession
      if (!session || session.id !== action.id) return null
      if (!isFocusPaused(session) && (focusDeadline(session) ?? 0) <= now) return null
      return result({ ...state, focusSession: null })
    }
    case 'finishFocus': {
      const session = state.focusSession
      const deadline = focusDeadline(session)
      if (!session || session.id !== action.id || deadline === null || deadline > now) return null
      const mode = FOCUS_MODES.find((item) => item.id === session.modeId)
      const cleared = { ...state, focusSession: null }
      if (!mode?.minutes) return result(cleared, { demo: true })

      const date = getTodayStr(new Date(deadline), timeZone)
      const previousAward = state.focusAwards[date] ?? 0
      const tier = focusReward(mode, session)
      const reward = Math.max(0, tier - previousAward)
      const completed = state.completedDailyTasks[date] ?? []
      const earnsTask = mode.minutes >= FOCUS_TASK_MINUTES && !completed.includes(FOCUS_TASK_ID)
      const stats = state.focusStats
      const updateToday = date >= stats.todayDate
      return result({
        ...changePoints(cleared, reward, `静心专注（${mode.title}）`, entry),
        focusAwards: { ...state.focusAwards, [date]: Math.max(previousAward, tier) },
        focusStats: {
          totalMinutes: stats.totalMinutes + mode.minutes,
          totalSessions: stats.totalSessions + 1,
          todayDate: updateToday ? date : stats.todayDate,
          todayMinutes: updateToday
            ? (stats.todayDate === date ? stats.todayMinutes : 0) + mode.minutes
            : stats.todayMinutes,
        },
        completedDailyTasks: earnsTask
          ? { ...state.completedDailyTasks, [date]: [...completed, FOCUS_TASK_ID] }
          : state.completedDailyTasks,
      }, { delta: reward })
    }
    case 'buyDecor': {
      const item = DECOR_ITEMS.find(({ id }) => id === action.id)
      if (!item || item.limited) return { error: '没有找到这件装扮。' }
      if (ownsDecor(state.decor, item)) return { error: '这件装扮已经拥有了。' }
      if (spendError(state, item.cost)) return { error: spendError(state, item.cost) }
      if (state.points < item.cost) return { error: '当前积分不足。' }
      return result({
        ...changePoints(state, -item.cost, `购买装扮：${item.name}`, entry),
        decor: { equipped: state.decor?.equipped ?? {}, owned: [...(state.decor?.owned ?? []), item.id] },
      }, { decorId: item.id, delta: -item.cost })
    }
    case 'equipDecor': {
      if (!Object.hasOwn(DECOR_SLOTS, action.slot)) return { error: '没有找到这个摆放位置。' }
      const item = DECOR_ITEMS.find(({ id }) => id === action.id)
      if (action.id !== null && (!item || item.slot !== action.slot || !ownsDecor(state.decor, item))) {
        return { error: '需要先拥有适合这个位置的装扮。' }
      }
      const equipped = { ...state.decor?.equipped }
      if (action.id === null) delete equipped[action.slot]
      else equipped[action.slot] = item.id
      return result({ ...state, decor: { owned: state.decor?.owned ?? [], equipped } })
    }
    case 'redeem': {
      const item = currentShopPrices(state.shopItems).find((product) => product.id === action.id)
      if (item && spendError(state, item.cost)) return { error: spendError(state, item.cost) }
      if (!item || state.points < item.cost) return { error: '当前积分不足，或这张礼券已下架。' }
      const reward = item.isMystery
        ? { ...item, name: '神秘盲盒 · 已揭晓', subtitle: MYSTERY_REWARDS[Math.floor(random() * MYSTERY_REWARDS.length)] }
        : item
      const coupon = makeCoupon(state, reward, entry, 'shop')
      return result({
        ...changePoints(state, -item.cost, `兑换礼券：${item.name}`, entry),
        coupons: [coupon, ...state.coupons],
      }, { coupon })
    }
    case 'draw':
    case 'drawStarlight': {
      const legacy = action.type === 'draw'
      const cost = legacy ? LEGACY_STARLIGHT_COST : GACHA_COST
      if (spendError(state, cost)) return { error: spendError(state, cost) }
      if (state.points < cost) return { error: `当前积分不足，攒够 ${cost} 分就能抽卡。` }
      const picked = pickGachaCard(random, legacy ? legacyGachaPool : GACHA_POOL)
      const rebate = picked.bonusPoints ?? 0
      const reward = { ...picked, redeemable: !rebate }
      const coupon = makeCoupon(state, reward, entry, 'draw')
      const afterCost = changePoints(state, -cost, '星芒闪卡祈愿抽卡', entry)
      const afterRebate = changePoints(afterCost, rebate, '抽卡彩蛋返利', { ...entry, id: `${id}-rebate` }, 0)
      return result({
        ...afterRebate,
        coupons: [coupon, ...state.coupons],
      }, { coupon, bonusPoints: rebate, rarity: picked.rarity, rarityLabel: picked.rarityLabel })
    }
    case 'useCoupon':
    case 'useGameFund': {
      const owned = state.coupons.find((coupon) => coupon.uid === action.id)
      if (owned?.frozen) return { error: '这张礼券暂时封存，解冻后可使用。' }
      if (!owned || !canUseCoupon(owned)) return { error: '这张礼券当前无法核销。' }
      const gameFund = owned.itemId === GAME_FUND_ITEM_ID
      if (gameFund && (action.type !== 'useGameFund' || typeof action.game !== 'string' || !Object.hasOwn(GAME_FUND_GAMES, action.game))) {
        return { error: '请先选择刀刀或逆水寒。' }
      }
      if (!gameFund && action.type === 'useGameFund') return { error: '这张礼券不适用游戏基金。' }
      const coupon = { ...owned, used: true, usedAt: entry.time, ...(gameFund ? { game: action.game } : {}) }
      return result({
        ...state,
        coupons: state.coupons.map((item) => item.uid === owned.uid ? coupon : item),
      }, { coupon })
    }
    case 'claimGiftPoints':
      if (!Number.isSafeInteger(state.points + action.amount)) return null
      return result(changePoints(state, action.amount, `积分红包 · ${action.message}`, entry), { delta: action.amount })
    case 'adjustPoints': {
      if (!Number.isSafeInteger(action.delta) || !action.delta || !Number.isSafeInteger(state.points + action.delta)) {
        return { error: '请输入有效的整数积分。' }
      }
      if (action.delta < 0 && availablePoints(state) + action.delta < 0) return { error: '当前可用余额不足以扣除这笔积分。' }
      return result(changePoints(state, action.delta, `特批记录 · ${action.reason}`, entry), { delta: action.delta })
    }
    case 'addShopItem':
      if (!Number.isSafeInteger(action.item.cost) || action.item.cost <= 0) {
        return { error: '礼券价格需为正整数。' }
      }
      return result({ ...state, shopItems: [{ ...action.item, id }, ...state.shopItems] })
    case 'toggleSound':
      return result({ ...state, soundEnabled: !state.soundEnabled })
    default:
      return null
  }
}

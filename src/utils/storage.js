import { DEFAULT_SHOP_ITEMS } from '../data/presets'

const STORAGE_KEY = 'quhan_good_girl_plan_v3'

export function getTodayStr(date = new Date()) {
  const y = date.getFullYear()
  const m = String(date.getMonth() + 1).padStart(2, '0')
  const d = String(date.getDate()).padStart(2, '0')
  return `${y}-${m}-${d}`
}

export function getStreakCount(checkins = []) {
  if (!checkins.length) return 0
  const set = new Set(checkins)
  let streak = 0
  const cursor = new Date()
  // 如果今天还没签，从昨天开始算连续签到
  if (!set.has(getTodayStr(cursor))) {
    cursor.setDate(cursor.getDate() - 1)
  }
  while (set.has(getTodayStr(cursor))) {
    streak++
    cursor.setDate(cursor.getDate() - 1)
  }
  return streak
}

export function generateCouponCode() {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'
  let code = 'QH-'
  for (let i = 0; i < 6; i++) {
    code += chars[Math.floor(Math.random() * chars.length)]
  }
  return code
}

export function getInitialState() {
  return {
    points: 30, // 新手见面礼，更有动力攒到第一杯奶茶
    totalEarned: 30,
    checkins: [], // ['2026-11-30', ...]
    todayFortune: {}, // { '2026-11-30': '签文...' }
    completedDailyTasks: {}, // { '2026-11-30': ['homework-early', ...] }
    homeworkList: [
      { id: 'hw-1', text: '把今天最烦的那份作业先开个头', done: false, createdAt: getTodayStr() },
    ],
    focusStats: {
      totalMinutes: 0,
      totalSessions: 0,
      todayMinutes: 0,
      todayDate: getTodayStr(),
    },
    shopItems: DEFAULT_SHOP_ITEMS,
    coupons: [
      {
        uid: 'owned-milk-tea-01',
        itemId: 'milk-tea',
        name: '任意手摇奶茶卡',
        enName: 'SIGNATURE MILK TEA',
        subtitle: '品牌、甜度、加料全由你指定，凭此立体闪卡即刻安排',
        icon: 'cup',
        tone: 'cream',
        code: 'QH-TEA001',
        obtainedAt: '初始已珍藏',
        used: false,
        usedAt: null,
      },
      {
        uid: 'owned-baji-01',
        itemId: 'baji-card',
        name: '专属吧唧兑换券',
        enName: 'COLLECTIBLE BADGE',
        subtitle: '心仪吧唧随心挑选，凭此玫瑰金闪卡召唤男朋友安排',
        icon: 'badge',
        tone: 'rose',
        code: 'QH-BAJI01',
        obtainedAt: '初始已珍藏',
        used: false,
        usedAt: null,
      },
    ],
    history: [
      {
        id: 'init-gift',
        delta: 30,
        reason: '邪恶驱寒净化手账 · 初始见面礼',
        time: new Date().toLocaleString('zh-CN', { month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit' }),
      },
    ],
    pokeBonusDate: '',
    pokeBonusCount: 0,
    soundEnabled: true,
    adminPin: '520',
  }
}

export function loadState() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    if (!raw) return getInitialState()
    const parsed = JSON.parse(raw)
    const base = getInitialState()
    return {
      ...base,
      ...parsed,
      shopItems: parsed.shopItems?.length ? parsed.shopItems : base.shopItems,
      focusStats: {
        ...base.focusStats,
        ...(parsed.focusStats || {}),
      },
    }
  } catch {
    return getInitialState()
  }
}

export function saveState(state) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state))
  } catch {
    // ignore quota errors
  }
}

// 轻量 Web Audio 萌系音效（无需外部音频文件）
let audioCtx = null
function getAudioCtx() {
  if (typeof window === 'undefined') return null
  if (!audioCtx) {
    const Ctx = window.AudioContext || window.webkitAudioContext
    if (Ctx) audioCtx = new Ctx()
  }
  if (audioCtx && audioCtx.state === 'suspended') {
    audioCtx.resume().catch(() => {})
  }
  return audioCtx
}

export function playCuteSound(type = 'pop', enabled = true) {
  if (!enabled) return
  const ctx = getAudioCtx()
  if (!ctx) return
  const now = ctx.currentTime

  const playTone = (freq, start, duration, gainVal = 0.12, wave = 'sine') => {
    const osc = ctx.createOscillator()
    const gain = ctx.createGain()
    osc.type = wave
    osc.frequency.setValueAtTime(freq, start)
    gain.gain.setValueAtTime(0.001, start)
    gain.gain.exponentialRampToValueAtTime(gainVal, start + 0.02)
    gain.gain.exponentialRampToValueAtTime(0.001, start + duration)
    osc.connect(gain)
    gain.connect(ctx.destination)
    osc.start(start)
    osc.stop(start + duration)
  }

  if (type === 'pop') {
    playTone(520, now, 0.09, 0.1, 'sine')
    playTone(760, now + 0.04, 0.1, 0.08, 'triangle')
  } else if (type === 'coin') {
    playTone(784, now, 0.12, 0.11, 'triangle')
    playTone(1046.5, now + 0.08, 0.22, 0.12, 'sine')
  } else if (type === 'celebrate') {
    playTone(523.25, now, 0.12, 0.1, 'triangle')
    playTone(659.25, now + 0.09, 0.12, 0.1, 'triangle')
    playTone(783.99, now + 0.18, 0.14, 0.11, 'triangle')
    playTone(1046.5, now + 0.27, 0.35, 0.13, 'sine')
  }
}

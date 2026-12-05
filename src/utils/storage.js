import { currentShopPrices, DEFAULT_SHOP_ITEMS } from '../data/presets.js'

export const STORAGE_KEY = 'quhan_good_girl_plan_v3'

export function getTodayStr(date = new Date(), timeZone) {
  if (timeZone) {
    const parts = new Intl.DateTimeFormat('en', {
      timeZone, year: 'numeric', month: '2-digit', day: '2-digit',
    }).formatToParts(date)
    const value = (type) => parts.find((part) => part.type === type).value
    return `${value('year')}-${value('month')}-${value('day')}`
  }
  const y = date.getFullYear()
  const m = String(date.getMonth() + 1).padStart(2, '0')
  const d = String(date.getDate()).padStart(2, '0')
  return `${y}-${m}-${d}`
}

export function getStreakCount(checkins = [], today = getTodayStr()) {
  if (!checkins.length) return 0
  const set = new Set(checkins)
  const cursor = new Date(today + 'T00:00:00Z')
  const day = () => cursor.toISOString().slice(0, 10)
  if (!set.has(today)) cursor.setUTCDate(cursor.getUTCDate() - 1)
  let streak = 0
  while (set.has(day())) {
    streak++
    cursor.setUTCDate(cursor.getUTCDate() - 1)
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
    points: 0,
    totalEarned: 0,
    checkins: [],
    todayFortune: {},
    completedDailyTasks: {},
    dailyTaskAwards: {},
    homeworkList: [],
    focusSession: null,
    focusAwards: {},
    focusStats: {
      totalMinutes: 0,
      totalSessions: 0,
      todayMinutes: 0,
      todayDate: '',
    },
    shopItems: DEFAULT_SHOP_ITEMS,
    coupons: [],
    history: [],
    soundEnabled: true,
  }
}

export function loadState(fallback, createFresh = getInitialState) {
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    if (raw === null) return fallback ?? createFresh()
    const parsed = JSON.parse(raw)
    const base = getInitialState()
    return {
      ...base,
      ...parsed,
      shopItems: parsed.shopItems?.length ? currentShopPrices(parsed.shopItems) : base.shopItems,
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
    return true
  } catch {
    return false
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

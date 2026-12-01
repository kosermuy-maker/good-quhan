import React, { useState, useEffect, useCallback, useMemo } from 'react'
import confetti from 'canvas-confetti'
import { Sparkles, Timer, ShoppingBag, Ticket, Volume2, VolumeX, KeyRound, Eye } from 'lucide-react'
import StudyRoom3D from './components/StudyRoom3D'
import HomeTab from './components/HomeTab'
import FocusTab from './components/FocusTab'
import ShopTab from './components/ShopTab'
import WalletTab from './components/WalletTab'
import BoyfriendModal from './components/BoyfriendModal'
import { DAILY_FORTUNES, MYSTERY_REWARDS } from './data/presets'
import {
  loadState,
  saveState,
  getTodayStr,
  getStreakCount,
  generateCouponCode,
  playCuteSound,
} from './utils/storage'

function formatNow() {
  return new Date().toLocaleString('zh-CN', {
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
  })
}

function fireGoldConfetti(big = false) {
  confetti({
    particleCount: big ? 70 : 35,
    spread: big ? 75 : 55,
    origin: { y: 0.65 },
    scalar: 0.85,
    colors: ['#C69C6D', '#E8D5C4', '#D4A5A5', '#1C1917', '#F5EFE6'],
  })
}

const GACHA_POOL = [
  // SSR 15%
  { rarity: 'SSR', weight: 5, rarityLabel: 'LEGENDARY', itemId: 'big-meal', name: '心动大餐指定权', enName: 'SSR · CHEF INVITE', subtitle: '日料、火锅、烤肉或西餐，今晚的菜单全听你的', icon: 'utensils', tone: 'gold' },
  { rarity: 'SSR', weight: 5, rarityLabel: 'LEGENDARY', itemId: 'milk-tea', name: '双倍奶茶暴击卡', enName: 'SSR · DOUBLE TEA', subtitle: '任意手摇奶茶两杯！今天一杯，明天再来一杯', icon: 'cup', tone: 'gold' },
  { rarity: 'SSR', weight: 5, rarityLabel: 'LEGENDARY', itemId: 'mystery-box', name: '全日绝对听话特权卡', enName: 'SSR · ROYAL PASS', subtitle: '今日所有决定权归驱寒所有，男朋友无条件执行', icon: 'gift', tone: 'obsidian' },
  // SR 35%
  { rarity: 'SR', weight: 12, rarityLabel: 'SUPER RARE', itemId: 'milk-tea', name: '任意手摇奶茶礼券', enName: 'SR · MILK TEA', subtitle: '品牌、甜度、加料全由你指定，凭券即刻安排', icon: 'cup', tone: 'cream' },
  { rarity: 'SR', weight: 12, rarityLabel: 'SUPER RARE', itemId: 'little-cake', name: '法式切片小蛋糕券', enName: 'SR · PATISSERIE', subtitle: '草莓奶油、提拉米苏或巴斯克，甜品续命必备', icon: 'cake', tone: 'rose' },
  { rarity: 'SR', weight: 11, rarityLabel: 'SUPER RARE', itemId: 'baji-card', name: '心愿吧唧 / 谷子券', enName: 'SR · BADGE PASS', subtitle: '自选一枚心仪吧唧或周边谷子，凭券即刻安排入手', icon: 'badge', tone: 'rose' },
  // R 50%
  { rarity: 'R', weight: 18, rarityLabel: 'COLLECTIBLE', itemId: 'hug-massage', name: '肩颈舒缓与专属顺毛券', enName: 'R · RELAXATION', subtitle: '15 分钟专属肩颈按摩，附赠全程温柔夸夸', icon: 'feather', tone: 'stone' },
  { rarity: 'R', weight: 17, rarityLabel: 'COLLECTIBLE', itemId: 'snack-pack', name: '小零食即时投喂券', enName: 'R · SNACK TREAT', subtitle: '任选一款心仪小零食，写作业时专属补给', icon: 'package', tone: 'amber' },
  { rarity: 'R', weight: 15, rarityLabel: 'LUCKY BONUS', itemId: 'lucky-pts', name: '星芒幸运返利卡', enName: 'R · LUCKY REBATE', subtitle: '欧气爆发！凭此纪念卡额外返还 +30 乖巧积分', icon: 'badge', tone: 'amber', bonusPoints: 30 },
]

function pickGachaCard() {
  const total = GACHA_POOL.reduce((s, x) => s + x.weight, 0)
  let r = Math.random() * total
  for (const card of GACHA_POOL) {
    r -= card.weight
    if (r <= 0) return card
  }
  return GACHA_POOL[0]
}

export default function App() {
  const [state, setState] = useState(() => loadState())
  const [activeTab, setActiveTab] = useState('home')
  const [toast, setToast] = useState(null)
  const [showAdmin, setShowAdmin] = useState(false)
  const [cameraPreset, setCameraPreset] = useState('overview') // 'overview' | 'desk' | 'showcase'
  const [isFocusRunning, setIsFocusRunning] = useState(false)
  const [recentUnlock, setRecentUnlock] = useState(null)

  useEffect(() => {
    saveState(state)
  }, [state])

  const showToast = useCallback((msg) => {
    setToast(msg)
  }, [])

  useEffect(() => {
    if (!toast) return
    const t = setTimeout(() => setToast(null), 2800)
    return () => clearTimeout(t)
  }, [toast])

  // 计算今日乖巧值 (0~100)，实时控制 3D 书房昼夜与灯光
  const today = getTodayStr()
  const checkedInToday = state.checkins.includes(today)
  const completedToday = state.completedDailyTasks[today] || []
  const doneHomeworkCount = state.homeworkList.filter((h) => h.done).length
  const homeworkLeft = state.homeworkList.filter((h) => !h.done).length
  const goodScore = Math.min(
    100,
    (checkedInToday ? 25 : 0) + completedToday.length * 18 + Math.min(doneHomeworkCount * 10, 20)
  )

  // 计算 3D 书房展柜中已解锁的 3D 奖励模型 ID（含奶茶、小蛋糕、吧唧、盲盒 4 座）
  const unlocked3DIds = useMemo(() => {
    const ids = new Set()
    state.coupons.forEach((c) => {
      if (['milk-tea', 'little-cake', 'baji-card', 'mystery-box'].includes(c.itemId)) {
        ids.add(c.itemId)
      }
    })
    return Array.from(ids)
  }, [state.coupons])

  const applyPoints = useCallback((prev, delta, reason) => {
    const nextPoints = Math.max(0, prev.points + delta)
    const nextTotal = delta > 0 ? prev.totalEarned + delta : prev.totalEarned
    const entry = {
      id: `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      delta,
      reason,
      time: formatNow(),
    }
    return {
      ...prev,
      points: nextPoints,
      totalEarned: nextTotal,
      history: [entry, ...prev.history].slice(0, 50),
    }
  }, [])

  // 3D 书房物体点击联动
  const handleInteract3D = useCallback(
    (actionId) => {
      playCuteSound('pop', state.soundEnabled)
      if (actionId === 'lamp') {
        showToast('已切换复古黄铜台灯暖光')
      } else if (actionId === 'floorLamp') {
        showToast('已切换休闲角弧形落地灯氛围光')
      } else if (actionId === 'candle') {
        showToast('已切换法式香薰蜡烛烛光')
      } else if (actionId === 'vinyl') {
        showToast('已切换黑胶唱片机播放状态')
      } else if (actionId === 'homework') {
        setActiveTab('home')
        setCameraPreset('desk')
        showToast('已聚焦书桌 · 勾选作业即可整理书本')
      } else if (actionId === 'focus') {
        setActiveTab('focus')
        setCameraPreset('desk')
        showToast('点击开始，让黄铜沙漏帮你封印摸鱼')
      } else if (actionId === 'window') {
        showToast(goodScore >= 40 ? '窗外已是温柔晨曦，今天很乖' : '窗外仍是凌晨暗夜，完成任务即可点亮晨曦')
      } else if (actionId.startsWith('reward:')) {
        const rewardId = actionId.split(':')[1]
        setCameraPreset('showcase')
        if (unlocked3DIds.includes(rewardId)) {
          setActiveTab('wallet')
          showToast('该奖励已解锁，已在珍藏卡册中为你陈列')
        } else {
          setActiveTab('shop')
          showToast('该奖励正在玻璃罩中锁定，攒分或抽卡即可触发解锁动画！')
        }
      }
    },
    [state.soundEnabled, goodScore, unlocked3DIds, showToast]
  )

  const handleCheckIn = () => {
    if (state.checkins.includes(today)) return
    const nextCheckins = [...state.checkins, today]
    const streak = getStreakCount(nextCheckins)
    const bonus = streak >= 7 ? 20 : streak >= 3 ? 10 : 0
    const totalAdd = 10 + bonus
    const fortune = DAILY_FORTUNES[Math.floor(Math.random() * DAILY_FORTUNES.length)]

    setState((prev) => {
      const updated = applyPoints(
        prev,
        totalAdd,
        bonus > 0 ? `连续签到第 ${streak} 日（含连签加成 +${bonus}）` : '每日乖巧签到'
      )
      return {
        ...updated,
        checkins: nextCheckins,
        todayFortune: { ...prev.todayFortune, [today]: fortune },
      }
    })

    playCuteSound('celebrate', state.soundEnabled)
    fireGoldConfetti(true)
    showToast(`今日签到完成，已入账 +${totalAdd} 积分 · 书房天光渐暖`)
  }

  const handleToggleDailyTask = (task) => {
    const list = state.completedDailyTasks[today] || []
    const alreadyDone = list.includes(task.id)

    if (alreadyDone) {
      setState((prev) => {
        const updated = applyPoints(prev, -task.points, `取消完成：${task.title}`)
        return {
          ...updated,
          completedDailyTasks: {
            ...prev.completedDailyTasks,
            [today]: (prev.completedDailyTasks[today] || []).filter((id) => id !== task.id),
          },
        }
      })
    } else {
      setState((prev) => {
        const updated = applyPoints(prev, task.points, `完成契约：${task.title}`)
        return {
          ...updated,
          completedDailyTasks: {
            ...prev.completedDailyTasks,
            [today]: [...(prev.completedDailyTasks[today] || []), task.id],
          },
        }
      })
      playCuteSound('coin', state.soundEnabled)
      fireGoldConfetti(false)
      showToast(`已完成「${task.title}」· +${task.points} PTS`)
    }
  }

  const handleAddHomework = (text) => {
    setState((prev) => ({
      ...prev,
      homeworkList: [{ id: `hw-${Date.now()}`, text, done: false, createdAt: today }, ...prev.homeworkList],
    }))
    playCuteSound('pop', state.soundEnabled)
  }

  const handleToggleHomework = (id) => {
    const target = state.homeworkList.find((h) => h.id === id)
    if (!target) return
    const nextDone = !target.done

    setState((prev) => {
      const updated = applyPoints(
        prev,
        nextDone ? 15 : -15,
        nextDone ? `完成作业：${target.text}` : `撤回作业：${target.text}`
      )
      return {
        ...updated,
        homeworkList: prev.homeworkList.map((h) => (h.id === id ? { ...h, done: nextDone } : h)),
      }
    })

    if (nextDone) {
      playCuteSound('coin', state.soundEnabled)
      fireGoldConfetti(false)
      showToast('已消灭一份作业 · +15 PTS · 书桌已自动整理')
    }
  }

  const handleDeleteHomework = (id) => {
    setState((prev) => ({
      ...prev,
      homeworkList: prev.homeworkList.filter((h) => h.id !== id),
    }))
  }

  const handleConfessSlacking = () => {
    playCuteSound('pop', state.soundEnabled)
    setActiveTab('focus')
    setCameraPreset('desk')
    showToast('已收到诚实自首（不扣分），开启沙漏专注 25 分钟吧')
  }

  const handleCompleteFocus = useCallback(
    (minutes, reward, label) => {
      const d = getTodayStr()
      setState((prev) => {
        const updated = applyPoints(prev, reward, `静心专注结界（${label}）`)
        const prevTodayMins = prev.focusStats.todayDate === d ? prev.focusStats.todayMinutes : 0
        return {
          ...updated,
          focusStats: {
            totalMinutes: prev.focusStats.totalMinutes + minutes,
            totalSessions: prev.focusStats.totalSessions + 1,
            todayMinutes: prevTodayMins + minutes,
            todayDate: d,
          },
        }
      })
      playCuteSound('celebrate', state.soundEnabled)
      fireGoldConfetti(true)
      showToast(`专注结界圆满完成 · +${reward} PTS`)
    },
    [applyPoints, showToast, state.soundEnabled]
  )

  // 直兑礼券 + 触发 3D 书房展柜解锁动画
  const handleRedeem = (item) => {
    if (state.points < item.cost) return
    const code = generateCouponCode()
    let couponName = item.name
    let couponSub = item.subtitle

    if (item.isMystery) {
      const prize = MYSTERY_REWARDS[Math.floor(Math.random() * MYSTERY_REWARDS.length)]
      couponName = '神秘盲盒 · 已揭晓'
      couponSub = prize
    }

    const newCoupon = {
      uid: `cp-${Date.now()}`,
      itemId: item.id,
      name: couponName,
      enName: item.enName || 'EXCLUSIVE CARD',
      subtitle: couponSub,
      icon: item.icon || 'gift',
      tone: item.tone || 'cream',
      code,
      obtainedAt: formatNow(),
      used: false,
      usedAt: null,
    }

    setState((prev) => {
      const updated = applyPoints(prev, -item.cost, `解锁礼券：${item.name}`)
      return {
        ...updated,
        coupons: [newCoupon, ...prev.coupons],
      }
    })

    // 触发 3D 书房对应展品玻璃罩升起解锁动画
    if (['milk-tea', 'little-cake', 'baji-card', 'mystery-box'].includes(item.id)) {
      setCameraPreset('showcase')
      setRecentUnlock({ id: item.id, ts: Date.now() })
    }

    playCuteSound('celebrate', state.soundEnabled)
    fireGoldConfetti(true)
    showToast(`「${item.name}」已解锁并收入 360° 珍藏卡册！`)
  }

  // 积分抽卡逻辑
  const handleGachaDraw = (cost) => {
    const picked = pickGachaCard()
    const code = generateCouponCode()
    const bonusPoints = picked.bonusPoints || 0

    const newCoupon = {
      uid: `gacha-${Date.now()}`,
      itemId: picked.itemId,
      name: picked.name,
      enName: picked.enName,
      subtitle: picked.subtitle,
      icon: picked.icon,
      tone: picked.tone,
      code,
      obtainedAt: formatNow(),
      used: false,
      usedAt: null,
    }

    setState((prev) => {
      let updated = applyPoints(prev, -cost, `星芒闪卡祈愿抽卡`)
      if (bonusPoints > 0) {
        updated = applyPoints(updated, bonusPoints, `抽卡彩蛋返利 · ${picked.name}`)
      }
      return {
        ...updated,
        coupons: [newCoupon, ...updated.coupons],
      }
    })

    if (['milk-tea', 'little-cake', 'baji-card', 'mystery-box'].includes(picked.itemId)) {
      setCameraPreset('showcase')
      setRecentUnlock({ id: picked.itemId, ts: Date.now() })
    }

    setTimeout(() => {
      playCuteSound('celebrate', state.soundEnabled)
      fireGoldConfetti(picked.rarity === 'SSR')
    }, 900)

    return {
      rarity: picked.rarity,
      rarityLabel: picked.rarityLabel,
      bonusPoints,
      coupon: newCoupon,
    }
  }

  const handleUseCoupon = (uid) => {
    const usedAt = formatNow()
    let result = null
    setState((prev) => ({
      ...prev,
      coupons: prev.coupons.map((c) => {
        if (c.uid === uid) {
          result = { ...c, used: true, usedAt }
          return result
        }
        return c
      }),
    }))
    playCuteSound('celebrate', state.soundEnabled)
    fireGoldConfetti(true)
    return result
  }

  const handleAdminAdjust = (delta, reason) => {
    setState((prev) => applyPoints(prev, delta, `特批记录 · ${reason}`))
    playCuteSound(delta > 0 ? 'celebrate' : 'pop', state.soundEnabled)
    if (delta > 0) fireGoldConfetti(false)
    showToast(`已调整积分：${delta > 0 ? `+${delta}` : delta} PTS`)
  }

  const handleAdminAddItem = (newItem) => {
    setState((prev) => ({
      ...prev,
      shopItems: [newItem, ...prev.shopItems],
    }))
    playCuteSound('coin', state.soundEnabled)
    showToast(`定制礼券「${newItem.name}」已上架`)
  }

  const unusedCount = state.coupons.filter((c) => !c.used).length
  const isNightTheme = goodScore < 40

  return (
    <div
      className={`min-h-dvh lg:h-dvh lg:overflow-hidden flex flex-col lg:flex-row transition-colors duration-700 ${
        isNightTheme ? 'bg-[#16141D]' : 'bg-[#F3ECE4]'
      }`}
    >
      {/* 左侧主舞台：沉浸式 3D 微缩暖光书房 */}
      <div className="relative w-full h-[46dvh] lg:h-full lg:flex-1 shrink-0 overflow-hidden">
        <StudyRoom3D
          goodScore={goodScore}
          isFocusMode={isFocusRunning}
          homeworkLeft={homeworkLeft}
          unlockedIds={unlocked3DIds}
          recentUnlock={recentUnlock}
          cameraPreset={cameraPreset}
          onInteractObject={handleInteract3D}
        />

        {/* 左上角极简品牌抬头 */}
        <div className="pointer-events-none absolute top-5 left-5 z-20 flex items-center gap-3">
          <div
            className={`pointer-events-auto rounded-2xl px-4 py-2.5 backdrop-blur-md border transition-colors duration-700 ${
              isNightTheme
                ? 'bg-[#18161F]/70 border-white/10 text-[#F5EFE6]'
                : 'bg-white/75 border-[#E7E2DA] text-[#1C1917]'
            }`}
          >
            <p className="font-serif-display text-[10px] tracking-[0.28em] uppercase text-[#C69C6D] leading-none">
              QUHAN ATELIER · 3D STUDY
            </p>
            <h1 className="font-serif-cn text-sm font-semibold tracking-wide mt-1 leading-none">
              邪恶驱寒净化书房
            </h1>
          </div>
        </div>

        {/* 左下角 3D 镜头预设切换器 */}
        <div className="absolute bottom-5 left-5 z-20 hidden sm:flex items-center gap-1.5 p-1 rounded-full backdrop-blur-md bg-[#18161F]/75 border border-white/10 text-[#E7DFD3]">
          <span className="pl-2.5 pr-1 text-[10px] tracking-widest uppercase text-[#C69C6D] flex items-center gap-1">
            <Eye className="w-3 h-3" />
            视角
          </span>
          {[
            { id: 'overview', label: '全景书房' },
            { id: 'desk', label: '书桌特写' },
            { id: 'showcase', label: '奖励展柜' },
            { id: 'terrace', label: '窗外露台' },
          ].map((cam) => (
            <button
              key={cam.id}
              type="button"
              onClick={() => setCameraPreset(cam.id)}
              className={`px-3 py-1 rounded-full text-[11px] font-medium transition cursor-pointer ${
                cameraPreset === cam.id ? 'bg-[#F5EFE6] text-[#18161F]' : 'text-[#C5BDCE] hover:text-white'
              }`}
            >
              {cam.label}
            </button>
          ))}
        </div>
      </div>

      {/* 右侧悬浮磨砂玻璃控制台（横版主交互区） */}
      <aside className="relative z-20 w-full lg:w-[440px] xl:w-[470px] lg:h-full flex flex-col bg-[#FAF8F5]/94 backdrop-blur-xl border-t lg:border-t-0 lg:border-l border-[#E7E2DA] shadow-[-20px_0_50px_-20px_rgba(20,16,24,0.28)]">
        {/* 右侧顶栏：积分 + 音效 + 男朋友控制台 */}
        <header className="px-5 py-3.5 border-b border-[#EAE4DC] flex items-center justify-between shrink-0 bg-white/60">
          <div className="flex items-center gap-1.5">
            {[
              { id: 'home', label: '手账', icon: Sparkles },
              { id: 'focus', label: '专注', icon: Timer },
              { id: 'shop', label: '抽卡/阁', icon: ShoppingBag },
              { id: 'wallet', label: '卡册', icon: Ticket, badge: unusedCount },
            ].map((tab) => {
              const Icon = tab.icon
              const active = activeTab === tab.id
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => {
                    setActiveTab(tab.id)
                    if (tab.id === 'shop' || tab.id === 'wallet') setCameraPreset('showcase')
                    else if (tab.id === 'focus') setCameraPreset('desk')
                    else setCameraPreset('overview')
                  }}
                  className={`relative flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-medium transition cursor-pointer ${
                    active
                      ? 'bg-[#1C1917] text-[#FAF8F5]'
                      : 'text-[#78716C] hover:bg-[#F2EEE8] hover:text-[#1C1917]'
                  }`}
                >
                  <Icon className="w-3.5 h-3.5 stroke-[1.7]" />
                  <span>{tab.label}</span>
                  {tab.badge > 0 && (
                    <span className="ml-0.5 min-w-[16px] h-4 px-1 rounded-full bg-[#C69C6D] text-white text-[9px] font-semibold flex items-center justify-center">
                      {tab.badge}
                    </span>
                  )}
                </button>
              )
            })}
          </div>

          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => setState((p) => ({ ...p, soundEnabled: !p.soundEnabled }))}
              className="p-2 rounded-full bg-white border border-[#E7E2DA] text-[#78716C] hover:text-[#1C1917] cursor-pointer"
              title={state.soundEnabled ? '关闭音效' : '开启音效'}
            >
              {state.soundEnabled ? <Volume2 className="w-3.5 h-3.5 stroke-[1.6]" /> : <VolumeX className="w-3.5 h-3.5 stroke-[1.6]" />}
            </button>
            <button
              type="button"
              onClick={() => setShowAdmin(true)}
              className="p-2 rounded-full bg-white border border-[#E7E2DA] text-[#9C7A54] hover:border-[#C69C6D] cursor-pointer"
              title="男朋友专属控制台"
            >
              <KeyRound className="w-3.5 h-3.5 stroke-[1.6]" />
            </button>
          </div>
        </header>

        {/* 可滚动内容区 */}
        <main className="flex-1 overflow-y-auto px-5 pt-5 pb-8 no-scrollbar">
          {activeTab === 'home' && (
            <HomeTab
              state={state}
              goodScore={goodScore}
              onCheckIn={handleCheckIn}
              onToggleDailyTask={handleToggleDailyTask}
              onAddHomework={handleAddHomework}
              onToggleHomework={handleToggleHomework}
              onDeleteHomework={handleDeleteHomework}
              onConfessSlacking={handleConfessSlacking}
            />
          )}
          {activeTab === 'focus' && (
            <FocusTab
              focusStats={state.focusStats}
              onCompleteFocus={handleCompleteFocus}
              onFocusRunningChange={setIsFocusRunning}
            />
          )}
          {activeTab === 'shop' && (
            <ShopTab
              points={state.points}
              shopItems={state.shopItems}
              onRedeem={handleRedeem}
              onGachaDraw={handleGachaDraw}
            />
          )}
          {activeTab === 'wallet' && (
            <WalletTab coupons={state.coupons} history={state.history} onUseCoupon={handleUseCoupon} />
          )}
        </main>
      </aside>

      {/* 全局克制 Toast */}
      {toast && (
        <div className="fixed top-5 left-1/2 -translate-x-1/2 z-50 pointer-events-none">
          <div className="animate-fade-up bg-[#18161F]/92 text-[#F5EFE6] text-xs font-medium tracking-wide px-5 py-2.5 rounded-full shadow-xl border border-[#C69C6D]/40 whitespace-nowrap">
            {toast}
          </div>
        </div>
      )}

      {/* 男朋友控制台 */}
      <BoyfriendModal
        isOpen={showAdmin}
        onClose={() => setShowAdmin(false)}
        adminPin={state.adminPin}
        onAdjustPoints={handleAdminAdjust}
        onAddShopItem={handleAdminAddItem}
      />
    </div>
  )
}

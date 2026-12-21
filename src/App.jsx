import { availablePoints, heldPoints, isFullHold } from './utils/frost'
import React, { lazy, Suspense, useState, useEffect, useCallback, useMemo, useRef } from 'react'
import confetti from 'canvas-confetti'
import { Sparkles, Timer, ShoppingBag, Ticket, Volume2, VolumeX, KeyRound, Eye, CupSoda, BookOpen, LampDesk, Armchair, Coffee, Mail } from 'lucide-react'
import WelcomeCoupon from './components/WelcomeCoupon'
import RoomEntrance from './components/RoomEntrance'
import HomeTab from './components/HomeTab'
import FocusTab from './components/FocusTab'
import ShopTab from './components/ShopTab'
import WalletTab from './components/WalletTab'
import BoyfriendModal from './components/BoyfriendModal'
import { getTodayStr, playCuteSound } from './utils/storage'
import { canUseCoupon, getRewardProgress } from './utils/journal'
import StudyGifts from './components/StudyGifts'
import StudyNotes from './components/StudyNotes'
import PointsSeal from './components/PointsSeal'
import PointsInbox from './components/PointsInbox'
import StudyDecor from './components/StudyDecor'
import { DECOR_ITEMS } from './data/decor'
import TomorrowGoal from './components/TomorrowGoal'
import { BOOKMARK_SPOTS, WEEKLY_FINDINGS } from './data/roomRewards'
import MoonPuzzle from './components/MoonPuzzle'
import Greenhouse from './components/Greenhouse'
import HouseFloorNav from './components/HouseFloorNav'
import { initialHouseView } from './data/moonlightHouse'
import { studyPhase, studyWeek } from './utils/studyClock'
import { useJournal } from './utils/useJournal'
import { focusDeadline, isFocusPaused } from './utils/focusTimer'
import { useFocusCompletion } from './utils/useFocusCompletion'

const StudyRoom3D = lazy(() => import('./components/StudyRoom3D'))
const VISIT_EFFECTS_KEY = 'quhan_shared_visit_effects'
const ENTRANCE_KEY = 'quhan_room_entrance_seen'
const SHOWCASE_ITEMS = ['milk-tea', 'little-cake', 'baji-card', 'mystery-box']

function fireGoldConfetti(big = false) {
  confetti({
    disableForReducedMotion: true,
    particleCount: big ? 70 : 35,
    spread: big ? 75 : 55,
    origin: { y: 0.65 },
    scalar: 0.85,
    colors: ['#C69C6D', '#E8D5C4', '#D4A5A5', '#1C1917', '#F5EFE6'],
  })
}

function hasSeenEntrance() {
  try {
    return Boolean(sessionStorage.getItem(ENTRANCE_KEY))
  } catch {
    return false
  }
}

function shouldPlayEntrance() {
  return !window.matchMedia('(prefers-reduced-motion: reduce)').matches && !hasSeenEntrance()
}

export function LocalStudy() {
  const [state, dispatch] = useJournal(hasSeenEntrance)
  return <App state={state} dispatch={dispatch} />
}

export default function App({
  state, dispatch, gifts = [], notes = [], notesReadThrough = 0, unreadNotes = 0, hasOlderNotes,
  loadOlderNotes, onNotebookView, tomorrowGoal, lampPaper, onLock, timeZone, visitSignals, requestGreenhouse, focusNow = Date.now,
}) {
  const [showEntrance, setShowEntrance] = useState(() => onLock
    ? !window.matchMedia('(prefers-reduced-motion: reduce)').matches && state.welcomeCouponStatus === 'pending'
    : shouldPlayEntrance())
  const panelRef = useRef(null)
  const finishEntrance = useCallback(() => {
    setShowEntrance(false)
  }, [])
  const [today, setToday] = useState(() => getTodayStr(undefined, timeZone))
  const [activeTab, setActiveTab] = useState(() => state.focusSession ? 'focus' : 'home')
  const inboxUnread = Boolean(state.pointsMail?.some((letter) => !letter.read))
  const [decorPreview, setDecorPreview] = useState(null)
  const [decorStatus, setDecorStatus] = useState('loading')
  const [deskLamp, setDeskLamp] = useState(false)
  const [floor, setFloor] = useState(() => requestGreenhouse && !state.focusSession ? initialHouseView() : 'study')
  const [coastStage, setCoastStage] = useState(null)
  const [greenhousePlant, setGreenhousePlant] = useState(null)
  const [greenhouseChime, setGreenhouseChime] = useState(null)
  const chimeButtonRef = useRef(null)
  const upstairs = floor === 'greenhouse'
  const [paperOpen, setPaperOpen] = useState(false)
  const [visitDetailsOpen, setVisitDetailsOpen] = useState(false)
  const [visitEffects, setVisitEffects] = useState(() => {
    if (!onLock) return false
    try { return localStorage.getItem(VISIT_EFFECTS_KEY) !== 'off' } catch { return true }
  })
  const visitorArrival = visitEffects && !showEntrance && visitSignals?.arrivalAt
  const visitorActive = Boolean(visitorArrival)
  const visitorWaving = visitEffects && !showEntrance && Boolean(visitSignals?.waving)
  const visitorReaction = visitEffects && !showEntrance ? visitSignals?.reaction : null
  function toggleVisitEffects(event) {
    const enabled = event.target.checked
    setVisitEffects(enabled)
    try { localStorage.setItem(VISIT_EFFECTS_KEY, enabled ? 'on' : 'off') } catch { /* Keep the choice for this tab. */ }
  }
  const visitorCup = visitSignals?.cup
  const [phase, setPhase] = useState(() => studyPhase())
  useEffect(() => {
    if (!onLock) return
    const refresh = () => setPhase(studyPhase())
    const timer = setInterval(refresh, 5000)
    document.addEventListener('visibilitychange', refresh)
    return () => {
      clearInterval(timer)
      document.removeEventListener('visibilitychange', refresh)
    }
  }, [onLock])
  const [walletVisit, setWalletVisit] = useState({ count: 0, couponUid: null })
  useEffect(() => {
    if (panelRef.current) panelRef.current.scrollTop = 0
    onNotebookView?.(activeTab === 'notes')
  }, [activeTab, onNotebookView])

  const [welcomeCoupon, setWelcomeCoupon] = useState(null)
  const [toast, setToast] = useState(null)
  const [showAdmin, setShowAdmin] = useState(false)
  const [cameraView, setCameraView] = useState(() => ({ id: state.focusSession ? 'desk' : 'overview' }))
  const onSeat = () => setCameraView(({id}) => ({ id: id === 'skylight' ? 'overview' : 'skylight' }))
  const onPlanter = () => setCameraView(({id}) => ({ id: id === 'planter' ? 'overview' : 'planter' }))
  const cameraPreset = cameraView.id
  const setCameraPreset = useCallback((id) => {
    setCoastStage(null)
    setFloor('study')
    setCameraView({ id })
  }, [])
  const chooseFloor = useCallback((next) => {
    setCoastStage(null)
    setFloor(next)
    setCameraView({ id: 'overview' })
  }, [])
  const previewDecor = (id, slot) => {
    setDecorPreview(id)
    if (id) setCameraPreset({ desk: 'desk', rug: 'decor-rug', window: 'decor-window', cushion: 'decor-cushion' }[slot])
  }
  const openNotebook = useCallback(() => {
    setActiveTab('notes')
    setCameraPreset('notebook')
    requestAnimationFrame(() => panelRef.current?.scrollIntoView({ block: 'nearest' }))
  }, [setCameraPreset])
  const openInbox = useCallback(() => {
    setDecorPreview(null)
    setActiveTab('inbox')
    requestAnimationFrame(() => {
      const heading = document.getElementById('points-inbox-heading')
      heading?.focus({ preventScroll: true })
      heading?.scrollIntoView({ block: 'nearest' })
    })
  }, [])
  const openVisitDetails = useCallback(() => {
    setVisitDetailsOpen(true)
    requestAnimationFrame(() => panelRef.current?.scrollIntoView({ block: 'nearest' }))
  }, [])
  const [recentUnlock, setRecentUnlock] = useState(null)

  useEffect(() => {
    const refreshDay = () => setToday(getTodayStr(undefined, timeZone))
    const timer = setInterval(refreshDay, 15_000)
    document.addEventListener('visibilitychange', refreshDay)
    return () => {
      clearInterval(timer)
      document.removeEventListener('visibilitychange', refreshDay)
    }
  }, [timeZone])

  const showToast = useCallback((msg) => {
    setToast(msg)
  }, [])

  useEffect(() => {
    if (!toast) return
    const t = setTimeout(() => setToast(null), 2800)
    return () => clearTimeout(t)
  }, [toast])

  // 计算今日乖巧值 (0~100)，实时控制 3D 书房昼夜与灯光
  const checkedInToday = state.checkins.includes(today)
  const completedToday = state.completedDailyTasks[today] || []
  const doneHomeworkCount = state.homeworkList.filter((h) => h.done && h.completedAt === today).length
  const homeworkLeft = state.homeworkList.filter((h) => !h.done).length
  const goodScore = Math.min(
    100,
    (checkedInToday ? 25 : 0) + completedToday.length * 18 + Math.min(doneHomeworkCount * 10, 20)
  )

  const milkTea = state.shopItems.find((item) => item.id === 'milk-tea')
  const availableMilkTea = state.coupons.find((coupon) => coupon.itemId === 'milk-tea' && canUseCoupon(coupon))
  const milkTeaProgress = getRewardProgress(availablePoints(state), milkTea)
  const unlocked3DIds = useMemo(
    () => SHOWCASE_ITEMS.filter((id) => state.coupons.some((coupon) => coupon.itemId === id)),
    [state.coupons],
  )

  const transact = useCallback(async (action) => {
    const result = await dispatch(action)
    if (result?.error) showToast(result.error)
    return result?.state ? result : null
  }, [dispatch, showToast])

  useEffect(() => {
    if (showEntrance) return
    dispatch({ type: 'enterRoom' }).then((result) => {
      if (result?.error) return showToast(result.error)
      if (result?.coupon) setWelcomeCoupon(result.coupon)
      try {
        if (!onLock) sessionStorage.setItem(ENTRANCE_KEY, '1')
      } catch {
        // The entrance animation can still finish without session storage.
      }
    })
  }, [showEntrance, dispatch, showToast, onLock])

  const focusEndsAt = focusDeadline(state.focusSession)
  const focusPaused = isFocusPaused(state.focusSession)
  const [focusReceipt, setFocusReceipt] = useState(null)
  const focusSave = useFocusCompletion(state.focusSession, focusNow, dispatch, setFocusReceipt)

  const openShop = () => {
    setActiveTab('shop')
    setCameraPreset('showcase')
  }

  const openMilkTeaWallet = useCallback(() => {
    if (!availableMilkTea) return
    setWalletVisit((visit) => ({ count: visit.count + 1, couponUid: availableMilkTea.uid }))
    setActiveTab('wallet')
    panelRef.current?.scrollIntoView({ block: 'nearest' })
  }, [availableMilkTea])

  const toggleDeskLamp = useCallback(() => {
    setDeskLamp((value) => !value)
    setPaperOpen(false)
  }, [])

  // 3D 书房物体点击联动
  const handleInteract3D = useCallback(
    (actionId) => {
      if (actionId !== 'focus') playCuteSound('pop', state.soundEnabled)
      if (actionId === 'desk-tea') {
        openMilkTeaWallet()
      } else if (actionId === 'lamp') {
        if (onLock) toggleDeskLamp()
        else showToast('已切换复古黄铜台灯暖光')
      } else if (actionId === 'notebook') {
        openNotebook()
      } else if (actionId === 'floorLamp') {
        showToast('已切换休闲角弧形落地灯氛围光')
      } else if (actionId === 'candle') {
        showToast('已切换法式香薰蜡烛烛光')
      } else if (actionId === 'vinyl') {
        showToast('已切换黑胶唱片机播放状态')
      } else if (actionId === 'visit-cup' || (actionId === 'homework' && (visitorActive || visitorWaving))) {
        openVisitDetails()
      } else if (actionId === 'homework') {
        setActiveTab('home')
        setCameraPreset('desk')
        showToast('已聚焦书桌 · 勾选作业即可整理书本')
      } else if (actionId === 'focus') {
        setActiveTab('focus')
        setCameraPreset('desk')
      } else if (actionId === 'window') {
        if (onLock) showToast({ day: '窗外是白天', dusk: '窗外是黄昏', night: '窗外已是夜晚' }[phase])
        else showToast(goodScore >= 40 ? '窗外已是温柔晨曦，今天很乖' : '窗外仍是凌晨暗夜，完成任务即可点亮晨曦')
      } else if (actionId.startsWith('reward:')) {
        const rewardId = actionId.split(':')[1]
        setCameraPreset('showcase')
        if (rewardId === 'milk-tea' && milkTeaProgress) {
          setActiveTab('shop')
          showToast(milkTeaProgress.missing ? `距直兑奶茶还差 ${milkTeaProgress.missing} 分` : '奶茶积分已攒够，可以兑换了')
        } else if (unlocked3DIds.includes(rewardId)) {
          setActiveTab('wallet')
          showToast('展品已解锁 · 在珍藏卡册中查看')
        } else {
          setActiveTab('shop')
          showToast('兑换或抽中礼券后，展柜会为你开罩')
        }
      }
    },
    [state.soundEnabled, goodScore, unlocked3DIds, milkTeaProgress, openMilkTeaWallet, openNotebook, openVisitDetails,
      setCameraPreset, showToast, onLock, toggleDeskLamp, phase, visitorActive, visitorWaving]
  )

  const handleCheckIn = async () => {
    const result = await transact({ type: 'checkIn' })
    if (!result) return
    playCuteSound('celebrate', result.state.soundEnabled)
    fireGoldConfetti()
    showToast(`今日签到完成 · +${result.delta} 积分`)
  }

  const handleToggleDailyTask = async (task) => {
    const result = await transact({ type: 'setDailyTask', id: task.id, done: !completedToday.includes(task.id) })
    if (!result) return
    if (result.delta > 0) {
      playCuteSound('coin', result.state.soundEnabled)
      fireGoldConfetti()
      showToast(`已完成「${task.title}」· +${result.delta} 积分`)
    } else {
      showToast(`已撤回「${task.title}」· ${result.delta} 积分`)
    }
  }

  const handleJumpToFocus = () => {
    setActiveTab('focus')
    setCameraPreset('desk')
  }

  const handleStartFocus = async (modeId) => {
    const result = await transact({ type: 'startFocus', modeId })
    if (!result) return
    setFocusReceipt(null)
    setCameraPreset('desk')
  }

  const celebrateCoupon = (coupon, big, soundEnabled) => {
    if (SHOWCASE_ITEMS.includes(coupon.itemId)) {
      setCameraPreset('showcase')
      setRecentUnlock({ id: coupon.itemId })
    }
    playCuteSound('celebrate', soundEnabled)
    fireGoldConfetti(big)
  }

  const handleRedeem = async (id) => {
    const result = await transact({ type: 'redeem', id })
    if (!result) return false
    celebrateCoupon(result.coupon, true, result.state.soundEnabled)
    showToast(`「${result.coupon.name}」已收入珍藏卡册`)
    return true
  }

  const handleGachaDraw = () => transact({ type: 'drawStarlight' })

  const handleGachaReveal = (result) => {
    celebrateCoupon(result.coupon, result.rarity === 'SSR', result.state.soundEnabled)
  }

  const handleUseCoupon = async (id, game) => {
    const result = await transact(game ? { type: 'useGameFund', id, game } : { type: 'useCoupon', id })
    if (!result) return null
    playCuteSound('celebrate', result.state.soundEnabled)
    return result.coupon
  }

  const handleAdminAdjust = async (delta, reason) => {
    const result = await transact({ type: 'adjustPoints', delta, reason })
    if (!result) return false
    playCuteSound(delta > 0 ? 'celebrate' : 'pop', result.state.soundEnabled)
    showToast(`已调整积分：${delta > 0 ? `+${delta}` : delta} 分`)
    return true
  }

  const handleAdminAddItem = async (item) => {
    const result = await transact({ type: 'addShopItem', item })
    if (!result) return false
    playCuteSound('coin', result.state.soundEnabled)
    showToast(`定制礼券「${item.name}」已上架`)
    return true
  }

  const week = studyWeek()
  const rewards = onLock ? state.roomRewards : null
  const bookmarkSpot = week % BOOKMARK_SPOTS.length
  const [findingPending, setFindingPending] = useState(null)
  async function findWeekly(finding) {
    if (findingPending) return
    setFindingPending(finding)
    const result = await transact({ type: 'findWeekly', finding })
    setFindingPending(null)
    if (result?.delta) showToast(`${WEEKLY_FINDINGS[finding]} · +${result.delta} 分`)
  }
  const starVisible = floor === 'study' && rewards && phase === 'night' && rewards.claimed.star !== week
  const bookmarkVisible = floor === 'study' && rewards && rewards.claimed.bookmark !== week
  const windowOverlay = (starVisible || visitorArrival || visitorReaction) && <>
    {visitorArrival && <span key={visitorArrival} className="visit-window-glow" aria-hidden="true" />}
    {visitorReaction && <span key={visitorReaction.sentAt} className="visit-window-emoji" aria-hidden="true">{visitorReaction.emoji}</span>}
    {starVisible && <button type="button" className="room-finding" aria-label="收下窗边星星"
      disabled={Boolean(findingPending)} onClick={() => findWeekly('star')}>✦</button>}
  </>
  const bookmarkOverlay = bookmarkVisible && <button type="button" className="room-finding"
    aria-label={`找到了小猫的书签 · ${BOOKMARK_SPOTS[bookmarkSpot]}`}
    disabled={Boolean(findingPending)} onClick={() => findWeekly('bookmark')}>▱</button>

  const unusedCount = state.coupons.filter(canUseCoupon).length
  const trialItem = activeTab === 'decor' && DECOR_ITEMS.find(({ id }) => id === decorPreview)
  const roomDecor = trialItem ? { ...state.decor?.equipped, [trialItem.slot]: trialItem.id } : state.decor?.equipped
  const isNightTheme = onLock ? phase !== 'day' || deskLamp : goodScore < 40

  return (
    <>
      {showEntrance && <RoomEntrance onFinish={finishEntrance} />}
      <div
        inert={showEntrance}
        className={`min-h-dvh overflow-x-clip lg:h-dvh lg:overflow-hidden flex flex-col lg:flex-row transition-colors duration-700 ${
          isNightTheme ? 'bg-[#16141D]' : 'bg-[#F3ECE4]'
        }`}
      >
        {/* 左侧主舞台：沉浸式 3D 微缩暖光书房 */}
        <div className={`relative w-full lg:h-full lg:flex-1 shrink-0 overflow-hidden ${requestGreenhouse && (floor === 'house' || coastStage) ? 'h-[70dvh]' : activeTab === 'focus' && cameraPreset === 'desk' ? 'h-[clamp(17.5rem,37dvh,23rem)]' : 'h-[46dvh]'} ${activeTab === 'decor' ? 'max-lg:sticky max-lg:top-0 max-lg:z-30' : ''}`}
          data-study-phase={onLock ? phase : undefined}>
          <Suspense fallback={<div className="room-fallback absolute inset-0" aria-hidden="true" />}>
            <StudyRoom3D
              goodScore={goodScore}
              isFocusMode={focusEndsAt !== null && !focusSave}
              hasMilkTeaCoupon={Boolean(availableMilkTea)}
              milkTeaProgress={milkTeaProgress?.percent ?? 0}
              homeworkLeft={homeworkLeft}
              unlockedIds={unlocked3DIds}
              recentUnlock={recentUnlock}
              cameraView={cameraView}
              houseFloor={requestGreenhouse ? floor : undefined}
              onHouseFloor={chooseFloor}
              coastStage={coastStage}
              onCoastStage={setCoastStage}
              greenhousePlant={greenhousePlant}
              onGreenhousePlanter={onPlanter}
              onGreenhouseSeat={onSeat}
              greenhouseChime={greenhouseChime}
              onGreenhouseChime={() => chimeButtonRef.current?.click()}
              studyPhase={onLock ? phase : undefined}
              deskLamp={deskLamp}
              notebookOpen={activeTab === 'notes'}
              notebookUnread={unreadNotes > 0}
              inboxUnread={inboxUnread}
              onOpenInbox={openInbox}
              visitorActive={visitorActive}
              visitorWaving={visitorWaving}
              visitorCup={Boolean(visitorCup)}
              windowOverlay={!upstairs && !coastStage && windowOverlay}
              bookmarkOverlay={!upstairs && !coastStage && bookmarkOverlay}
              bookmarkSpot={bookmarkSpot}
              decor={roomDecor}
              onDecorStatus={setDecorStatus}
              onInteractObject={handleInteract3D}
            />
          </Suspense>

          {!upstairs && !coastStage && trialItem && decorStatus === 'ready' && <button type="button" aria-label="退出试摆" onClick={() => previewDecor(null)}
            className="absolute left-3 top-32 z-20 flex min-h-9 items-center gap-2 rounded-full bg-[#3F302D]/90 px-3 text-xs text-[#FFF4E2]">
            <span>试摆 · {trialItem.name}</span><span className="border-l border-white/30 pl-2">退出</span>
          </button>}
          {requestGreenhouse && <div className={`absolute left-3 z-20 sm:top-[5.4rem] sm:left-5 ${coastStage === 'lagoon' ? 'top-3' : 'top-14'}`}>
            <HouseFloorNav floor={floor} onChange={chooseFloor} />
          </div>}
          {onLock && !upstairs && !coastStage && (
            <button type="button" aria-pressed={deskLamp} onClick={toggleDeskLamp}
              className="absolute right-3 top-14 z-20 flex min-h-11 sm:top-4 items-center gap-2 rounded-full bg-[#FFF3DE] px-3 text-sm font-medium text-[#49332A] focus-visible:ring-2 focus-visible:ring-[#D9A96D]">
              <LampDesk className="size-4" aria-hidden="true" />{deskLamp ? '关闭台灯' : '点亮台灯'}
            </button>
          )}

          {/* 左上角极简品牌抬头 */}
          <div className={`pointer-events-none absolute top-3 left-3 sm:top-5 sm:left-5 z-20 items-center gap-3 ${coastStage === 'lagoon' ? 'hidden sm:flex' : 'flex'}`}>
            <div
              className={`pointer-events-auto rounded-2xl px-4 py-2.5 backdrop-blur-md border transition-colors duration-700 ${
                isNightTheme
                  ? 'bg-[#18161F]/70 border-white/10 text-[#F5EFE6]'
                  : 'bg-white/75 border-[#E7E2DA] text-[#1C1917]'
              }`}
            >
              <p className="hidden sm:block font-serif-display text-[10px] tracking-[0.28em] uppercase text-[#C69C6D] leading-none">
                QUHAN ATELIER · 3D STUDY
              </p>
              <h1 className="font-serif-cn text-sm font-semibold tracking-wide sm:mt-1 leading-none">
                {(floor === 'house' && requestGreenhouse) || coastStage ? '取寒小屋' : upstairs ? '月光花房' : '邪恶驱寒净化书房'}
              </h1>
            </div>
          </div>

          {!upstairs && !coastStage && (availableMilkTea || milkTeaProgress) && (
            <button
              type="button"
              onClick={availableMilkTea ? openMilkTeaWallet : openShop}
              className={`showcase-status absolute right-3 z-20 sm:bottom-5 ${floor === 'house'
                ? 'bottom-3 sm:left-5 sm:right-auto' : 'bottom-14 sm:right-5'}`}
              data-ready={Boolean(availableMilkTea) || milkTeaProgress?.missing === 0}
            >
              <CupSoda className="size-4" aria-hidden="true" />
              <span>{availableMilkTea ? '查看奶茶券' : milkTeaProgress.missing ? `距奶茶券 ${milkTeaProgress.missing} 分` : isFullHold(state) ? '积分已冻 · 查看进度' : '奶茶券可兑换'}</span>
            </button>
          )}

          {/* 3D 镜头预设切换器 */}
          {!upstairs && !coastStage && floor !== 'house' && <div className="study-cameras absolute bottom-3 left-3 z-20 flex max-w-[calc(100%-1.5rem)] items-center gap-0.5 sm:bottom-5 sm:left-5 sm:gap-1.5 p-1 rounded-full backdrop-blur-md bg-[#18161F]/75 border border-white/10 text-[#E7DFD3]">
            <span className="hidden sm:inline pl-2.5 pr-1 text-[10px] tracking-widest uppercase text-[#C69C6D] flex items-center gap-1">
              <Eye className="w-3 h-3" />
              视角
            </span>
            {[
              { id: 'overview', label: '全景书房' },
              { id: 'desk', label: '书桌特写' },
              { id: 'showcase', label: '奖励展柜' },
              { id: 'terrace', label: '窗外露台' },
              { id: 'cat', label: '猫猫特写' },
            ].map((cam) => (
              <button
                key={cam.id}
                type="button"
                onClick={() => setCameraPreset(cam.id)}
                aria-pressed={cameraPreset === cam.id}
                className={`px-2 py-1.5 sm:px-3 sm:py-1 rounded-full text-[10px] sm:text-[11px] font-medium transition cursor-pointer ${
                  cameraPreset === cam.id ? 'bg-[#F5EFE6] text-[#18161F]' : 'text-[#C5BDCE] hover:text-white'
                }`}
              >
                {cam.label}
              </button>
            ))}
          </div>}
        </div>

        {/* 右侧悬浮磨砂玻璃控制台（横版主交互区） */}
        <aside className="relative z-20 w-full lg:w-[440px] xl:w-[470px] lg:h-full flex flex-col bg-[#FAF8F5]/94 backdrop-blur-xl border-t lg:border-t-0 lg:border-l border-[#E7E2DA] shadow-[-20px_0_50px_-20px_rgba(20,16,24,0.28)]">
          {onLock && <PointsSeal held={heldPoints(state)} points={state.points} />}
          {requestGreenhouse && <div className={upstairs ? 'house-greenhouse-panel' : undefined}>
            <Greenhouse role="owner" request={requestGreenhouse} active={upstairs} onPlant={setGreenhousePlant}
              view={cameraView.id} onSeat={onSeat} onPlanter={onPlanter} rewards={rewards} dispatch={dispatch}
              chimeButtonRef={chimeButtonRef} onChime={setGreenhouseChime} />
          </div>}
          {!upstairs && <>
          {/* 右侧顶栏：积分 + 音效 + 男朋友控制台 */}
          <header className="flex shrink-0 items-center justify-between gap-1 border-b border-[#EAE4DC] bg-white/60 px-2 py-3.5 sm:px-5">
            <div className="flex min-w-0 flex-wrap items-center gap-x-1 gap-y-1">
              {[
                { id: 'home', label: '手账', icon: Sparkles },
                { id: 'focus', label: '专注', icon: Timer, running: focusEndsAt !== null, paused: focusPaused },
                { id: 'shop', label: '抽卡/阁', icon: ShoppingBag },
                { id: 'wallet', label: '卡册', icon: Ticket, badge: unusedCount },
                ...(onLock ? [
                  { id: 'notes', label: '笔记本', icon: BookOpen, badge: unreadNotes },
                  { id: 'inbox', label: '收件箱', icon: Mail, dot: inboxUnread },
                  { id: 'decor', label: '装扮', icon: Armchair },
                ] : []),
              ].map((tab) => {
                const Icon = tab.icon
                const active = activeTab === tab.id
                return (
                  <button
                    key={tab.id}
                    type="button"
                    aria-current={active ? 'page' : undefined}
                    aria-label={tab.running ? '专注 · 计时中' : tab.paused ? '专注 · 已暂停' : tab.dot ? '收件箱 · 有新信' : undefined}
                    onClick={() => {
                      if (tab.id === 'notes') return openNotebook()
                      if (tab.id === 'inbox') return openInbox()
                      if (tab.id !== 'decor') setDecorPreview(null)
                      setActiveTab(tab.id)
                      if (tab.id === 'shop' || tab.id === 'wallet') setCameraPreset('showcase')
                      else if (tab.id === 'focus') setCameraPreset('desk')
                      else setCameraPreset('overview')
                    }}
                    className={`relative flex shrink-0 items-center gap-1 px-1.5 sm:gap-1.5 ${onLock ? 'sm:px-2' : 'sm:px-3'} py-1.5 rounded-full text-xs font-medium transition cursor-pointer ${
                      active
                        ? 'bg-[#1C1917] text-[#FAF8F5]'
                        : 'text-[#78716C] hover:bg-[#F2EEE8] hover:text-[#1C1917]'
                    }`}
                  >
                    <Icon className={`h-3.5 w-3.5 stroke-[1.7] ${onLock ? 'hidden' : ''}`} />
                    <span>{tab.label}</span>
                    {tab.running && <span className="size-1.5 rounded-full bg-[#C69C6D]" aria-hidden="true" />}
                    {tab.dot && <span className="size-1.5 rounded-full bg-[#8FBDCA]" aria-hidden="true" />}
                    {tab.badge > 0 && (
                      <span className="ml-0.5 min-w-[16px] h-4 px-1 rounded-full bg-[#C69C6D] text-white text-[9px] font-semibold flex items-center justify-center">
                        {tab.badge}
                      </span>
                    )}
                  </button>
                )
              })}
            </div>

            <div className="flex shrink-0 items-center gap-1.5">
              <button
                type="button"
                onClick={() => transact({ type: 'toggleSound' })}
                className="p-2 rounded-full bg-white border border-[#E7E2DA] text-[#78716C] hover:text-[#1C1917] cursor-pointer"
                title={state.soundEnabled ? '关闭音效' : '开启音效'}
              >
                {state.soundEnabled ? <Volume2 className="w-3.5 h-3.5 stroke-[1.6]" /> : <VolumeX className="w-3.5 h-3.5 stroke-[1.6]" />}
              </button>
              <button
                type="button"
                onClick={onLock || (() => setShowAdmin(true))}
                className="p-2 rounded-full bg-white border border-[#E7E2DA] text-[#9C7A54] hover:border-[#C69C6D] cursor-pointer"
                title={onLock ? '锁定书房' : '男朋友专属控制台'}
              >
                <KeyRound className="w-3.5 h-3.5 stroke-[1.6]" />
              </button>
            </div>
          </header>

          {/* 可滚动内容区 */}
          <main ref={panelRef} className="flex-1 overflow-y-auto px-3 sm:px-5 pt-4 sm:pt-5 pb-8 no-scrollbar">
            {activeTab === 'focus' && (
              <FocusTab
                receipt={focusReceipt}
                saveStatus={focusSave}
                onDismiss={() => setFocusReceipt(null)}
                today={today}
                focusStats={state.focusStats}
                earnedToday={state.focusAwards[today] ?? 0}
                session={state.focusSession}
                nowForFocus={focusNow}
                onStart={handleStartFocus}
                onPause={(id) => transact({ type: 'pauseFocus', id })}
                onResume={(id) => transact({ type: 'resumeFocus', id })}
                onCancel={(id) => transact({ type: 'cancelFocus', id })}
              />
            )}
            {gifts.length > 0 && <StudyGifts gifts={gifts} onClaim={dispatch} />}
            {(visitorCup || (visitDetailsOpen && (visitorActive || visitorWaving))) &&
              <section className="mb-4 rounded-2xl border border-[#D5B0A0] bg-[#FFF1E2] p-4 text-[#49332A]">
                {visitorCup ? <>
                  <button type="button" aria-expanded={visitDetailsOpen} onClick={() => setVisitDetailsOpen((open) => !open)}
                    className="flex items-center gap-2 text-sm font-semibold">
                    <Coffee className="size-4" aria-hidden="true" /> 他在桌上留了一个马克杯
                  </button>
                  {visitDetailsOpen && <div className="mt-2 space-y-1.5 pl-6 text-sm">
                    <time dateTime={new Date(visitorCup.leftAt).toISOString()}>{new Intl.DateTimeFormat('zh-CN', {
                      timeZone, month: 'long', day: 'numeric', hour: '2-digit', minute: '2-digit',
                    }).format(visitorCup.leftAt)} 来过</time>
                    {visitorCup.message && <p className="wrap-anywhere">{visitorCup.message}</p>}
                  </div>}
                </> : <p className="text-sm font-semibold">{visitorWaving ? '嗨，我来啦。' : '他正在探望书房。'}</p>}
              </section>}
            {onLock && deskLamp && lampPaper && (
              <section className="mb-4 rounded-2xl border border-[#D5B88F] bg-[#FFF3DE] p-4 text-[#49332A]">
                <button type="button" aria-expanded={paperOpen} onClick={() => setPaperOpen((value) => !value)} className="text-sm font-semibold underline-offset-4 hover:underline">
                  {paperOpen ? '收起台灯下的纸条' : '打开台灯下的纸条'}
                </button>
                {paperOpen && <p className="mt-3 whitespace-pre-wrap wrap-break-word text-sm leading-relaxed">{lampPaper.body}</p>}
              </section>
            )}
            {onLock && activeTab === 'home' && <label className="mb-3 flex w-fit items-center gap-2 rounded-xl border border-[#DFD1C4] px-2.5 py-2 text-xs text-[#574537]">
              <input type="checkbox" checked={visitEffects} onChange={toggleVisitEffects} /> 探望灯光和表情
            </label>}
            {onLock && activeTab === 'home' && <TomorrowGoal goal={tomorrowGoal} dispatch={dispatch} />}
            {onLock && activeTab === 'home' && (
              <div className="mb-4 space-y-2">
                <button type="button" onClick={openNotebook}
                  className="flex w-full items-center justify-between gap-3 rounded-2xl border border-[#E7D8CC] bg-[#FFF8EE] px-4 py-3 text-left text-sm">
                  <span className="flex items-center gap-2 font-semibold text-[#49332A]">
                    <BookOpen className="size-4" aria-hidden="true" />桌上笔记本
                  </span>
                  {unreadNotes > 0 && <span className="text-[#843E3B]">{unreadNotes} 条新留言</span>}
                </button>
                <p className="px-1 text-xs leading-relaxed text-[#71645D]">管理员可查看积分与流水、打卡和任务完成、专注汇总、卡券及红包状态。</p>
              </div>
            )}
            {onLock && activeTab === 'notes' && <StudyNotes role="owner" notes={notes} readThrough={notesReadThrough}
              hasOlderNotes={hasOlderNotes} loadOlderNotes={loadOlderNotes} dispatch={dispatch} timeZone={timeZone} />}
            {onLock && activeTab === 'inbox' && <PointsInbox letters={state.pointsMail ?? []}
              frozen={state.pointsFrozen === true} points={state.points} dispatch={dispatch} />}
            {onLock && activeTab === 'decor' && <StudyDecor frozen={isFullHold(state)} points={availablePoints(state)} decor={state.decor}
              preview={decorPreview} onPreview={previewDecor} dispatch={dispatch} sceneStatus={decorStatus} compensation={rewards?.compensation} />}
            {activeTab === 'home' && (
              <HomeTab
                state={state}
                today={today}
                goodScore={goodScore}
                milkTea={milkTea}
                onOpenShop={openShop}
                onCheckIn={handleCheckIn}
                onToggleDailyTask={handleToggleDailyTask}
                onAddHomework={(text) => transact({ type: 'addHomework', text })}
                onToggleHomework={(item) => transact({ type: 'setHomework', id: item.id, done: !item.done })}
                onDeleteHomework={(id) => transact({ type: 'deleteHomework', id })}
                onJumpToFocus={handleJumpToFocus}
              />
            )}
            {activeTab === 'shop' && rewards && <MoonPuzzle frozen={isFullHold(state)} rewards={rewards} points={availablePoints(state)}
              dispatch={dispatch} openWallet={() => setActiveTab('wallet')} />}
            {activeTab === 'shop' && (
              <ShopTab
                frozen={isFullHold(state)}
                points={availablePoints(state)}
                shopItems={state.shopItems}
                onRedeem={handleRedeem}
                onGachaDraw={handleGachaDraw}
                onGachaReveal={handleGachaReveal}
              />
            )}
            {activeTab === 'wallet' && (
              <WalletTab key={walletVisit.count} initialCouponUid={walletVisit.couponUid}
                coupons={state.coupons} history={state.history} onUseCoupon={handleUseCoupon} />
            )}
          </main>
          </>}
        </aside>

        {welcomeCoupon && <WelcomeCoupon coupon={welcomeCoupon} onClose={() => setWelcomeCoupon(null)} />}

        {/* 全局克制 Toast */}
        {toast && (
          <div role="status" className="fixed top-5 left-1/2 -translate-x-1/2 z-50 pointer-events-none max-w-[calc(100%-1.5rem)] w-max">
            <div className="animate-fade-up bg-[#18161F]/92 text-[#F5EFE6] text-xs font-medium tracking-wide px-5 py-2.5 rounded-full shadow-xl border border-[#C69C6D]/40 text-center">
              {toast}
            </div>
          </div>
        )}

        {/* 男朋友控制台 */}
        {!onLock && showAdmin && <BoyfriendModal
          onClose={() => setShowAdmin(false)}
          adminPin={state.adminPin}
          onAdjustPoints={handleAdminAdjust}
          onAddShopItem={handleAdminAddItem}
        />}
      </div>
    </>
  )
}

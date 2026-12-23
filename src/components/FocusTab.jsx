import React, { useState, useEffect, useRef } from 'react'
import { Play, Pause, Square, Hourglass, Check, ChevronDown } from 'lucide-react'
import { FOCUS_MODES, FOCUS_PRESETS, STARTABLE_FOCUS_MODES, MIN_FOCUS, MAX_FOCUS, FOCUS_TASK_MINUTES } from '../data/presets'
import Modal from './Modal'
import { focusDeadline, focusRemaining, focusReward, isFocusPaused } from '../utils/focusTimer'

export default function FocusTab({ receipt, saveStatus, onDismiss, today, focusStats, earnedToday, session, nowForFocus, onStart, onPause, onResume, onCancel }) {
  const [minutes, setMinutes] = useState(() => STARTABLE_FOCUS_MODES.find(m => m.id === session?.modeId)?.minutes ?? 25)
  const selected = STARTABLE_FOCUS_MODES[minutes - MIN_FOCUS]
  function choose(value) {
    onDismiss()
    setMinutes(Math.min(MAX_FOCUS, Math.max(MIN_FOCUS, value)))
  }
  const cardRef = useRef(null)
  useEffect(() => {
    const card = cardRef.current
    if (window.matchMedia('(max-width: 1023px)').matches && card.getBoundingClientRect().bottom > window.innerHeight) {
      card.scrollIntoView({ block: 'nearest', behavior: 'instant' })
    }
  }, [])
  const [now, setNow] = useState(nowForFocus)
  const [busy, setBusy] = useState(false)
  const [cancelSessionId, setCancelSessionId] = useState(null)
  const activeMode = FOCUS_MODES.find(mode => mode.id === session?.modeId) ?? selected
  const paused = isFocusPaused(session)
  const deadline = focusDeadline(session)
  const isRunning = deadline !== null
  const timeLeft = session
    ? Math.min(activeMode.seconds, Math.ceil(focusRemaining(session, now) / 1000))
    : activeMode.seconds
  const pendingReward = Math.max(0, focusReward(activeMode, session) - earnedToday)
  const todayMinutes = focusStats.todayDate === today ? focusStats.todayMinutes : 0

  useEffect(() => {
    if (deadline === null) return
    const tick = () => setNow(nowForFocus())
    tick()
    const timer = setInterval(tick, 250)
    document.addEventListener('visibilitychange', tick)
    return () => {
      clearInterval(timer)
      document.removeEventListener('visibilitychange', tick)
    }
  }, [deadline, nowForFocus])

  async function run(action) {
    setBusy(true)
    try {
      await action()
    } finally {
      setBusy(false)
    }
  }

  const handleConfirmGiveUp = () => {
    void run(() => onCancel(session.id))
    setCancelSessionId(null)
  }

  const mins = String(Math.floor(timeLeft / 60)).padStart(2, '0')
  const secs = String(timeLeft % 60).padStart(2, '0')
  const saving = isRunning && (timeLeft === 0 || saveStatus)
  const finished = !session && receipt
  const progress = finished || saving ? 1 : (activeMode.seconds - timeLeft) / activeMode.seconds
  const heading = finished
    ? (receipt.demo ? '体验结束了。' : '这一段完成了。歇一下也好。')
    : saving
      ? ({ offline: '离线待保存', retry: '暂未保存，正在重试' }[saveStatus] ?? '保存中…')
      : paused ? '专注已暂停' : isRunning ? '沙漏正在计时' : '留一段时间给自己'

  const radius = 98
  const circumference = 2 * Math.PI * radius
  const dashOffset = circumference * (1 - progress)

  return (
    <div className="mb-4 space-y-3">
      <section ref={cardRef} aria-label="专注计时" className="scroll-mb-3 rounded-[24px] border border-[#E6D7C4] bg-[#FFFDF9] px-4 py-4 text-center text-[#49392D] sm:px-6 sm:py-6">
        <div role="status" aria-atomic="true">
          <h2 className="font-serif-cn text-lg font-semibold">{heading}</h2>
          <p className="mt-1 text-xs text-[#796650]">
            {finished ? (receipt.demo ? '体验不计入手账' : <>已记 {receipt.minutes} 分钟{receipt.delta > 0 && ` · 本次 +${receipt.delta} 积分`}</>)
              : saving ? (saveStatus === 'offline' ? '联网后会自动补记，不用重新计时。' : '时间到了，正在确认记录。')
              : paused ? '重新打开仍会保持暂停' : isRunning ? '重新打开会接上这段计时' : '选好时长，准备好了再开始。'}
          </p>
        </div>
        <div className="relative mx-auto my-3 flex aspect-square w-[clamp(9rem,21dvh,13rem)] max-w-full items-center justify-center rounded-full bg-radial from-[#FFF2DA] to-transparent sm:my-5">
          <svg aria-hidden="true" className="absolute inset-0 size-full -rotate-90" viewBox="0 0 220 220">
            <circle cx="110" cy="110" r={radius} fill="none" stroke="#EDE2D3" strokeWidth="4" />
            <circle cx="110" cy="110" r="91" fill="none" stroke="#D8BC96" strokeWidth="4" strokeDasharray="1 8.53" />
            <circle cx="110" cy="110" r={radius} fill="none" stroke={finished ? '#679389' : '#BD7843'} strokeWidth="4" strokeLinecap="round"
              strokeDasharray={circumference} strokeDashoffset={dashOffset} className="motion-safe:transition-[stroke-dashoffset]" />
          </svg>
          {finished ? <div className="flex flex-col items-center gap-2 text-[#386D62]">
            <Check aria-hidden="true" className="size-8" />
            <span className="text-sm">{receipt.demo ? '体验结束' : '已记入手账'}</span>
          </div> : <div className="flex flex-col items-center gap-1">
            <Hourglass aria-hidden="true" className="size-4 text-[#AB6B3F]" />
            <div role="timer" className="font-serif-display text-[clamp(2rem,4.8dvh,3rem)] leading-tight tabular-nums">{mins}:{secs}</div>
            <span className="text-xs tracking-[0.18em] text-[#805C3D]">{activeMode.label}</span>
          </div>}
        </div>
        {!session ? <>
          <div className="mb-2 flex items-center gap-3">
            <button type="button" aria-label="减少一分钟" disabled={busy || minutes===MIN_FOCUS} onClick={()=>choose(minutes-1)}
              className="size-11 shrink-0 rounded-full border border-[#D4BA95] text-xl disabled:opacity-35">−</button>
            <input type="range" aria-label="专注时长" aria-valuetext={selected.label} min={MIN_FOCUS} max={MAX_FOCUS} step="1"
              value={minutes} disabled={busy} onChange={e=>choose(e.target.valueAsNumber)}
              className="h-10 min-w-0 flex-1 cursor-pointer accent-[#397268]" />
            <button type="button" aria-label="增加一分钟" disabled={busy || minutes===MAX_FOCUS} onClick={()=>choose(minutes+1)}
              className="size-11 shrink-0 rounded-full border border-[#D4BA95] text-xl disabled:opacity-35">+</button>
          </div>
          <div className="grid grid-cols-5 gap-1.5">
            {FOCUS_PRESETS.map(mode =>
              <button key={mode.id} type="button" disabled={busy} aria-pressed={minutes === mode.minutes} aria-label={mode.label}
                onClick={() => choose(mode.minutes)}
                className="min-h-11 cursor-pointer rounded-xl border border-[#EADBC7] text-sm font-medium aria-pressed:border-[#AC6B39] aria-pressed:bg-[#FBE9CD] aria-pressed:text-[#784220]">
                {mode.minutes}<span className="ml-0.5 text-xs">分</span>
              </button>)}
          </div>
          <p className="my-3 text-xs text-[#796650]" aria-live="polite">
            {selected.label} · {pendingReward ? '今日可再得 '+pendingReward+' 分' : '本次累计时长'} · {minutes<FOCUS_TASK_MINUTES?'满 25 分钟可打卡':'完成可打卡'}
          </p>
          <button type="button" disabled={busy} onClick={() => { setNow(nowForFocus()); void run(() => onStart(selected.id)) }}
            className="flex min-h-12 w-full cursor-pointer items-center justify-center gap-2 rounded-xl bg-[#394F4A] text-sm font-semibold text-white hover:bg-[#304640] disabled:opacity-50">
            <Play className="size-4" aria-hidden="true" />
            {finished ? `再开始 ${activeMode.label}` : '开始专注'}
          </button>
        </> : !saving && (
          <div className="grid grid-cols-2 gap-2">
            <button type="button" disabled={busy} onClick={() => {
              setNow(nowForFocus())
              void run(() => paused ? onResume(session.id) : onPause(session.id))
            }} className="flex min-h-12 items-center justify-center gap-2 rounded-xl bg-[#394F4A] px-2 text-sm font-medium text-white disabled:opacity-50">
              {paused ? <Play className="size-3.5" aria-hidden="true" /> : <Pause className="size-3.5" aria-hidden="true" />}
              {paused ? '继续计时' : '暂停计时'}
            </button>
            <button type="button" disabled={busy} onClick={() => setCancelSessionId(session.id)}
              className="flex min-h-12 items-center justify-center gap-2 rounded-xl border border-[#DDCDB8] px-2 text-sm disabled:opacity-50">
              <Square className="size-3.5" aria-hidden="true" />提前结束
            </button>
          </div>
        )}
      </section>
      <details className="group rounded-2xl border border-[#EAE4DC] bg-white px-4 text-sm text-[#645544]">
        <summary className="flex min-h-11 cursor-pointer list-none items-center justify-between">专注记录与积分
          <ChevronDown aria-hidden="true" className="size-4 group-open:rotate-180" />
        </summary>
        <div className="space-y-2 pb-4 text-xs leading-relaxed">
          <p>今日 {todayMinutes} 分钟 · 累计 {focusStats.totalSessions} 次，共 {focusStats.totalMinutes} 分钟</p>
          <p>{FOCUS_PRESETS.map(mode => `${mode.minutes} 分钟 ${focusReward(mode, session)} 分`).join(' · ')}</p>
          <p>自选时长按相邻档位折算。每天按最高档计分，重复专注只补差额，最多 25 分。每次完成都累计时长。</p>
          {!saving && !finished && <p>{activeMode.id === 'demo' ? '仅体验 · 0 积分' : pendingReward ? `完成可获 +${pendingReward} 积分` : '完成后继续累计专注时长'}</p>}
          {!session && <button type="button" disabled={busy} onClick={() => {
            setNow(nowForFocus())
            void run(() => onStart('demo'))
          }} className="min-h-11 cursor-pointer rounded-xl bg-[#F8EFE1] px-4">10 秒体验 · 不计分</button>}
        </div>
      </details>
      {session && !saving && cancelSessionId === session.id && (
        <Modal label="提前结束专注" onClose={() => setCancelSessionId(null)} className="max-w-xs bg-white p-6 text-center">
            <h4 className="font-serif-cn text-lg font-semibold text-[#1C1917] mt-1.5">确定提前结束吗？</h4>
            <p className="text-xs text-[#78716C] mt-2 leading-relaxed">
              提前结束会放弃本次专注记录{pendingReward ? `和 ${pendingReward} 分奖励` : ''}。
            </p>
            <div className="flex gap-2.5 mt-5">
              <button
                type="button"
                onClick={handleConfirmGiveUp}
                className="flex-1 py-2.5 rounded-xl bg-[#F5F1EB] text-[#78716C] text-xs font-medium cursor-pointer"
              >
                放弃本次专注
              </button>
              <button
                type="button"
                onClick={() => setCancelSessionId(null)}
                className="flex-1 py-2.5 rounded-xl bg-[#1C1917] text-[#FAF8F5] text-xs font-medium cursor-pointer"
              >
                返回计时
              </button>
            </div>
        </Modal>
      )}
    </div>
  )
}

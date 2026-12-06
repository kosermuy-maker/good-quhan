import React, { useState, useEffect } from 'react'
import { Play, Pause, Square, Hourglass } from 'lucide-react'
import { FOCUS_MODES } from '../data/presets'
import Modal from './Modal'
import { focusDeadline, focusRemaining, isFocusPaused } from '../utils/focusTimer'

export default function FocusTab({ today, focusStats, earnedToday, session, nowForFocus, onStart, onPause, onResume, onCancel }) {
  const [selectedId, setSelectedId] = useState(session?.modeId ?? 'standard')
  const [now, setNow] = useState(nowForFocus)
  const [busy, setBusy] = useState(false)
  const [cancelSessionId, setCancelSessionId] = useState(null)
  const activeMode = FOCUS_MODES.find((mode) => mode.id === (session?.modeId ?? selectedId)) ?? FOCUS_MODES[1]
  const paused = isFocusPaused(session)
  const deadline = focusDeadline(session)
  const isRunning = deadline !== null
  const timeLeft = session
    ? Math.min(activeMode.seconds, Math.ceil(focusRemaining(session, now) / 1000))
    : activeMode.seconds
  const pendingReward = Math.max(0, activeMode.reward - earnedToday)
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
  const progress = (activeMode.seconds - timeLeft) / activeMode.seconds

  const radius = 98
  const circumference = 2 * Math.PI * radius
  const dashOffset = circumference * (1 - progress)

  return (
    <div className="space-y-5 pb-6">
      <div className="grid grid-cols-2 gap-3">
        <div className="rounded-2xl bg-white border border-[#EAE4DC] p-4">
          <p className="text-[10px] tracking-[0.16em] uppercase text-[#A8A29E]">今日专注</p>
          <p className="font-serif-display text-3xl text-[#1C1917] mt-1 tabular-nums">
            {todayMinutes} <span className="font-sans text-xs text-[#A8A29E]">分钟</span>
          </p>
        </div>
        <div className="rounded-2xl bg-white border border-[#EAE4DC] p-4">
          <p className="text-[10px] tracking-[0.16em] uppercase text-[#A8A29E]">累计完成</p>
          <p className="font-serif-display text-3xl text-[#1C1917] mt-1 tabular-nums">
            {focusStats.totalSessions} <span className="font-sans text-xs text-[#A8A29E]">次</span>
          </p>
        </div>
      </div>

      {/* 精密极简表盘（无2D小人，联动左侧3D书桌沙漏聚焦） */}
      <section className="rounded-[24px] bg-white border border-[#EAE4DC] p-6 text-center">
        <p className="text-[10px] tracking-[0.2em] uppercase text-[#9C7A54]">
          {paused ? '重新打开仍会保持暂停' : isRunning ? '重新打开会接上这段计时' : `今日专注已得 ${earnedToday} / 14 分`}
        </p>
        <h2 className="font-serif-cn text-lg font-semibold text-[#1C1917] mt-1">
          {paused ? '专注已暂停' : isRunning ? '黄铜沙漏流转中' : '静心专注结界'}
        </h2>

        <div className="relative aspect-square w-56 max-w-full mx-auto my-5 flex items-center justify-center">
          <svg className="w-full h-full -rotate-90" viewBox="0 0 220 220">
            <defs>
              <linearGradient id="focus-ring" x2="1" y2="1">
                <stop stopColor="#A56B43" />
                <stop offset="1" stopColor="#E4B18F" />
              </linearGradient>
            </defs>
            <circle cx="110" cy="110" r={radius} fill="none" stroke="#F2EEE8" strokeWidth="3" />
            <circle
              cx="110"
              cy="110"
              r={radius}
              fill="none"
              stroke="url(#focus-ring)"
              strokeWidth="3.5"
              strokeLinecap="round"
              strokeDasharray={circumference}
              strokeDashoffset={dashOffset}
              className="transition-all duration-700 ease-out"
            />
          </svg>

          <div className="absolute inset-0 flex flex-col items-center justify-center">
            <Hourglass
              className={`w-5 h-5 stroke-[1.4] text-[#C69C6D] mb-2 ${isRunning ? 'animate-spin' : ''}`}
              style={{ animationDuration: '6s' }}
            />
            <div role="timer" className="font-serif-display text-5xl tracking-wider text-[#1C1917] tabular-nums">
              {mins}:{secs}
            </div>
            <p className="text-[11px] text-[#A8A29E] mt-2">
              {activeMode.id === 'demo' ? '仅体验 · 0 积分' : pendingReward ? `完成可获 +${pendingReward} 积分` : '完成后继续累计专注时长'}
            </p>
          </div>
        </div>

        <div className="grid grid-cols-4 gap-2 mb-5">
          {FOCUS_MODES.map((m) => {
            const active = activeMode.id === m.id
            return (
              <button
                key={m.id}
                type="button"
                disabled={Boolean(session) || busy}
                aria-pressed={active}
                onClick={() => setSelectedId(m.id)}
                className={`py-2 px-1 rounded-xl border text-center transition cursor-pointer ${
                  active
                    ? 'bg-[#1C1917] text-[#FAF8F5] border-[#1C1917]'
                    : 'bg-[#FAF8F5] text-[#57534E] border-[#EAE4DC] hover:border-[#C69C6D]'
                } ${session ? 'opacity-45 cursor-not-allowed' : ''}`}
              >
                <div className="font-serif-display text-sm font-semibold leading-none">{m.label}</div>
                <div className={`text-[10px] mt-1 ${active ? 'text-[#C69C6D]' : 'text-[#A8A29E]'}`}>
                  {m.reward ? `最多 ${m.reward} 分` : '0 分'}
                </div>
              </button>
            )
          })}
        </div>

        {!session ? (
          <button
            type="button"
            disabled={busy}
            onClick={() => {
              setNow(nowForFocus())
              void run(() => onStart(activeMode.id))
            }}
            className="w-full py-3 rounded-xl bg-[#1C1917] hover:bg-[#292524] text-[#FAF8F5] text-xs font-medium tracking-wide active:scale-[0.985] transition flex items-center justify-center gap-2 cursor-pointer"
          >
            <Play className="w-3.5 h-3.5 stroke-[1.8]" />
            <span>开启专注 · 聚焦书桌台灯</span>
          </button>
        ) : (
          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              disabled={busy || (!paused && timeLeft === 0)}
              onClick={() => {
                setNow(nowForFocus())
                void run(() => paused ? onResume(session.id) : onPause(session.id))
              }}
              className="flex min-h-11 items-center justify-center gap-2 rounded-xl bg-[#1C1917] px-2 text-xs font-medium text-white disabled:opacity-45"
            >
              {paused ? <Play className="size-3.5" aria-hidden="true" /> : <Pause className="size-3.5" aria-hidden="true" />}
              {paused ? '继续计时' : '暂停计时'}
            </button>
            <button
              type="button"
              disabled={busy || (!paused && timeLeft === 0)}
              onClick={() => setCancelSessionId(session.id)}
              className="flex min-h-11 items-center justify-center gap-2 rounded-xl border border-[#E2DBD1] bg-[#FAF8F5] px-2 text-xs font-medium text-[#78716C] hover:text-[#9B4E56] disabled:opacity-45"
            >
              <Square className="size-3.5" aria-hidden="true" />
              提前解除结界
            </button>
          </div>
        )}
      </section>

      {session && cancelSessionId === session.id && (
        <Modal label="提前结束专注" onClose={() => setCancelSessionId(null)} className="max-w-xs bg-white p-6 text-center">
            <h4 className="font-serif-cn text-lg font-semibold text-[#1C1917] mt-1.5">确定要解除封印吗？</h4>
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

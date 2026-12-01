import React, { useState, useEffect } from 'react'
import { Play, Square, Hourglass } from 'lucide-react'
import { FOCUS_MODES } from '../data/presets'
import Modal from './Modal'

export default function FocusTab({ today, focusStats, earnedToday, session, onStart, onCancel }) {
  const [selectedId, setSelectedId] = useState(session?.modeId ?? 'standard')
  const [now, setNow] = useState(Date.now)
  const [cancelSessionId, setCancelSessionId] = useState(null)
  const activeMode = FOCUS_MODES.find((mode) => mode.id === (session?.modeId ?? selectedId))
  const isRunning = !!session
  const timeLeft = isRunning
    ? Math.min(activeMode.seconds, Math.max(0, Math.ceil((session.endsAt - now) / 1000)))
    : activeMode.seconds
  const pendingReward = Math.max(0, activeMode.reward - earnedToday)
  const todayMinutes = focusStats.todayDate === today ? focusStats.todayMinutes : 0

  useEffect(() => {
    if (!isRunning) return
    const tick = () => setNow(Date.now())
    tick()
    const timer = setInterval(tick, 250)
    document.addEventListener('visibilitychange', tick)
    return () => {
      clearInterval(timer)
      document.removeEventListener('visibilitychange', tick)
    }
  }, [isRunning])

  const handleConfirmGiveUp = () => {
    onCancel(session.id)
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
          {isRunning ? '切换页面后继续计时' : `今日专注已得 ${earnedToday} / 14 分`}
        </p>
        <h2 className="font-serif-cn text-lg font-semibold text-[#1C1917] mt-1">
          {isRunning ? '黄铜沙漏流转中' : '静心专注结界'}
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
                disabled={isRunning}
                aria-pressed={active}
                onClick={() => setSelectedId(m.id)}
                className={`py-2 px-1 rounded-xl border text-center transition cursor-pointer ${
                  active
                    ? 'bg-[#1C1917] text-[#FAF8F5] border-[#1C1917]'
                    : 'bg-[#FAF8F5] text-[#57534E] border-[#EAE4DC] hover:border-[#C69C6D]'
                } ${isRunning ? 'opacity-45 cursor-not-allowed' : ''}`}
              >
                <div className="font-serif-display text-sm font-semibold leading-none">{m.label}</div>
                <div className={`text-[10px] mt-1 ${active ? 'text-[#C69C6D]' : 'text-[#A8A29E]'}`}>
                  {m.reward ? `最多 ${m.reward} 分` : '0 分'}
                </div>
              </button>
            )
          })}
        </div>

        {!isRunning ? (
          <button
            type="button"
            onClick={() => {
              setNow(Date.now())
              onStart(activeMode.id)
            }}
            className="w-full py-3 rounded-xl bg-[#1C1917] hover:bg-[#292524] text-[#FAF8F5] text-xs font-medium tracking-wide active:scale-[0.985] transition flex items-center justify-center gap-2 cursor-pointer"
          >
            <Play className="w-3.5 h-3.5 stroke-[1.8]" />
            <span>开启专注 · 聚焦书桌台灯</span>
          </button>
        ) : (
          <button
            type="button"
            onClick={() => setCancelSessionId(session.id)}
            className="w-full py-3 rounded-xl bg-[#FAF8F5] text-[#78716C] border border-[#E2DBD1] hover:border-[#C9828D] hover:text-[#B95D66] text-xs font-medium transition flex items-center justify-center gap-2 cursor-pointer"
          >
            <Square className="w-3.5 h-3.5 stroke-[1.8]" />
            <span>提前解除结界</span>
          </button>
        )}
      </section>

      {isRunning && cancelSessionId === session.id && (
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
                暂时放弃
              </button>
              <button
                type="button"
                onClick={() => setCancelSessionId(null)}
                className="flex-1 py-2.5 rounded-xl bg-[#1C1917] text-[#FAF8F5] text-xs font-medium cursor-pointer"
              >
                继续专注
              </button>
            </div>
        </Modal>
      )}
    </div>
  )
}

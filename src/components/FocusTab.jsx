import React, { useState, useEffect, useRef } from 'react'
import { Play, Square, Hourglass } from 'lucide-react'
import { getTodayStr } from '../utils/storage'

const MODES = [
  { id: 'quick', label: '15 min', title: '轻度热身', minutes: 15, seconds: 15 * 60, reward: 15 },
  { id: 'standard', label: '25 min', title: '标准封印', minutes: 25, seconds: 25 * 60, reward: 25 },
  { id: 'deep', label: '45 min', title: '深度沉浸', minutes: 45, seconds: 45 * 60, reward: 50 },
  { id: 'demo', label: '10 sec', title: '快速体验', minutes: 1, seconds: 10, reward: 5 },
]

export default function FocusTab({ focusStats, onCompleteFocus, onFocusRunningChange }) {
  const [selectedMode, setSelectedMode] = useState(MODES[1])
  const [timeLeft, setTimeLeft] = useState(MODES[1].seconds)
  const [isRunning, setIsRunning] = useState(false)
  const [showGiveUpModal, setShowGiveUpModal] = useState(false)
  const completedRef = useRef(false)

  const today = getTodayStr()
  const todayMinutes = focusStats.todayDate === today ? focusStats.todayMinutes : 0

  useEffect(() => {
    onFocusRunningChange?.(isRunning)
  }, [isRunning, onFocusRunningChange])

  useEffect(() => {
    if (!isRunning) return
    completedRef.current = false
    const timer = setInterval(() => {
      setTimeLeft((prev) => {
        if (prev <= 1) {
          clearInterval(timer)
          setIsRunning(false)
          if (!completedRef.current) {
            completedRef.current = true
            onCompleteFocus(selectedMode.minutes, selectedMode.reward, selectedMode.title)
          }
          return selectedMode.seconds
        }
        return prev - 1
      })
    }, 1000)
    return () => clearInterval(timer)
  }, [isRunning, selectedMode, onCompleteFocus])

  const handleSelectMode = (mode) => {
    if (isRunning) return
    setSelectedMode(mode)
    setTimeLeft(mode.seconds)
  }

  const handleConfirmGiveUp = () => {
    setIsRunning(false)
    setTimeLeft(selectedMode.seconds)
    setShowGiveUpModal(false)
  }

  const mins = String(Math.floor(timeLeft / 60)).padStart(2, '0')
  const secs = String(timeLeft % 60).padStart(2, '0')
  const progress = (selectedMode.seconds - timeLeft) / selectedMode.seconds

  const radius = 98
  const circumference = 2 * Math.PI * radius
  const dashOffset = circumference * (1 - progress)

  return (
    <div className="space-y-5 pb-6">
      <div className="grid grid-cols-2 gap-3">
        <div className="rounded-2xl bg-white border border-[#EAE4DC] p-4">
          <p className="text-[10px] tracking-[0.16em] uppercase text-[#A8A29E]">TODAY FOCUS</p>
          <p className="font-serif-display text-3xl text-[#1C1917] mt-1 tabular-nums">
            {todayMinutes} <span className="font-sans text-xs text-[#A8A29E]">分钟</span>
          </p>
        </div>
        <div className="rounded-2xl bg-white border border-[#EAE4DC] p-4">
          <p className="text-[10px] tracking-[0.16em] uppercase text-[#A8A29E]">SEALED SESSIONS</p>
          <p className="font-serif-display text-3xl text-[#1C1917] mt-1 tabular-nums">
            {focusStats.totalSessions} <span className="font-sans text-xs text-[#A8A29E]">次</span>
          </p>
        </div>
      </div>

      {/* 精密极简表盘（无2D小人，联动左侧3D书桌沙漏聚焦） */}
      <section className="rounded-[24px] bg-white border border-[#EAE4DC] p-6 text-center">
        <p className="text-[10px] tracking-[0.2em] uppercase text-[#9C7A54]">
          {isRunning ? 'HOURGLASS ACTIVE' : 'FOCUS SANCTUARY'}
        </p>
        <h2 className="font-serif-cn text-lg font-semibold text-[#1C1917] mt-1">
          {isRunning ? '黄铜沙漏流转中 · 书桌特写已开启' : '静心专注结界'}
        </h2>

        <div className="relative w-56 h-56 mx-auto my-5 flex items-center justify-center">
          <svg className="w-full h-full -rotate-90" viewBox="0 0 220 220">
            <circle cx="110" cy="110" r={radius} fill="none" stroke="#F2EEE8" strokeWidth="3" />
            <circle
              cx="110"
              cy="110"
              r={radius}
              fill="none"
              stroke="#C69C6D"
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
            <div className="font-serif-display text-5xl tracking-wider text-[#1C1917] tabular-nums">
              {mins}:{secs}
            </div>
            <p className="text-[11px] text-[#A8A29E] mt-2">
              完成即获 +{selectedMode.reward} PTS
            </p>
          </div>
        </div>

        <div className="grid grid-cols-4 gap-2 mb-5">
          {MODES.map((m) => {
            const active = selectedMode.id === m.id
            return (
              <button
                key={m.id}
                type="button"
                disabled={isRunning}
                onClick={() => handleSelectMode(m)}
                className={`py-2 px-1 rounded-xl border text-center transition cursor-pointer ${
                  active
                    ? 'bg-[#1C1917] text-[#FAF8F5] border-[#1C1917]'
                    : 'bg-[#FAF8F5] text-[#57534E] border-[#EAE4DC] hover:border-[#C69C6D]'
                } ${isRunning ? 'opacity-45 cursor-not-allowed' : ''}`}
              >
                <div className="font-serif-display text-sm font-semibold leading-none">{m.label}</div>
                <div className={`text-[10px] mt-1 ${active ? 'text-[#C69C6D]' : 'text-[#A8A29E]'}`}>
                  +{m.reward}
                </div>
              </button>
            )
          })}
        </div>

        {!isRunning ? (
          <button
            type="button"
            onClick={() => setIsRunning(true)}
            className="w-full py-3 rounded-xl bg-[#1C1917] hover:bg-[#292524] text-[#FAF8F5] text-xs font-medium tracking-wide active:scale-[0.985] transition flex items-center justify-center gap-2 cursor-pointer"
          >
            <Play className="w-3.5 h-3.5 stroke-[1.8]" />
            <span>开启专注 · 聚焦书桌台灯</span>
          </button>
        ) : (
          <button
            type="button"
            onClick={() => setShowGiveUpModal(true)}
            className="w-full py-3 rounded-xl bg-[#FAF8F5] text-[#78716C] border border-[#E2DBD1] hover:border-[#C9828D] hover:text-[#B95D66] text-xs font-medium transition flex items-center justify-center gap-2 cursor-pointer"
          >
            <Square className="w-3.5 h-3.5 stroke-[1.8]" />
            <span>提前解除结界</span>
          </button>
        )}
      </section>

      {showGiveUpModal && (
        <div className="fixed inset-0 z-50 bg-[#1C1917]/50 backdrop-blur-xs flex items-center justify-center p-5">
          <div className="bg-white rounded-[24px] p-6 max-w-xs w-full text-center shadow-2xl border border-[#EAE4DC] animate-fade-up">
            <p className="text-[10px] tracking-[0.2em] uppercase text-[#C69C6D]">PAUSE CHECK</p>
            <h4 className="font-serif-cn text-lg font-semibold text-[#1C1917] mt-1.5">确定要解除封印吗？</h4>
            <p className="text-xs text-[#78716C] mt-2 leading-relaxed">
              现在放弃将失去本次 <span className="font-semibold text-[#9C7A54]">+{selectedMode.reward} 积分</span>。再坚持片刻，今晚就能早点休息。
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
                onClick={() => setShowGiveUpModal(false)}
                className="flex-1 py-2.5 rounded-xl bg-[#1C1917] text-[#FAF8F5] text-xs font-medium cursor-pointer"
              >
                继续专注
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}

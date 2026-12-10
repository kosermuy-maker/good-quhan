import { availablePoints, isFullHold } from '../utils/frost'
import React, { useState } from 'react'
import {
  CalendarDays,
  Check,
  Plus,
  Trash2,
  BookOpen,
  Moon,
  Sparkles,
  Coffee,
  Heart,
  Flame,
  ArrowUpRight,
} from 'lucide-react'
import { BEDTIME_CUTOFF, CHECK_IN_POINTS, DEFAULT_DAILY_TASKS, getLevelInfo } from '../data/presets'
import { getStreakCount } from '../utils/storage'
import RewardTarget from './RewardTarget'

const TASK_ICONS = {
  book: BookOpen,
  moon: Moon,
  sparkles: Sparkles,
  coffee: Coffee,
  heart: Heart,
}

export default function HomeTab({
  state,
  today,
  goodScore,
  milkTea,
  onOpenShop,
  onCheckIn,
  onToggleDailyTask,
  onAddHomework,
  onToggleHomework,
  onDeleteHomework,
  onJumpToFocus,
}) {
  const [hwInput, setHwInput] = useState('')
  const [showCalendar, setShowCalendar] = useState(false)

  const checkedInToday = state.checkins.includes(today)
  const streak = getStreakCount(state.checkins, today)
  const completedToday = state.completedDailyTasks[today] || []
  const todayFortune = state.todayFortune[today]?.replace('零点前钻进被窝', `${BEDTIME_CUTOFF}钻进被窝`)

  const evilScore = 100 - goodScore
  const isEvil = goodScore < 40
  const { current: levelInfo, next: nextLevel, progress: levelProgress } = getLevelInfo(state.totalEarned)

  const [year, monthNumber] = today.split('-').map(Number)
  const month = monthNumber - 1
  const firstDayOfWeek = new Date(year, month, 1).getDay()
  const daysInMonth = new Date(year, month + 1, 0).getDate()
  const calendarDays = []
  for (let i = 0; i < firstDayOfWeek; i++) calendarDays.push(null)
  for (let d = 1; d <= daysInMonth; d++) {
    const dateStr = `${year}-${String(month + 1).padStart(2, '0')}-${String(d).padStart(2, '0')}`
    calendarDays.push({
      day: d,
      dateStr,
      checked: state.checkins.includes(dateStr),
      isToday: dateStr === today,
    })
  }

  const handleHwSubmit = async (e) => {
    e.preventDefault()
    if (!hwInput.trim()) return
    if (await onAddHomework(hwInput.trim())) setHwInput('')
  }

  return (
    <div className="space-y-5 pb-6">
      {milkTea && <RewardTarget frozen={isFullHold(state)} points={availablePoints(state)} item={milkTea} onAction={onOpenShop} actionLabel={isFullHold(state) ? '查看奖品' : '去兑换'} />}
      {/* 精简高定状态卡（无2D小人，视觉重心留给3D书房） */}
      <section
        className={`rounded-[24px] p-5 transition-all duration-700 border ${
          isEvil
            ? 'bg-[#18161F] text-[#F5EFE6] border-[#2E293A]'
            : 'bg-white text-[#1C1917] border-[#E7E2DA]'
        }`}
      >
        <div className="flex items-center justify-between text-[10px] tracking-[0.16em] uppercase">
          <span className="text-[#C69C6D]">
            STAGE {levelInfo.roman} · {levelInfo.title}
          </span>
          <span className={`inline-flex items-center gap-1 ${isEvil ? 'text-[#A8A29E]' : 'text-[#78716C]'}`}>
            <Flame className="w-3.5 h-3.5 stroke-[1.6] text-[#C69C6D]" />
            连签 {streak} 日
          </span>
        </div>

        <div className="mt-3 flex items-baseline justify-between">
          <div>
            <h2 className="font-serif-cn text-xl font-semibold tracking-wide">
              {isEvil ? '邪恶驱寒 · 深夜预警' : '乖乖驱寒 · 晨曦净化'}
            </h2>
            <p className={`text-xs mt-1 ${isEvil ? 'text-[#A69EB3]' : 'text-[#78716C]'}`}>
              {isEvil
                ? '完成签到或作业，把左侧书房从暗夜点亮为暖光。'
                : `书房已亮起温柔暖光，今晚记得在${BEDTIME_CUTOFF}入睡。`}
            </p>
          </div>
        </div>

        {/* 乖巧值进度 */}
        <div className={`mt-4 pt-4 border-t ${isEvil ? 'border-white/10' : 'border-[#EFEBE5]'}`}>
          <div className="flex justify-between items-baseline text-xs mb-1.5">
            <span className={isEvil ? 'text-[#E7DFD3]' : 'text-[#44403C]'}>
              今日乖巧值 <span className="font-serif-display text-base ml-1">{goodScore}%</span>
            </span>
            <span className={`text-[11px] ${isEvil ? 'text-[#8C849A]' : 'text-[#A8A29E]'}`}>
              邪恶残余 {evilScore}%
            </span>
          </div>
          <div className={`h-1.5 w-full rounded-full overflow-hidden ${isEvil ? 'bg-white/10' : 'bg-[#F1EDE7]'}`}>
            <div
              className="h-full rounded-full transition-all duration-700 ease-out bg-gradient-to-r from-[#C69C6D] to-[#D4A5A5]"
              style={{ width: `${goodScore}%` }}
            />
          </div>
          {nextLevel && (
            <div className={`flex justify-between mt-2 text-[10px] ${isEvil ? 'text-[#8C849A]' : 'text-[#A8A29E]'}`}>
              <span>距晋升「{nextLevel.title}」</span>
              <span className="tabular-nums">{levelProgress}%</span>
            </div>
          )}
        </div>

        {/* 签到操作 */}
        <div className="mt-4">
          {!checkedInToday ? (
            <button
              type="button"
              onClick={onCheckIn}
              className={`w-full py-3 px-4 rounded-xl text-xs font-medium tracking-wide transition active:scale-[0.985] cursor-pointer ${
                isEvil
                  ? 'bg-[#F5EFE6] text-[#18161F] hover:bg-white'
                  : 'bg-[#1C1917] text-[#FAF8F5] hover:bg-[#292524]'
              }`}
            >
              今日签到 · 领取 +{CHECK_IN_POINTS} 积分
            </button>
          ) : (
            <div
              className={`rounded-xl p-3.5 border text-left ${
                isEvil ? 'bg-white/[0.04] border-white/10' : 'bg-[#FAF8F5] border-[#EAE4DC]'
              }`}
            >
              <div className="flex items-center justify-between">
                <span className="text-xs font-medium flex items-center gap-1.5 text-[#C69C6D]">
                  <Check className="w-3.5 h-3.5 stroke-[2.2]" />
                  今日已完成签到
                </span>
                <button
                  type="button"
                  onClick={() => setShowCalendar((v) => !v)}
                  className={`text-[11px] flex items-center gap-1 cursor-pointer hover:underline ${
                    isEvil ? 'text-[#A69EB3]' : 'text-[#78716C]'
                  }`}
                >
                  <CalendarDays className="w-3.5 h-3.5 stroke-[1.5]" />
                  {showCalendar ? '收起日历' : '本月记录'}
                </button>
              </div>
              {todayFortune && (
                <p className={`font-serif-cn text-xs leading-6 mt-2 ${isEvil ? 'text-[#DDD5C7]' : 'text-[#57534E]'}`}>
                  “{todayFortune}”
                </p>
              )}
            </div>
          )}

          {!checkedInToday && (
            <div className="flex justify-end mt-2">
              <button
                type="button"
                onClick={() => setShowCalendar((v) => !v)}
                className={`text-[11px] flex items-center gap-1 cursor-pointer ${
                  isEvil ? 'text-[#8C849A] hover:text-[#E7DFD3]' : 'text-[#A8A29E] hover:text-[#44403C]'
                }`}
              >
                <CalendarDays className="w-3.5 h-3.5 stroke-[1.5]" />
                {showCalendar ? '收起日历' : '查看本月日历'}
              </button>
            </div>
          )}
        </div>

        {showCalendar && (
          <div
            className={`mt-3 rounded-xl p-3.5 border animate-fade-up ${
              isEvil ? 'bg-[#211E2B] border-white/10' : 'bg-[#FAF8F5] border-[#EAE4DC]'
            }`}
          >
            <div className="flex items-center justify-between mb-2">
              <span className="font-serif-display text-xs tracking-wide">
                {year} / {String(month + 1).padStart(2, '0')}
              </span>
              <span className="text-[10px] text-[#C69C6D]">
                已签 {calendarDays.filter((d) => d?.checked).length} 天
              </span>
            </div>
            <div className="grid grid-cols-7 gap-1 text-center text-[9px] text-[#A8A29E] mb-1.5">
              {['S', 'M', 'T', 'W', 'T', 'F', 'S'].map((w, i) => (
                <div key={`${w}-${i}`}>{w}</div>
              ))}
            </div>
            <div className="grid grid-cols-7 gap-1 text-center">
              {calendarDays.map((item, idx) =>
                item ? (
                  <div
                    key={item.dateStr}
                    className={`h-7 rounded-full flex items-center justify-center text-[11px] tabular-nums ${
                      item.checked
                        ? 'bg-[#C69C6D] text-white font-medium'
                        : item.isToday
                        ? isEvil
                          ? 'ring-1 ring-[#C69C6D] text-[#F5EFE6]'
                          : 'ring-1 ring-[#1C1917] text-[#1C1917] font-medium'
                        : isEvil
                        ? 'text-[#6B647A]'
                        : 'text-[#A8A29E]'
                    }`}
                  >
                    {item.day}
                  </div>
                ) : (
                  <div key={`empty-${idx}`} />
                )
              )}
            </div>
          </div>
        )}
      </section>

      {/* 今日乖巧契约 */}
      <section className="rounded-[24px] bg-white border border-[#EAE4DC] p-4.5">
        <div className="flex items-end justify-between mb-3 px-0.5">
          <div>
            <p className="text-[9px] tracking-[0.18em] uppercase text-[#A8A29E]">DAILY RITUALS</p>
            <h3 className="font-serif-cn text-base font-semibold text-[#1C1917]">今日乖巧契约</h3>
          </div>
          <span className="font-serif-display text-sm text-[#78716C] tabular-nums">
            {completedToday.length} / {DEFAULT_DAILY_TASKS.length}
          </span>
        </div>

        <div className="divide-y divide-[#F2EEE8]">
          {DEFAULT_DAILY_TASKS.map((task) => {
            const done = completedToday.includes(task.id)
            const Icon = TASK_ICONS[task.icon] || Sparkles
            return (
              <button
                key={task.id}
                type="button"
                onClick={task.automatic ? onJumpToFocus : () => onToggleDailyTask(task)}
                aria-pressed={task.automatic ? undefined : done}
                disabled={task.automatic && done}
                className="w-full text-left py-3 first:pt-1 last:pb-1 flex items-center gap-3 group cursor-pointer"
              >
                <div
                  className={`w-8 h-8 rounded-full flex items-center justify-center shrink-0 border transition ${
                    done
                      ? 'bg-[#1C1917] border-[#1C1917] text-[#FAF8F5]'
                      : 'bg-[#FAF8F5] border-[#EAE4DC] text-[#78716C] group-hover:border-[#C69C6D]'
                  }`}
                >
                  {done ? <Check className="w-3.5 h-3.5 stroke-[2.2]" /> : <Icon className="w-3.5 h-3.5 stroke-[1.5]" />}
                </div>

                <div className="flex-1 min-w-0">
                  <span className={`text-xs font-medium block truncate ${done ? 'line-through text-[#A8A29E]' : 'text-[#1C1917]'}`}>
                    {task.title}
                  </span>
                  <span className="text-[11px] text-[#A8A29E] block truncate">{task.desc}</span>
                </div>

                <span className={`font-serif-display text-sm font-semibold tabular-nums shrink-0 ${done ? 'text-[#C69C6D]' : 'text-[#57534E]'}`}>
                  {task.automatic ? (done ? '已完成' : '去专注') : `+${task.points}`}
                </span>
              </button>
            )
          })}
        </div>
      </section>

      {/* 今日作业清零清单（与 3D 书桌上的作业堆实时联动） */}
      <section className="rounded-[24px] bg-white border border-[#EAE4DC] p-4.5">
        <div className="flex items-end justify-between mb-3 px-0.5">
          <div>
            <p className="text-[9px] tracking-[0.18em] uppercase text-[#A8A29E]">DESK SYNC · 书桌联动</p>
            <h3 className="font-serif-cn text-base font-semibold text-[#1C1917]">今日作业清零清单</h3>
          </div>
          <span className="text-[11px] text-[#9C7A54]">联动 3D 书桌</span>
        </div>

        <form onSubmit={handleHwSubmit} className="flex gap-2 mb-3">
          <input
            type="text"
            value={hwInput}
            aria-label="作业名称"
            maxLength={120}
            onChange={(e) => setHwInput(e.target.value)}
            placeholder="记录今晚的作业，完成后书桌会变整齐…"
            className="flex-1 rounded-xl bg-[#FAF8F5] border border-[#EAE4DC] px-3 py-2 text-xs text-[#1C1917] placeholder:text-[#B5AEA6] focus:outline-none focus:border-[#C69C6D]"
          />
          <button
            type="submit"
            className="px-3.5 py-2 rounded-xl bg-[#1C1917] hover:bg-[#292524] text-[#FAF8F5] text-xs font-medium flex items-center gap-1 cursor-pointer shrink-0"
          >
            <Plus className="w-3.5 h-3.5" />
            添加
          </button>
        </form>

        {state.homeworkList.length === 0 ? (
          <div className="text-center py-5 text-xs text-[#A8A29E] bg-[#FAF8F5] rounded-xl border border-dashed border-[#E7E2DA]">
            作业已全部清零，左侧书桌已恢复整洁。
          </div>
        ) : (
          <div className="space-y-1.5">
            {state.homeworkList.map((hw) => (
              <div
                key={hw.id}
                className="flex items-center gap-2.5 py-2 px-3 rounded-xl bg-[#FAF8F5] border border-[#EFEBE5]"
              >
                <button
                  type="button"
                  onClick={() => onToggleHomework(hw)}
                  aria-pressed={hw.done}
                  className="flex items-center gap-2.5 flex-1 text-left cursor-pointer"
                >
                  <span
                    className={`w-4.5 h-4.5 rounded-full border flex items-center justify-center shrink-0 transition ${
                      hw.done ? 'bg-[#C69C6D] border-[#C69C6D] text-white' : 'border-[#D6CFC7] bg-white'
                    }`}
                  >
                    {hw.done && <Check className="w-2.5 h-2.5 stroke-[2.5]" />}
                  </span>
                  <span className={`text-xs ${hw.done ? 'line-through text-[#A8A29E]' : 'text-[#292524]'}`}>
                    {hw.text}
                  </span>
                </button>
                <button
                  type="button"
                  onClick={() => onDeleteHomework(hw.id)}
                  aria-label={`删除作业：${hw.text}`}
                  className="p-1 text-[#C4BCB4] hover:text-[#B95D66] cursor-pointer"
                >
                  <Trash2 className="w-3.5 h-3.5 stroke-[1.6]" />
                </button>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* 自首收心条 */}
      <div className="rounded-2xl bg-[#F5F1EB] border border-[#E7E2DA] px-4 py-3 flex items-center justify-between gap-3">
        <div>
          <p className="text-xs font-medium text-[#292524]">不小心摸鱼了？</p>
          <p className="text-[11px] text-[#78716C]">诚实自首不扣分，立刻收心重新开始。</p>
        </div>
        <button
          type="button"
          onClick={onJumpToFocus}
          className="px-3 py-1.5 rounded-xl bg-white border border-[#E2DBD1] text-xs font-medium text-[#1C1917] hover:border-[#C69C6D] transition flex items-center gap-1 shrink-0 cursor-pointer"
        >
          诚实自首
          <ArrowUpRight className="w-3.5 h-3.5 stroke-[1.5]" />
        </button>
      </div>
    </div>
  )
}

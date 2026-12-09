import { ArrowUpRight, CupSoda } from 'lucide-react'
import { DAILY_POINTS_TARGET } from '../data/presets'
import { getRewardProgress } from '../utils/journal'

export default function RewardTarget({ frozen, points, item, onAction, actionLabel, disabled = false }) {
  const { missing, percent } = getRewardProgress(points, item)

  return (
    <section className="reward-target" data-ready={missing === 0} aria-label="奶茶券兑换进度">
      <div className="flex items-center gap-3">
        <div className="reward-target-icon" aria-hidden="true"><CupSoda className="size-5" /></div>
        <div className="min-w-0 flex-1">
          <h2 className="font-serif-cn text-base font-semibold text-[#312013]">奶茶券进度</h2>
          <p className="mt-0.5 text-xs text-[#745840]">
            {missing ? `还差 ${missing} 分 · 按每日 ${DAILY_POINTS_TARGET} 分，约 ${Math.ceil(missing / DAILY_POINTS_TARGET)} 天` : frozen ? '积分已攒够，解冻后可兑换' : '积分已攒够，可以兑换了'}
          </p>
        </div>
        <span className="whitespace-nowrap text-sm font-semibold tabular-nums text-[#60452D]">
          {Math.min(points, item.cost)} / {item.cost}
        </span>
      </div>
      <div
        role="progressbar"
        aria-label="奶茶券所需积分"
        aria-valuemin={0}
        aria-valuemax={item.cost}
        aria-valuenow={Math.min(points, item.cost)}
        className="reward-target-track"
      >
        <div style={{ width: `${percent}%` }} />
      </div>
      <div className="mt-3 flex items-center justify-between gap-2">
        <span className="text-xs text-[#745840]">{frozen ? '冰封余额' : '可用积分'} <strong className="tabular-nums">{points}</strong></span>
        <button
          type="button"
          onClick={onAction}
          disabled={disabled}
          className="inline-flex items-center gap-1.5 rounded-full bg-[#3D291B] px-3 py-2 text-xs font-medium text-[#FFFAF2] transition hover:bg-[#654428] disabled:opacity-60 disabled:cursor-default"
        >
          {actionLabel}
          {!disabled && <ArrowUpRight className="size-3.5" aria-hidden="true" />}
        </button>
      </div>
    </section>
  )
}

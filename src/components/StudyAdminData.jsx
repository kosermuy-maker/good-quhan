import { GAME_FUND_GAMES } from '../data/presets'
import { DEFAULT_DAILY_TASKS } from '../data/presets'
import { canUseCoupon } from '../utils/journal'
import { giftPoints } from '../utils/giftPoints'

const taskTitles = new Map(DEFAULT_DAILY_TASKS.map((task) => [task.id, task.title]))

function Section({ title, children }) {
  return (
    <section className="space-y-3 rounded-2xl border border-[#E7D8CC] bg-white/80 p-5">
      <h3 className="font-serif-cn text-lg font-semibold">{title}</h3>
      {children}
    </section>
  )
}

function List({ items, empty, render }) {
  return items.length
    ? <ul className="divide-y divide-[#E9DFD5]">{items.map(render)}</ul>
    : <p className="text-sm text-[#71645D]">{empty}</p>
}

export default function StudyAdminData({ snapshot, timeZone }) {
  const { state, gifts } = snapshot
  const { checkins, completedDailyTasks, focusStats, history, coupons } = state
  if (!Array.isArray(checkins?.recent) || !Array.isArray(completedDailyTasks)) {
    return <p role="status" className="text-sm text-[#71645D]">书房数据暂不可用，请稍后再试。</p>
  }
  const formatter = new Intl.DateTimeFormat('zh-CN', {
    timeZone, year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit',
  })
  const giftStatus = (gift) => gift.amount === null ? `待领取 · ${giftPoints(gift)}` : `已领 ${gift.amount} 分`

  return (
    <section className="space-y-4" aria-label="书房数据">
      <h2 className="font-serif-cn text-xl font-semibold">书房数据</h2>
      <Section title="积分流水">
        <p className="text-sm">当前余额 {state.points} 分</p>
        <List items={history} empty="暂无积分变动。" render={(entry) => (
          <li key={entry.id} className="flex justify-between gap-3 py-2 text-sm">
            <div className="min-w-0 wrap-break-word">
              <p>{entry.reason}</p>
              <p className="text-xs text-[#71645D]">{entry.timestamp ? formatter.format(entry.timestamp) : entry.time || '时间未记录'}</p>
            </div>
            <span className="shrink-0 font-medium">{entry.delta > 0 ? '+' : ''}{entry.delta} 分</span>
          </li>
        )} />
      </Section>
      <Section title="打卡与任务">
        <p className="text-sm">累计打卡 {checkins.total} 天</p>
        {checkins.recent.length > 0
          ? <p className="text-sm text-[#71645D]">最近打卡 {checkins.recent.join('、')}</p>
          : <p className="text-sm text-[#71645D]">暂无打卡记录。</p>}
        <List items={completedDailyTasks} empty="暂无完成任务。" render={([date, tasks]) => (
          <li key={date} className="py-2 text-sm">
            <time dateTime={date} className="text-xs text-[#71645D]">{date}</time>
            <p>{tasks.map((id) => taskTitles.get(id) ?? '旧版任务').join('、')}</p>
          </li>
        )} />
      </Section>
      <Section title="专注汇总">
        {focusStats.totalSessions > 0
          ? <>
            <p className="text-sm">累计 {focusStats.totalSessions} 次 · {focusStats.totalMinutes} 分钟</p>
            {focusStats.todayDate && <p className="text-sm text-[#71645D]">最近记录 {focusStats.todayDate} · {focusStats.todayMinutes} 分钟</p>}
          </>
          : <p className="text-sm text-[#71645D]">暂无正式专注记录。</p>}
        <p className="text-xs text-[#71645D]">书房只保存汇总时长和次数。</p>
      </Section>
      <Section title="卡券">
        <p className="text-sm">共 {coupons.length} 张 · {coupons.filter(canUseCoupon).length} 张可用</p>
        <List items={coupons.slice(0, 12)} empty="暂无卡券。" render={(coupon) => (
          <li key={coupon.uid} className="flex items-start justify-between gap-3 py-2 text-sm">
            <div className="min-w-0 wrap-break-word">
              <p>{coupon.name}</p>
              <p className="text-xs text-[#71645D]">{coupon.obtainedAt ? `获得于 ${coupon.obtainedAt}` : '获得时间未记录'}</p>
              {coupon.usedAt && <p className="text-xs text-[#71645D]">核销于 {coupon.usedAt}{coupon.game && ` · ${GAME_FUND_GAMES[coupon.game]}`}</p>}
            </div>
            <span className="shrink-0">{coupon.used ? '已用' : coupon.frozen ? '暂时封存' : canUseCoupon(coupon) ? '可用' : '收藏'}</span>
          </li>
        )} />
      </Section>
      <Section title="红包">
        <List items={gifts.slice(0, 12)} empty="暂无红包。" render={(gift) => (
          <li key={gift.id} className="flex items-start justify-between gap-3 py-2 text-sm">
            <div className="min-w-0 wrap-break-word">
              <p>{gift.message}</p>
              <p className="text-xs text-[#71645D]">发于 {formatter.format(gift.sentAt)}</p>
              {gift.claimedAt && <p className="text-xs text-[#71645D]">领于 {formatter.format(gift.claimedAt)}</p>}
            </div>
            <span className="shrink-0">{giftStatus(gift)}</span>
          </li>
        )} />
      </Section>
    </section>
  )
}

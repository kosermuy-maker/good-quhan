import { useRef, useState } from 'react'
import { MOON_CARD_DAYS, MOON_DRAW_COST } from '../data/roomRewards'

export default function MoonPuzzle({ frozen, rewards, points, dispatch, openWallet, bloomGift }) {
  const [busy, setBusy] = useState(false)
  const [notice, setNotice] = useState('')
  const [confirm, setConfirm] = useState(false)
  const retry = useRef(null)
  const inFlight = useRef(false)
  const giftMode = bloomGift !== undefined

  async function draw(allowPoints) {
    if (inFlight.current || (allowPoints && frozen && !rewards.free)) return
    inFlight.current = true
    setBusy(true)
    const action = giftMode ? { type: 'drawBloomMoon' } : { type: 'drawMoon', allowPoints }
    const requestId = retry.current?.allowPoints === allowPoints ? retry.current.requestId : crypto.randomUUID()
    retry.current = { allowPoints, requestId }
    const result = await dispatch(action, requestId)
    inFlight.current = false
    setBusy(false)
    if (result.status !== 0) retry.current = null
    setConfirm(false)
    if (result.error) {
      setNotice(result.error)
      return
    }
    const source = giftMode ? '，已使用花开礼物' : result.moonCost ? `，已用 ${result.moonCost} 分` : '，已用 1 张免费券'
    setNotice(`拼到了 ${result.moonDays} 天${source}。${result.moonCouponIssued ? ' 完整月卡兑换券已放进卡册。' : ''}`)
  }

  return (
    <section className={giftMode ? 'greenhouse-moon-puzzle' : 'space-y-3 rounded-2xl border border-[#D8C6AF] bg-[#F6EFE7] p-4 text-[#463428]'}>
      {giftMode ? <h4>刀剑乱舞 · 月卡拼图</h4> : <h2 className="font-serif-cn text-lg font-semibold">刀剑乱舞 · 月卡拼图</h2>}
      <p className="text-sm">进度 {rewards.days} / {MOON_CARD_DAYS} 天{!giftMode && ` · 免费券 ${rewards.free} / 2 张`}</p>
      <progress aria-label="月卡拼图进度" value={rewards.days} max={MOON_CARD_DAYS} className="h-2 w-full accent-[#85704C]" />
      {giftMode ? <button type="button" className="greenhouse-primary" disabled={busy || bloomGift !== 'ready'}
        onClick={() => draw(false)}>{bloomGift === 'used' ? '花开礼物已使用' : '使用花开礼物免费拼一次'}</button> : <>
        <p className="text-xs leading-relaxed">每抽获得 3 天（50%）、5 天（35%）或 8 天（15%）。首抽赠券，之后每周补一张，最多攒两张。每满 30 天可凭卡册礼券兑换，多出的天数继续保留。</p>
        <div className="flex flex-wrap gap-2">
          <button type="button" disabled={busy || (!rewards.free && (frozen || points < MOON_DRAW_COST))}
            className="min-h-10 rounded-lg bg-[#574231] px-3 text-sm text-white disabled:opacity-50"
            onClick={() => rewards.free ? draw(false) : setConfirm(true)}>
            {rewards.free ? '使用免费券拼一次' : frozen ? '积分已冻结' : `用 ${MOON_DRAW_COST} 积分拼一次`}
          </button>
          <button type="button" className="min-h-10 rounded-lg border border-[#BCA68E] px-3 text-sm" onClick={openWallet}>查看卡册</button>
        </div>
        {confirm && !frozen && !rewards.free && <div className="flex flex-wrap items-center gap-2 text-sm">
          <span>确认使用 {MOON_DRAW_COST} 分？</span>
          <button type="button" className="min-h-9 rounded-lg bg-[#574231] px-3 text-white" disabled={busy}
            onClick={() => draw(true)}>确认用积分</button>
          <button type="button" className="min-h-9 px-2 underline" onClick={() => setConfirm(false)}>取消</button>
        </div>}
      </>}
      <p className="text-sm" role="status">{notice}</p>
    </section>
  )
}

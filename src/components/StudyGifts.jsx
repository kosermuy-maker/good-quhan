import { Gift } from 'lucide-react'
import { useState } from 'react'
import { giftPoints } from '../utils/giftPoints'

export default function StudyGifts({ gifts, onClaim }) {
  const [claiming, setClaiming] = useState(null)
  const [notice, setNotice] = useState('')
  const pending = gifts.filter((gift) => gift.amount === null)

  async function claim(id) {
    if (claiming) return
    setClaiming(id)
    const result = await onClaim({ type: 'claimGift', id })
    setNotice(result.error || `收到 ${result.amount} 积分`)
    setClaiming(null)
  }

  return (
    <details className="mb-4 rounded-2xl border border-[#E9CCC2] bg-[#FFF6F0] px-4 py-3">
      <summary className="cursor-pointer text-sm font-semibold text-[#843E3B]">
        <Gift className="mr-2 inline size-4" aria-hidden="true" />
        {pending.length ? `积分红包 · ${pending.length} 个待领取` : '积分红包'}
      </summary>
      <p role="status" className="mt-2 text-sm text-[#843E3B]">{notice}</p>
      <ul className="mt-2 space-y-2">
        {gifts.map((gift) => (
          <li key={gift.id} className="flex items-center justify-between gap-3 border-t border-[#E9CCC2] py-2 text-sm">
            <span className="min-w-0 wrap-break-word">{gift.message}</span>
            {gift.amount === null
              ? <button type="button" disabled={Boolean(claiming)} onClick={() => claim(gift.id)}
                className="shrink-0 rounded-lg bg-[#843E3B] px-3 py-2 text-white disabled:opacity-50">
                拆开红包 · {giftPoints(gift)}
              </button>
              : <span className="shrink-0 text-[#843E3B]">已领 {gift.amount} 分</span>}
          </li>
        ))}
      </ul>
    </details>
  )
}

import { useRef, useState } from 'react'
import { Armchair, Check, Eye, RotateCcw } from 'lucide-react'
import { DECOR_ITEMS, DECOR_SLOTS, ownsDecor } from '../data/decor'

const button = 'inline-flex min-h-9 items-center justify-center gap-1.5 rounded-lg px-2.5 py-1.5 text-sm disabled:opacity-50'

export default function StudyDecor({ frozen, points, decor, preview, onPreview, dispatch, sceneStatus, compensation }) {
  const [pending, setPending] = useState(false)
  const [feedback, setFeedback] = useState('')
  const [ownedOnly, setOwnedOnly] = useState(false)
  const retry = useRef(null)
  const selected = DECOR_ITEMS.find(({ id }) => id === preview)
  const items = DECOR_ITEMS.filter((item) => ownsDecor(decor, item) || (!ownedOnly && !item.limited))

  async function update(action, message) {
    if (pending) return
    const key = JSON.stringify(action)
    const requestId = retry.current?.key === key ? retry.current.requestId : crypto.randomUUID()
    retry.current = { key, requestId }
    setPending(true)
    const result = await dispatch(action, requestId)
    setPending(false)
    setFeedback(result.error || message)
    if (!result.error) {
      retry.current = null
      if (action.type === 'equipDecor' && (action.id === preview || selected?.slot === action.slot)) onPreview(null)
    }
  }

  return (
    <section className="space-y-4 rounded-2xl border border-[#E7D8CC] bg-[#FFF8EE] p-4 text-[#49332A]">
      <header className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="flex items-center gap-2 font-serif-cn text-lg font-semibold"><Armchair className="size-5" aria-hidden="true" /> 房间装扮</h2>
        <span className="rounded-full border border-[#E0CDB4] px-2.5 py-1 text-xs">{frozen ? '冰封余额' : '可用'} {points} 分</span>
      </header>
      <div className="flex flex-wrap items-center justify-between gap-2 border-y border-[#E8D7C3] py-2">
        <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={ownedOnly}
          onChange={(event) => setOwnedOnly(event.target.checked)} /> 只看已拥有</label>
      </div>
      {selected && sceneStatus !== 'error' && <p className="text-sm" role="status">
        {sceneStatus === 'ready' ? `试摆中 · ${selected.name}` : `正在加载 · ${selected.name}`}
      </p>}
      {sceneStatus === 'error' && <p role="status" className="text-sm text-[#843E3B]">3D 装扮暂不可预览，刷新页面后可重试。</p>}
      {feedback && <p role="status" className="text-sm text-[#754532]">{feedback}</p>}
      <ul className="space-y-3">
        {items.map((item) => {
          const owned = ownsDecor(decor, item)
          const equipped = decor?.equipped?.[item.slot] === item.id
          return (
            <li key={item.id} className={`rounded-xl border bg-white/65 p-3 ${preview === item.id ? 'border-[#A77653]' : 'border-[#E6D7C9]'}`}>
              <div className="flex items-start gap-2.5">
                <span className="mt-1 size-3.5 shrink-0 rounded-full ring-1 ring-black/10" style={{ backgroundColor: item.color }} aria-hidden="true" />
                <div className="min-w-0 flex-1">
                  <h3 className="font-serif-cn font-semibold">{item.name}</h3>
                  <p className="mt-0.5 text-xs leading-relaxed text-[#735D51]">{DECOR_SLOTS[item.slot]} · {item.detail}</p>
                </div>
                <span className="shrink-0 text-xs text-[#735D51]">{equipped ? '已摆放' : item.id === compensation ? '书房赠礼' : item.cost === 0 ? '赠送' : owned ? '已拥有' : `${item.cost} 分`}</span>
              </div>
              <div className="mt-2 flex flex-wrap gap-2">
                <button type="button" aria-label={`3D 试摆 ${item.name}`} aria-pressed={preview === item.id}
                  disabled={sceneStatus === 'error'} className={button + ' border border-[#DBC4AD]'}
                  onClick={() => onPreview(item.id, item.slot)}>
                  <Eye className="size-3.5" aria-hidden="true" /> 3D 试摆
                </button>
                {owned ? (
                  <button type="button" aria-label={`${equipped ? '收起' : '摆放'} ${item.name}`}
                    className={button + ' bg-[#664B3B] text-white'} disabled={pending}
                    onClick={() => update({ type: 'equipDecor', slot: item.slot, id: equipped ? null : item.id },
                      equipped ? `已收起「${item.name}」。` : `已摆放「${item.name}」。`)}>
                    {equipped ? <RotateCcw className="size-3.5" aria-hidden="true" /> : <Check className="size-3.5" aria-hidden="true" />}
                    {equipped ? '收起' : '摆放'}
                  </button>
                ) : (
                  <button type="button" aria-label={`购买 ${item.name}`} className={button + ' bg-[#664B3B] text-white'}
                    disabled={frozen || pending || points < item.cost}
                    onClick={() => update({ type: 'buyDecor', id: item.id }, `已购入「${item.name}」，可以摆放了。`)}>
                    {frozen ? '积分已冻结' : points < item.cost ? `还差 ${item.cost - points} 分` : `购买 · ${item.cost} 分`}
                  </button>
                )}
              </div>
            </li>
          )
        })}
      </ul>
    </section>
  )
}

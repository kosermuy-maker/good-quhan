import { useState } from 'react'
import { giftPoints } from '../utils/giftPoints'
import StudyNotes from './StudyNotes'
import StudyAdminData from './StudyAdminData'
import StudyVisit from './StudyVisit'

const field = 'w-full rounded-xl border border-[#DFCEB8] bg-white px-3 py-2'
const button = 'rounded-xl bg-[#40332D] px-4 py-2.5 text-white disabled:opacity-50'
const card = 'space-y-3 rounded-2xl border border-[#E7D8CC] bg-white/70 p-5'

const tabs = [['controls', '积分与礼券'], ['mail', '晚安信'], ['notes', '笔记本'], ['data', '书房数据']]

export default function StudyAdmin({ snapshot, dispatch, onLock, timeZone, loadOlderNotes, onNotebookView, requestVisit, requestGreenhouse }) {
  const [tab, setTab] = useState('controls')
  const [visiting, setVisiting] = useState(false)
  const [mode, setMode] = useState('fixed')
  const [busy, setBusy] = useState(false)
  const [feedback, setFeedback] = useState('')
  const [goodnight, setGoodnight] = useState('')

  async function submit(event, makeAction, success, onSuccess) {
    event.preventDefault()
    if (busy) return
    const form = event.currentTarget
    const data = new FormData(form, event.nativeEvent.submitter)
    setBusy(true)
    const result = await dispatch(makeAction(data))
    setFeedback(result.error || success)
    if (!result.error) onSuccess?.()
    setBusy(false)
  }

  if (visiting) return <StudyVisit requestVisit={requestVisit} requestGreenhouse={requestGreenhouse} timeZone={timeZone}
    onBack={() => { setVisiting(false); onNotebookView(tab === 'notes') }} />

  return (
    <main className="min-h-dvh bg-[#FAF4EB] px-4 py-8 text-[#30241F]">
      <div className="mx-auto max-w-lg space-y-4">
        <header className="flex items-center justify-between gap-4">
          <div>
            <h1 className="font-serif-cn text-2xl font-semibold">书房后台</h1>
            <p className="mt-1 text-sm" aria-live="polite">书房余额 {snapshot.state.points} 分</p>
          </div>
          <button type="button" className="rounded-lg border border-[#DFCEB8] px-3 py-2 text-sm" onClick={onLock}>锁定后台</button>
        </header>
        <button type="button" className="w-full rounded-xl bg-[#624338] px-4 py-3 text-left font-serif-cn text-base font-semibold text-[#FFF4E5]"
          onClick={() => { onNotebookView(false); setVisiting(true) }}>去她书房看看</button>
        <nav aria-label="后台栏目" className="grid grid-cols-4 gap-1 rounded-xl border border-[#E7D8CC] bg-[#F6EBDF] p-1">
          {tabs.map(([id, label]) => (
            <button key={id} type="button" aria-pressed={tab === id} onClick={() => { setTab(id); setFeedback(''); onNotebookView(id === 'notes') }}
              className={`rounded-lg px-2 py-2 text-sm ${tab === id ? 'bg-white font-semibold text-[#40332D]' : 'text-[#71645D]'}`}>
              {label}
              {id === 'notes' && snapshot.unreadNotes > 0 && <span className="ml-1 rounded-full bg-[#734934] px-1.5 py-0.5 text-xs text-white">{snapshot.unreadNotes}</span>}
            </button>
          ))}
        </nav>
        {tab === 'notes' && <StudyNotes role="admin" notes={snapshot.notes ?? []} readThrough={snapshot.notesReadThrough}
          hasOlderNotes={snapshot.hasOlderNotes} loadOlderNotes={loadOlderNotes} dispatch={dispatch} timeZone={timeZone} />}
        {tab === 'data' && <StudyAdminData snapshot={snapshot} timeZone={timeZone} />}
        {tab === 'mail' && <form className={card} onSubmit={(event) => submit(event, () => ({
          type: 'sendGoodnightMail', note: goodnight.trim(),
        }), '晚安信已投到小屋收件箱。', () => setGoodnight(''))}>
          <h2 className="font-serif-cn text-lg font-semibold">不用回的晚安信</h2>
          <p className="text-sm leading-relaxed text-[#695C54]">她想拆的时候再拆。不弹窗、不用回复，也不会改变积分。</p>
          <label className="block text-sm">想写的话
            <textarea className={field} rows={4} maxLength={240} required
              value={goodnight} onChange={(event) => setGoodnight(event.target.value)}
              placeholder="做完就早点睡，明天再慢慢来。" />
          </label>
          <button type="submit" className={button} disabled={busy || !goodnight.trim()}>投递晚安信</button>
          <p role="status" className="text-sm text-[#843E3B]">{feedback}</p>
        </form>}
        {tab === 'controls' && (
          <>
            <p role="status" className="text-sm text-[#843E3B]">{feedback}</p>
            <form className={card} key={String(snapshot.state.pointsFrozen)} onSubmit={(event) => submit(event, (data) => ({
              type: 'setPointsFrozen', frozen: !snapshot.state.pointsFrozen, note: String(data.get('pointsNote') ?? '').trim(),
            }), snapshot.state.pointsFrozen ? '积分已解冻，回执已投到小屋。' : '积分已冻结，支票已投到小屋。')}>
              <h2 className="font-serif-cn text-lg font-semibold">积分冰封</h2>
              <p className="text-sm">{snapshot.state.pointsFrozen ? '❄ 积分已冻结' : '积分可正常使用'} · 余额 {snapshot.state.points} 分</p>
              <p className="text-xs leading-relaxed text-[#695C54]">只暂停花积分。专注、攒分、已得礼券和免费抽取照常；解冻不会重置余额。</p>
              <label className="block text-sm">附张纸条（选填，会放进她的收件箱）
                <textarea name="pointsNote" maxLength={120} rows={2} className={field}
                  placeholder={snapshot.state.pointsFrozen ? '今天是什么让你动容了？' : '想随支票留句什么？'} />
              </label>
              <button type="submit" className={button} disabled={busy}>{snapshot.state.pointsFrozen ? '解冻积分' : '冻结积分'}</button>
            </form>
            <form className={card} onSubmit={(event) => submit(event, (data) => ({
              type: 'adjustPoints', delta: Number(data.get('points')) * Number(data.get('direction')), reason: data.get('reason'),
            }), '积分已调整。')}>
              <h2 className="font-serif-cn text-lg font-semibold">调整积分</h2>
              <label className="block text-sm">调整分数
                <input className={field} type="number" name="points" inputMode="numeric" min="1" max="10000" required />
              </label>
              <label className="block text-sm">调整原因<input className={field} name="reason" maxLength={120} required /></label>
              <div className="flex gap-2">
                <button className={button} name="direction" value="1" disabled={busy}>加分</button>
                <button className={button} name="direction" value="-1" disabled={busy}>扣分</button>
              </div>
            </form>
            <form className={card} onSubmit={(event) => submit(event, (data) => ({
              type: 'sendGift', min: Number(data.get('minimum')),
              max: Number(data.get(mode === 'random' ? 'maximum' : 'minimum')), message: data.get('message'),
            }), '红包已发出。')}>
              <h2 className="font-serif-cn text-lg font-semibold">发积分红包</h2>
              <label className="block text-sm">红包类型
                <select className={field} value={mode} onChange={(event) => setMode(event.target.value)}>
                  <option value="fixed">固定积分</option>
                  <option value="random">随机积分</option>
                </select>
              </label>
              <label className="block text-sm">{mode === 'fixed' ? '红包积分' : '最低积分'}
                <input className={field} type="number" name="minimum" inputMode="numeric" min="1" max="10000" required />
              </label>
              {mode === 'random' && <label className="block text-sm">最高积分
                <input className={field} type="number" name="maximum" inputMode="numeric" min="1" max="10000" required />
              </label>}
              <label className="block text-sm">祝福<input className={field} name="message" maxLength={120} required /></label>
              <button className={button} disabled={busy}>发红包</button>
              {snapshot.gifts.length > 0 && <ul className="space-y-2 text-sm">
                {snapshot.gifts.map((gift) => (
                  <li key={gift.id} className="flex justify-between gap-2 border-t border-[#E7D8CC] pt-2">
                    <span className="min-w-0 wrap-break-word">{gift.message}</span>
                    <span className="shrink-0">{gift.amount === null ? `待领取 · ${giftPoints(gift)}` : `已领 ${gift.amount} 分`}</span>
                  </li>
                ))}
              </ul>}
            </form>
            <form className={card} onSubmit={(event) => submit(event, (data) => ({
              type: 'addShopItem', item: { name: data.get('name'), subtitle: data.get('subtitle'), cost: Number(data.get('cost')) },
            }), '定制礼券已上架。')}>
              <h2 className="font-serif-cn text-lg font-semibold">定制礼券</h2>
              <label className="block text-sm">礼券名称<input className={field} name="name" maxLength={60} required /></label>
              <label className="block text-sm">礼券说明<input className={field} name="subtitle" maxLength={120} required /></label>
              <label className="block text-sm">兑换积分
                <input className={field} type="number" name="cost" min="1" max="10000" required />
              </label>
              <button className={button} disabled={busy}>上架礼券</button>
            </form>
          </>
        )}
      </div>
    </main>
  )
}

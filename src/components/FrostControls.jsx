import { useState } from 'react'
import Modal from './Modal'
import { GAME_FUND_GAMES, GAME_FUND_ITEM_ID } from '../data/presets'
import { availablePoints, heldPoints, ownVoucher } from '../utils/frost'
const field = 'w-full rounded-xl border border-[#DFCEB8] bg-white px-3 py-2'
const button = 'rounded-xl bg-[#40332D] px-4 py-2.5 text-white disabled:opacity-50'
const card = 'space-y-3 rounded-2xl border border-[#E7D8CC] bg-white/70 p-5'
export default function FrostControls({ state, submit, busy }) {
  const [mode, setMode] = useState('freeze')
  const [input, setInput] = useState('')
  const [confirmId, setConfirmId] = useState(null)
  const [game, setGame] = useState('')
  const target = state.coupons.find(c => c.uid === confirmId)
  const needsGame = target?.itemId === GAME_FUND_ITEM_ID
  const available = availablePoints(state), held = heldPoints(state)
  const limit = mode === 'freeze' ? available : held
  const amount = Number(input)
  const valid = Number.isSafeInteger(amount) && amount > 0 && amount <= limit
  const delta = mode === 'freeze' ? amount : -amount
  const vouchers = state.coupons.filter(ownVoucher)
  return <>
    <form className={card} onSubmit={e => submit(e, data => ({ type: 'changeHeldPoints', delta,
      note: String(data.get('note') || '').trim() }), '霜封存签已更新，回执已投递。', () => setInput(''))}>
      <h2 className="font-serif-cn text-lg font-semibold">霜封存签 · 积分</h2>
      <p>可用 {available} 分 · 冻结中 {held} 分 · 总计 {state.points} 分</p>
      <label className="block text-sm">操作<select className={field} value={mode} onChange={e => {setMode(e.target.value); setInput('')}}>
        <option value="freeze">冻结积分</option><option value="thaw">解冻积分</option></select></label>
      <label className="block text-sm">本次分数<input className={field} name="holdAmount" type="number" min="1" max={limit} step="1"
        required inputMode="numeric" value={input} onChange={e => setInput(e.target.value)} /></label>
      <p className="text-xs text-[#695C54]" aria-live="polite">{valid
        ? `确认后：可用 ${available} → ${available - delta} 分，冻结中 ${held} → ${held + delta} 分。`
        : `最多可${mode === 'freeze' ? '冻结' : '解冻'} ${limit} 分。新攒的积分照常可用。`}</p>
      <label className="block text-sm">随签留言（选填）<textarea name="note" maxLength={120} rows={2} className={field} /></label>
      <button className={button} disabled={busy || !valid}>{mode === 'freeze' ? '确认冻结' : '确认解冻'}</button>
    </form>
    <section className={card}>
      <h2 className="font-serif-cn text-lg font-semibold">霜封存签 · 礼券</h2>
      <p className="text-xs">每次只调整选中的这一张。同款其他券不受影响，封存不会收回或核销。</p>
      {vouchers.length === 0 && <p>暂时没有可以封存的礼券。</p>}
      {vouchers.map(c => <form key={c.uid} className="flex flex-wrap items-center justify-between gap-2 border-t border-[#E7D8CC] pt-2 text-sm"
        onSubmit={e => submit(e, () => ({ type: 'setVoucherHold', id: c.uid, frozen: !c.frozen }), c.frozen ? '这张礼券已解冻。' : '这张礼券已暂时封存。')}>
        <div><strong>{c.name}</strong><small className="block">尾号 {c.codeSuffix || c.uid.slice(-6)} · {c.frozen ? '暂时封存' : '可用'}</small></div>
        <button className={button} disabled={busy}>{c.frozen ? '解冻此券' : '封存此券'}</button>
        <button type="button" className="rounded-xl border border-[#B8A58F] px-4 py-2.5 disabled:opacity-50" disabled={busy || c.frozen}
          onClick={() => { setGame(''); setConfirmId(c.uid) }}>直接核销</button>
      </form>)}
      {target && <Modal label="后台核销确认" onClose={() => setConfirmId(null)} dismissible={!busy} className="max-w-xs bg-white p-5">
        <form className="space-y-3 text-sm" onSubmit={e => submit(e, () => ({ type: 'adminUseVoucher',
          id: target.uid, ...(needsGame ? { game } : {}) }), '已核销，回执已投递。', () => setConfirmId(null))}>
          <h3 className="text-base font-semibold">确认替她核销？</h3>
          <p>{target.name} · 尾号 {target.codeSuffix || target.uid.slice(-6)}</p>
          <p>确认后，此券将移到她的已用卡册；不扣积分，不能重复核销。</p>
          {needsGame && <label>兑现游戏<select required className={field} value={game} onChange={e => setGame(e.target.value)}>
            <option value="">请选择</option>{Object.entries(GAME_FUND_GAMES).map(([id, label]) => <option value={id} key={id}>{label}</option>)}
          </select></label>}
          {(!ownVoucher(target) || target.frozen) && <p role="status">这张券的状态刚发生变化，暂时不能核销。</p>}
          <div className="flex justify-between gap-2"><button type="button" disabled={busy} onClick={() => setConfirmId(null)}>先不核销</button>
            <button className={button} disabled={busy || !ownVoucher(target) || target.frozen || (needsGame && !game)}>确认核销此券</button></div>
        </form>
      </Modal>}
    </section>
  </>
}

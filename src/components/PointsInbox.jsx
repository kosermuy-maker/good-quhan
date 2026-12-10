import { useState } from 'react'
import { GAME_FUND_GAMES } from '../data/presets'
import { Mail, MoonStar, Snowflake, Sun } from 'lucide-react'
import './pointsInbox.css'

const beijingDate = new Intl.DateTimeFormat('zh-CN', {
  timeZone: 'Asia/Shanghai', dateStyle: 'medium', timeStyle: 'short',
})
const pointsCount = new Intl.NumberFormat('zh-CN')

function PointsLetter({ letter, frozen, points, dispatch }) {
  const [open, setOpen] = useState(false)
  const [readError, setReadError] = useState(false)
  const [saving, setSaving] = useState(false)
  const used = letter.kind === 'voucherUsed'
  const voucher = used || letter.kind === 'voucherFreeze' || letter.kind === 'voucherThaw'
  const isThaw = letter.kind === 'thaw' || letter.kind === 'voucherThaw'
  const granular = Number.isSafeInteger(letter.amount)
  const isGoodnight = letter.kind === 'goodnight'
  const title = isGoodnight ? '不用回的晚安信' : used ? '礼券核销回执' : voucher ? (isThaw ? '礼券解冻回执' : '礼券霜封存签') : isThaw ? '解冻回执' : '冰封支票'
  const date = beijingDate.format(letter.sentAt)
  const Icon = isGoodnight ? MoonStar : used ? Mail : isThaw ? Sun : Snowflake

  async function markRead() {
    if (letter.read || saving) return
    setSaving(true)
    setReadError(false)
    try {
      const result = await dispatch({ type: 'readPointsMail', id: letter.id })
      if (result?.error) setReadError(true)
    } catch {
      setReadError(true)
    } finally {
      setSaving(false)
    }
  }

  function toggle() {
    if (!open) void markRead()
    setOpen(!open)
  }

  return <article className="points-mail" data-kind={letter.kind}>
    <button type="button" aria-expanded={open} className="points-mail-row" onClick={toggle}>
      <Icon size={20} aria-hidden="true" />
      <span><strong>{title}{!letter.read && <span className="points-mail-new">未读</span>}</strong>
        <small>{date}{voucher ? ` · ${letter.voucherName}` : !isGoodnight && ` · ${pointsCount.format(letter.amount ?? letter.points)} 分`}</small>
      </span>
      <span className="points-mail-open">{open ? '收起' : '拆开'}</span>
    </button>
    {open && <div className="points-mail-check">
      <span className="points-mail-stamp" aria-hidden="true">{isGoodnight ? '月亮邮戳' : used ? '已核销' : isThaw ? '已解冻' : '冰封印'}</span>
      <small>取寒小屋 · {isGoodnight ? '夜里来信' : voucher ? '礼券凭条' : '积分凭条'}</small>
      {voucher && <p>{letter.voucherName} · 尾号 {letter.voucherSuffix}<br />{used ? `已由后台核销，可在已用卡册查看凭证。${letter.game ? '兑现游戏：' + GAME_FUND_GAMES[letter.game] : ''}` : isThaw ? '这张券当时已解除封存。' : '这张券仍归你，只是暂时不能核销。'}</p>}
      {granular && <dl className="points-mail-balances">
        <div><dt>本次{isThaw ? '解冻' : '冻结'}</dt><dd>{letter.amount} 分</dd></div>
        <div><dt>当时可用</dt><dd>{letter.available} 分</dd></div>
        <div><dt>当时冻结中</dt><dd>{letter.held} 分</dd></div>
      </dl>}
      {!isGoodnight && !voucher && !granular && <dl className="points-mail-balances">
        <div>
          <dt>{isThaw ? '解冻时余额' : '冻结时余额'}</dt>
          <dd>{pointsCount.format(letter.points)} <span>分</span></dd>
        </div>
        {!isThaw && <div>
          <dt>当前余额</dt>
          <dd>{pointsCount.format(points)} <span>分</span></dd>
        </div>}
      </dl>}
      {letter.note && <blockquote>{letter.note}</blockquote>}
      <footer>{isGoodnight ? '收到就好，不用回。' : voucher ? '这是当时的回执，当前状态以卡册为准。' : granular ? '只调整可用额度，总积分没有扣除。' : isThaw
        ? (frozen ? '这是历史回执，当前积分仍处于冻结状态。' : '积分没有扣除，打开回执不会改变余额。')
        : '这是当时的余额，不是扣款；之后攒的积分也会保留。'}</footer>
      {readError && <button type="button" onClick={markRead}>重试标为已读</button>}
    </div>}
  </article>
}

export default function PointsInbox({ letters, frozen, points, dispatch }) {
  return <section aria-label="小屋收件箱" className="points-inbox">
    <header><Mail size={19} aria-hidden="true" /><h2 id="points-inbox-heading" tabIndex={-1}>小屋收件箱</h2></header>
    {letters.length ? letters.map((letter) =>
      <PointsLetter key={letter.id} letter={letter} frozen={frozen} points={points} dispatch={dispatch} />)
      : <p className="points-mail-empty">还没有来信。晚安信、冰封支票和解冻回执会悄悄出现在这里。</p>}
  </section>
}

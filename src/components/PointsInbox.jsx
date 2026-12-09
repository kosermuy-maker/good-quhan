import { useState } from 'react'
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
  const isThaw = letter.kind === 'thaw'
  const isGoodnight = letter.kind === 'goodnight'
  const title = isGoodnight ? '不用回的晚安信' : isThaw ? '解冻回执' : '冰封支票'
  const date = beijingDate.format(letter.sentAt)
  const Icon = isGoodnight ? MoonStar : isThaw ? Sun : Snowflake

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
        <small>{date}{!isGoodnight && ` · ${pointsCount.format(letter.points)} 分`}</small>
      </span>
      <span className="points-mail-open">{open ? '收起' : '拆开'}</span>
    </button>
    {open && <div className="points-mail-check">
      <span className="points-mail-stamp" aria-hidden="true">{isGoodnight ? '月亮邮戳' : isThaw ? '已解冻' : '冰封印'}</span>
      <small>取寒小屋 · {isGoodnight ? '夜里来信' : '积分凭条'}</small>
      {!isGoodnight && <dl className="points-mail-balances">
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
      <footer>{isGoodnight ? '收到就好，不用回。' : isThaw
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

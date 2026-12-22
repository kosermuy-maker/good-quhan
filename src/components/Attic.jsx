import { useContext, useEffect, useRef, useState } from 'react'
import { Wall } from './wallContext'
import { Pin } from './Wall'
import { buildAttic } from './room3d/attic'
import { RotateCcw, Trophy } from 'lucide-react'
import Milestones from '../game/Milestones.jsx'
import './Attic.css'

const date = new Intl.DateTimeFormat('zh-CN',{ timeZone:'Asia/Shanghai', year:'numeric',month:'long',day:'numeric' })
const slots = Array.from({length:8},(_,i)=>i+1)

export default function Attic({ active, weather, light, leave, capture, journal }) {
  const book = useRef(null)
  const { cards } = useContext(Wall)
  const [slot, select] = useState(0)
  const [seat, sit] = useState(false)
  const [calendar, sort] = useState(false)
  const [fallback, fail] = useState(false)
  const canvas = useRef(null)
  const dialog = useRef(null)
  const state = useRef({})
  const animate = useRef(null)
  const reset = useRef(null)
  useEffect(() => {
    state.current = { weather, light, cards, seat, leave, active, showBook:()=>book.current?.showModal() }
    animate.current?.(active)
    if (!active) {
      dialog.current?.close()
      book.current?.close()
    }
  }, [weather, light, cards, seat, leave,active])
  useEffect(() => {
    try {
      return buildAttic(canvas.current, state, select, () => sit(v => !v), capture, animate, reset)
    } catch (error) {
      console.warn('阁楼暂时无法绘制', error)
      queueMicrotask(() => fail(true))
    }
  }, [capture])
  useEffect(() => {
    if (slot) dialog.current.showModal()
  }, [slot])
  const current = cards.find(c => c.slot === slot)
  return <div className="attic" hidden={!active}>
    <canvas ref={canvas} aria-label="星空回忆阁楼，拖动旋转，滚轮或双指缩放，点卡片读原文，点沙发看天窗" />
    <button hidden ref={reset} className="attic-reset" aria-label="恢复阁楼视角"><RotateCcw size={16}/>回正</button>
    {fallback && <p>暂时无法显示 3D，仍可翻阅回忆墙。</p>}
    <div className="attic-tools">
      <button onClick={() => select(-1)}>✦ 回忆墙　{cards.length}/8</button>
      {!fallback && <button onClick={() => sit(!seat)}>{seat ? '起身' : '沙发看星'}</button>}
      {!fallback && <button title="保存含墙面内容的纪念照片到本机" onClick={() => capture.current?.()}>拍照</button>}
      <button aria-label="努力里程碑" onClick={()=>book.current.showModal()}><Trophy size={15}/>里程碑</button>
      <button onClick={() => leave('study')}>下楼</button>
    </div>
    <Milestones journal={journal} book={book}/>
    <dialog ref={dialog} onClose={() => select(0)} className="attic-book">
      <header><strong>星空回忆阁楼</strong><button onClick={() => dialog.current.close()}>关闭</button></header>
      {current ? <article>
        <small>第 {slot} 格　{current.atLamp ? '台灯纸条' : '双人笔记本'} · {date.format(current.sentAt)}</small>
        <p>{current.body}</p>
        <button onClick={() => select(-1)}>返回墙面</button><Pin id={current.id} />
      </article> : <>
        <button onClick={() => sort(!calendar)}>{calendar ? '按墙面排列' : '时光日历'}</button>
        <p>{cards.length === 8 ? '墙已满，取下一张即可腾出位置，原文仍在笔记本。' : '在双人笔记本中钉选留言或台灯纸条，两人都能查看和取下。'}</p>
        {calendar && <Calendar cards={cards} select={select} />}
        {!calendar && <section>{slots.map(n => {
          const c = cards.find(item => item.slot === n)
          return <button key={n} disabled={!c} onClick={() => select(n)}>
            <small>{n}　{c ? date.format(c.sentAt) : '待收藏'}</small>
            <span>{c?.body}</span>
          </button>
        })}</section>}
      </>}
    </dialog>
  </div>
}

function Calendar({cards,select}) {
  const monthOf = ms => new Date(ms + 28800000).toISOString().slice(0,7)
  const months = [...new Set(cards.map(c => monthOf(c.sentAt)))].sort().reverse()
  const [chosen, choose] = useState('')
  const month = months.includes(chosen) ? chosen : months[0]
  if (!month) return <p>钉上第一张卡片，日历就会亮起。</p>
  const first = new Date(month+'-01T00:00:00Z')
  const offset = (first.getUTCDay()+6)%7
  first.setUTCMonth(first.getUTCMonth()+1,0)
  const days = first.getUTCDate()
  return <>
    <label>回忆月份　<select value={month} onChange={e=>choose(e.target.value)}>
      {months.map(m=><option key={m}>{m}</option>)}
    </select></label>
    <div className="memory-calendar">
      {Array.from('一二三四五六日', d=><small key={d}>{d}</small>)}
      {Array.from({length:days},(_,i)=>{
        const list=cards.filter(c=>monthOf(c.sentAt)===month && new Date(c.sentAt+28800000).getUTCDate()===i+1)
        return <div key={i} style={i?undefined:{gridColumnStart:offset+1}}>
          {i+1}
          {list.map(c=><button key={c.id} aria-label={'阅读第'+c.slot+'格'} onClick={()=>select(c.slot)}>✦{c.slot}</button>)}
        </div>
      })}
    </div>
  </>
}

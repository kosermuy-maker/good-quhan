import { BookCheck, CalendarDays, Hourglass, LampDesk, Star, X } from 'lucide-react'
import { achievements, duration } from './milestones'
import './milestones.css'

const icons=[LampDesk,BookCheck,CalendarDays,Hourglass]

export default function Milestones({journal,book}) {
  const tracks=achievements(journal)
  const stars=tracks.reduce((n,t)=>n+t.earned,0)
  return <dialog ref={book} className="star-book" aria-label="努力里程碑">
    <header>
      <div><small>三楼阁楼　/　书房主人的成长记录</small><h2>努力里程碑</h2></div>
      <button aria-label="关闭里程碑" onClick={()=>book.current.close()}><X size={19}/></button>
    </header>
    <div className="star-total"><Star size={18} fill="currentColor"/> 已点亮 {stars} / {tracks.length*8} 颗星</div>
    {tracks.map(({title,label,value,unit,steps,next,earned,progress},i)=>{
      const Icon=icons[i]
      const display=n=>i===0?duration(n):n+' '+unit
      return <section key={title}>
        <div><Icon size={19}/>{label}<strong>{display(value)}</strong></div>
        <progress aria-label={title} value={progress} max="1"/>
        <div><b>{title} · {earned} 星</b>
          <small>{next?'距 '+display(next)+' 还差 '+display(next-value):'全部达成'}</small>
        </div>
        <ol>{steps.map(n=><li key={n} title={display(n)} data-lit={value>=n}>
          <Star size={14} fill={value>=n?'currentColor':'none'}/>{i===0?n/60+'h':n}
        </li>)}</ol>
      </section>
    })}
    <footer>按已结算的专注、每日任务和签到记录累计。成就不消耗积分。</footer>
  </dialog>
}

import { useState } from 'react'
import { BookCheck, CalendarDays, Hourglass, LampDesk, Star, CupSoda } from 'lucide-react'
import { duration, STAR_POINTS, TEA_STARS } from './milestones.js'
import shelf from './tea-shelf.svg'
import './milestones.css'

const icons={minutes:LampDesk,tasks:BookCheck,days:CalendarDays,sessions:Hourglass}

export default function Milestones({book,claim,wallet}) {
  const [busy,setBusy]=useState(false)
  const [message,setMessage]=useState('')
  const {stars,total,points,teaReady,teaClaimed,paidPoints,pending}=book
  async function collect(){
    if(!claim || busy || !pending)return
    setBusy(true)
    setMessage('')
    try {
      const result=await claim()
      const prize=result?.achievementAward
      if(!prize) setMessage(result?.error || '暂未确认到账，请稍后再试。')
      else if(!prize.points && !prize.tea) setMessage('奖励已领过，记录已同步。')
      else setMessage('已收下 '+prize.points+' 积分'+(prize.tea?'，奶茶券已放进背包。':'。'))
    } catch {
      setMessage('连接中断，请联网后重试。')
    } finally {
      setBusy(false)
    }
  }

  return <div className="star-book">
    <div className="star-cover">
      <div>
        <small>书房主人的成长记录</small>
        <h3>点亮 {stars} / {total} 星</h3>
        <p>成就已领 {paidPoints} 分</p>
      </div>
      <img alt="" src={shelf}/>
    </div>
    <div className="star-prize">
      <div>
        <b><CupSoda size={18}/>{teaClaimed?'奶茶券已领取':teaReady?'16 星达成 · 奶茶券等你领取':'再点亮 '+(TEA_STARS-stars)+' 颗星，送一杯奶茶'}</b>
        <p role="status">{message || (!claim?'守护者可以查看进度，奖励由书房主人领取。':
          pending?'待领取　+'+points+' 积分'+(teaReady?' 和 1 张奶茶券':''):
          stars===total?'32 颗星都亮了，奖励已全部收下。':'每点亮一颗新星，可领 1～4 积分。')}</p>
      </div>
      {claim && (pending || busy) && <button disabled={busy} onClick={collect}>{busy?'领取中…':'一键领取'}</button>}
      {claim && !pending && !busy && teaClaimed && <button onClick={wallet}>查看背包</button>}
    </div>
    <div className="star-paths">{book.tracks.map(({id,title,label,value,unit,steps,next,lit,paid,progress,points:due})=>{
      const Icon=icons[id]
      const display=n=>id==='minutes'?duration(n):n+' '+unit
      return <section key={id}>
        <div><Icon size={17}/><h4>{title}</h4><strong>{display(value)}</strong></div>
        <progress aria-label={label} value={progress} max="1"/>
        <div><span>{label}</span><span>{next?'还差 '+display(next-value):'全部达成'}</span></div>
        <ol>{steps.map((n,i)=><li key={n} data-state={i<paid?'paid':i<lit?'ready':'locked'}
          aria-label={display(n)+'，'+STAR_POINTS[i]+' 积分，'+(i<paid?'已领':i<lit?'可领':'未达成')}
          title={display(n)+' · '+STAR_POINTS[i]+' 积分'}>
          <Star size={16} fill={i<lit?'currentColor':'none'}/>{id==='minutes'?n/60+'h':n}
        </li>)}</ol>
        <div><span>已点亮 {lit} / {steps.length}</span><b>{due?'待领 +'+due+' 分':next?'下一星 +'+STAR_POINTS[lit]+' 分':'奖励已领完'}</b></div>
      </section>
    })}</div>
    <footer>每条路线依次奖励 {STAR_POINTS.join('、')} 分，四条共 80 分。累计 {TEA_STARS} 星另送 1 张奶茶券。每份奖励只能领一次，断签不清零。只统计已结算的正式专注，体验计时不计入。</footer>
  </div>
}

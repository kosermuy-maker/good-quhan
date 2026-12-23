import { useEffect, useMemo, useRef, useState } from 'react'
import { achievementBook } from './milestones.js'
import Winter from './Winter.jsx'
import Milestones from './Milestones.jsx'
import { ChevronDown, ChevronLeft, X, Mail, Settings, Ticket, Star, Scan, Sun, Moon, Cloud, CloudRain, Snowflake, CloudFog, Eye, Check, Compass, Feather } from 'lucide-react'
import { getLevelInfo, DEFAULT_DAILY_TASKS, CHECK_IN_POINTS, FOCUS_TASK_MINUTES, FOCUS_PRESETS } from '../data/presets'
import { seasonalSky, sunlight } from '../utils/studyClock'
import { WEATHER, coastWeatherAt } from '../components/room3d/coastalWeather'
import Emblem from './Emblem'
import SeaChart from './SeaChart'
import { Camera, House } from 'lucide-react'
import './world.css'
import './seaChart.css'

const titles = {home:'今日手账',notes:'双人手账',wallet:'背包',shop:'商城',draw:'抽卡',moon:'月卡',events:'活动',gifts:'礼物',memories:'回忆',map:'地图',decor:'装扮',focus:'专注',photo:'拍照',garden:'花房',settings:'设置',profile:'个人档案',sky:'天气与光线',inbox:'收件箱',guide:'守护者手册',visit:'探望',view:'镜头',more:'小屋菜单',mail:'晚安信'}
titles.achievements='月光成就册'
titles.winter='冬日来信'
const places = {attic:'星空回忆阁楼',greenhouse:'二楼花房',study:'一楼书房',house:'整栋小屋',coast:'海岸'}
const cameras = {overview:'全景书房',desk:'书桌特写',cat:'猫猫特写',showcase:'奖励展柜',terrace:'窗外露台'}
const skyIcons = {sun:Sun,cloud:Cloud,rain:CloudRain,snow:Snowflake,mist:CloudFog}
const symbols = {guide:'notes',visit:'gifts',home:'notes',more:'map',mail:'gifts'}
const clock = new Intl.DateTimeFormat('zh-CN',{timeZone:'Asia/Shanghai',hour:'2-digit',minute:'2-digit',hourCycle:'h23'})

function Counter({value}) {
  const last=useRef(value)
  const [shown,set]=useState(value)
  useEffect(()=>{
    const start=performance.now(), from=last.current
    last.current=value
    if(from===value)return
    let frame
    function tick(t){
      const k=matchMedia('(prefers-reduced-motion:reduce)').matches?1:Math.min(1,(t-start)/480)
      set(Math.round(value+(from-value)*(1-k)**3))
      if(k<1)frame=requestAnimationFrame(tick)
    }
    frame=requestAnimationFrame(tick)
    return ()=>cancelAnimationFrame(frame)
  },[value])
  return <span>{shown}{shown!==value && <i className="sparks">✦ ˚ ✧</i>}</span>
}

function Agenda({checked,completed,earned=0,open}) {
  const [fold,toggle]=useState(()=>matchMedia('(max-width:980px),(max-height:600px)').matches)
  useEffect(()=>{
    const compact=matchMedia('(max-width:980px),(max-height:600px)')
    const fit=()=>toggle(compact.matches)
    compact.addEventListener('change',fit)
    return ()=>compact.removeEventListener('change',fit)
  },[])
  const list=[['今日签到',checked,CHECK_IN_POINTS],...DEFAULT_DAILY_TASKS.slice(0,3).map((t,i)=>
    [['晚十点前动笔','凌晨两点前睡','专注 25 分钟'][i],completed.includes(t.id),t.automatic?Math.max(0,FOCUS_PRESETS.find(m=>m.minutes===FOCUS_TASK_MINUTES).reward-earned):t.points])]
  return <section className="agenda" data-fold={fold}>
    <button onClick={()=>toggle(!fold)} aria-expanded={!fold}><Feather size={17}/>今日任务 <small>{list.filter(row=>row[1]).length}/4</small><ChevronDown size={15}/></button>
    {!fold && list.map(([name,done,n],i)=><button key={name} onClick={()=>open(i===3?'focus':'home')} data-done={done}>
      <i>{done&&<Check size={15}/>}</i>{name}<small>{done?'已领':'+'+n}</small>
    </button>)}
  </section>
}

function Atlas({go,place}) {
  return <div className="atlas">
    <svg viewBox="0 0 320 300" fill="#fff1cf" stroke="#87533b" strokeWidth="2" strokeLinejoin="round" aria-hidden="true">
      <path fill="#bed1ac" d="M8 215Q44 115 144 167T312 176L318 248 9 259Z"/>
      <path fill="#98c4ce" d="M2 235q65-21 144 5t172-12v61H2Z"/>
      <path fill="none" stroke="#fff5db" strokeDasharray="12 6" d="M8 254q69-18 137 3t168-10M3 277q74-20 144-2"/>
      <path fill="#d58a69" d="M17 96 85 27l68 69Z"/>
      <path d="M28 93h114v127H28ZM28 154h114M85 57l15 15-15 15-15-15Z"/>
      <path fill="#8cb5b3" d="M39 104h92v38H39Zm10 66h27v31H49Z"/>
      <path d="M61 104v38m23-38v38m22-38v38m-67-19h92m-29 97v-40a13 13 0 0126 0v40Z"/>
      <path fill="#f6d586" d="M25 13a19 19 0 1026 23Q25 42 25 13Z"/>
      <path fill="#cb775c" d="M43 267h69l-11 12H56Z"/><path d="M77 267v-42l-27 35h27m4-25 19 25H81Z"/>
      <path strokeDasharray="3 4" fill="none" d="M102 70Q166 77 178 34M136 126l42-32M135 188l43-32M145 215h33m-63 58h63"/>
    </svg>
    {Object.entries(places).map(([id,label])=><button key={id} aria-current={place===id?'location':undefined} onClick={()=>go(id)}>{label}</button>)}
  </div>
}

function Window({tab,close,back,children}) {
  const ref=useRef(null)
  useEffect(()=>{
    const dialog=ref.current
    if(!tab)return
    const size=()=> {
      dialog.style.setProperty('--vh', (window.visualViewport?.height??innerHeight)+'px')
      dialog.style.setProperty('--vy', (window.visualViewport?.offsetTop??0)+'px')
    }
    size()
    window.visualViewport?.addEventListener('resize',size)
    window.visualViewport?.addEventListener('scroll',size)
    dialog.showModal()
    dialog.querySelector('.folio').scrollTop=0
    return ()=>{
      dialog.close()
      window.visualViewport?.removeEventListener('resize',size)
      window.visualViewport?.removeEventListener('scroll',size)
    }
  },[tab])
  return <dialog ref={ref} className="moon-window" data-page={tab} aria-label={titles[tab]}
    onCancel={e=>{e.preventDefault();back()}} onClick={e=>{if(e.target===ref.current)close()}}>
    <div className="binding">
      <header><button aria-label="返回" onClick={back}><ChevronLeft/></button><h2>✧　{titles[tab]}　✧</h2><button aria-label="关闭窗口" onClick={close}><X/></button></header>
      <div className="folio">{children}</div>
    </div>
  </dialog>
}

export default function World({scene,children,tab,setTab,choose,coast,floor,look,state,admin=false,shared=true,
  unread,mail,gifts,count,agenda,settings,toast,focus,moon,onLock,openPage,claimAchievements}) {
  const book=useMemo(()=>achievementBook(state),[state])
  const prizeReady=!admin && book.pending
  const [now,time]=useState(Date.now)
  const navigateSea=useRef(null)
  const [clean,hide]=useState(false)
  const [resting,rest]=useState(false)
  useEffect(()=>{
    if(!clean)return
    let timer
    const wake=()=>{
      rest(false)
      clearTimeout(timer)
      timer=setTimeout(()=>rest(true),3200)
    }
    wake()
    window.addEventListener('pointerdown',wake)
    window.addEventListener('pointermove',wake)
    return ()=>{
      clearTimeout(timer)
      window.removeEventListener('pointerdown',wake)
      window.removeEventListener('pointermove',wake)
    }
  },[clean])
  const [sky,setSky]=useState('auto')
  const [backdrop,setBackdrop]=useState(()=>{
    try{return localStorage.getItem('moon-backdrop')==='paper'?'paper':'bay'}catch{return 'bay'}
  })
  const [light,setLight]=useState('auto')
  const [notice,say]=useState('')
  const lastStars=useRef(book.stars)
  useEffect(()=>{
    const gained=book.stars>lastStars.current
    lastStars.current=book.stars
    if(!gained || !prizeReady)return
    const timer=setTimeout(()=>say('✦ 点亮第 '+book.stars+' 颗星 · 在个人档案领取奖励'),2900)
    return ()=>clearTimeout(timer)
  },[book.stars,prizeReady])
  const [full,setFull]=useState(Boolean(document.fullscreenElement))
  const [nickname,name]=useState(()=>{try{return localStorage.getItem('moon-name-'+admin)||''}catch{return ''}})
  const historyTabs=useRef([])
  const capture=useRef(null)
  const place=coast?'coast':floor
  const actual=seasonalSky(coastWeatherAt(now),now)
  const winter=shared&&state.winter
  const weather=sky==='auto'?(winter?.active?'snow':actual):sky
  const daylight=sunlight(now,light)
  const Sky=weather==='sun'&&daylight<.4?Moon:skyIcons[weather]
  const level=!admin && getLevelInfo(state.totalEarned)
  const role=admin?'小屋守护者':'书房主人'
  const menu=admin?['guide','mail','memories','map']:['shop','draw',moon&&'moon',shared&&'events',shared&&'gifts',shared&&'memories',shared&&'map'].filter(Boolean)
  const dock=admin?['guide','notes','visit','photo']:['wallet',shared?'notes':'home','focus',shared&&'decor','photo'].filter(Boolean)
  const backRef=useRef(null)
  const close=()=>{historyTabs.current=[];if(tab)setTab(null)}
  const back=()=>setTab(historyTabs.current.pop()||null)
  useEffect(()=>{backRef.current=back})
  const opened=Boolean(tab)
  useEffect(()=>{
    if(!opened)return
    history.pushState({...history.state,moonWindow:true},'')
    const pop=()=>{
      const nested=document.querySelector('.moon-window dialog[open]')
      if(nested){
        history.pushState({...history.state,moonWindow:true},'')
        nested.requestClose?.()
        return
      }
      if(historyTabs.current.length)history.pushState({...history.state,moonWindow:true},'')
      backRef.current()
    }
    window.addEventListener('popstate',pop)
    return ()=>{
      window.removeEventListener('popstate',pop)
      if(history.state?.moonWindow)history.back()
    }
  },[opened])
  useEffect(()=>{
    const timer=setInterval(()=>time(Date.now()),15000)
    const screen=()=>setFull(Boolean(document.fullscreenElement))
    const key=e=>{
      if(e.target.closest?.('input, textarea, select, [contenteditable=true]'))return
      if(document.querySelector('dialog[open]')||e.repeat||e.ctrlKey||e.metaKey||e.altKey)return
      if(e.key==='Escape')hide(false)
      if(e.key.toLowerCase()==='h')hide(v=>!v)
    }
    document.addEventListener('fullscreenchange',screen)
    window.addEventListener('keydown',key)
    return ()=>{clearInterval(timer);document.removeEventListener('fullscreenchange',screen);window.removeEventListener('keydown',key)}
  },[])
  useEffect(()=>{
    if(!notice)return
    const timer=setTimeout(()=>say(''),2600)
    return ()=>clearTimeout(timer)
  },[notice])
  const go=id=>{close();if(id==='terrace')look('terrace');else choose(id)}
  function open(id){
    if(id==='photo'){
      if(!capture.current?.())say('镜头还在准备中')
      return
    }
    if(id==='memories')return go('attic')
    if(tab&&tab!==id)historyTabs.current.push(tab)
    if(clean)hide(false)
    if(openPage)openPage(id)
    else setTab(id)
  }
  const charm=id=><button key={id} aria-label={titles[id]} aria-pressed={id===tab} data-dot={Boolean((id==='notes'&&unread)||(id==='gifts'&&gifts)||(id==='focus'&&focus))}
    className="charm" onClick={()=>open(id)}><Emblem id={symbols[id]||id}/><span>{id==='focus'&&focus?focus:titles[id]}</span></button>
  const fullscreen=document.fullscreenEnabled&&<button aria-label={full?'退出全屏':'全屏'} onClick={async()=>{
    try{if(full)await document.exitFullscreen();else await document.documentElement.requestFullscreen()}catch{say('当前浏览器暂不支持全屏')}
  }}><Scan size={19}/>{tab&&(full?'退出全屏':'全屏')}</button>
  return <div className="moon-world" data-night={daylight<.5} data-clean={clean} data-place={place} data-coast={coast||''}>
    <div className="landscape" inert={Boolean(tab)}>
      {scene({capture,navigateSea,backdrop,winter,showWinter:()=>open('winter'),showBook:()=>open('achievements'),prizeReady,coastLight:light,weather,light:daylight,
        onHouseFloor:go,onOpenGarden:()=>open('garden')})}
    </div>
    {!clean && <div className="instruments" aria-hidden={tab?true:undefined}>
      <button className="portrait" aria-label="个人档案" data-dot={prizeReady} onClick={()=>open('profile')}>
        <b><Emblem id={admin?'moon':'owner'}/></b>
        <span>{nickname||role}<small>{admin?'守护者手册':nickname?role:'Lv.'+level.current.level+' · '+level.current.title}</small>
        {level&&<progress max="100" value={level.progress}/>}</span>
      </button>
      <div className="resources">
        <button aria-label={shared?"天气与光线":"时间与晨曦"} onClick={()=>open('sky')}><Sky size={18}/>{clock.format(now)}{shared&&<span>{WEATHER[weather].name}</span>}</button>
        <button aria-label="积分" onClick={()=>open(admin?'guide':'wallet')}><Star size={17} fill="#ffd682"/><Counter value={state.points}/></button>
        {!admin&&<button aria-label="礼券" onClick={()=>open('wallet')}><Ticket size={18}/><Counter value={count}/></button>}
        {shared&&<button aria-label="邮件" data-dot={Boolean(mail||gifts)} onClick={()=>open(admin?'mail':'inbox')}><Mail size={20}/></button>}
        <button aria-label="设置" onClick={()=>open('settings')}><Settings size={20}/></button>
      </div>
      {agenda&&<Agenda {...agenda} open={open}/>}
      {winter&&(winter.active||winter.ready||floor==='attic')&&<button className="winter-badge" aria-label="冬日来信" onClick={()=>open('winter')}>{winter.ready&&!admin?'🎁 小猫送信了':floor==='attic'?'🎄 冬日收藏':'🎄 冬日来信'}</button>}
      <nav className="charms" aria-label="小屋功能">{menu.map(charm)}</nav>
      <div className="pocket">{charm('more')}</div>
      <nav className="dock" aria-label="常用工具">{dock.map(charm)}</nav>
      <div className="lenses">
        {shared && <button className="whole-house" aria-label="小屋总览" onClick={()=>go('house')}><House size={18}/>总览</button>}
        {coast && <button aria-label="海岸拍照" onClick={()=>open('photo')}><Camera size={19}/></button>}
        <button aria-label="镜头" onClick={()=>open('view')}><Compass size={20}/><span>{places[place]}</span></button>
        <button title="隐藏界面 · H" aria-label="纯净观景" onClick={()=>hide(true)}><Eye size={19}/></button>{fullscreen}
      </div>
      {floor==='greenhouse'&&<div className="grow">{charm('garden')}</div>}
      {shared && place==='house' && <nav className="house-stops" aria-label="小屋分区">
        {Object.entries({study:'一楼书房',greenhouse:'二楼花房',attic:'三楼阁楼',terrace:'露台',coast:'海岸'}).map(([id,label])=>
          <button key={id} onClick={()=>go(id)}>{label}</button>)}
      </nav>}
      <span key={place} className="arrival">✦　{places[place]}　✦</span>
    </div>}
    {clean&&<div className="restore" data-rest={resting}><button onClick={()=>hide(false)} aria-label="恢复界面">恢复界面 · 轻触唤回</button><button onClick={()=>open('photo')}>拍照</button>{fullscreen}</div>}
    <Window tab={tab} close={close} back={back}>
      {tab==='achievements'&&<Milestones book={book} claim={admin?null:claimAchievements} wallet={()=>open('wallet')}/>}
      {tab==='winter'&&winter&&<Winter state={state} admin={admin} album={floor==='attic'} visit={id=>{
        if(id==='box-11')return open(admin?'guide':'wallet')
        const preset={'box-6':'cat','box-3':'desk','box-5':'terrace'}[id]
        if(!preset)return go('attic')
        close()
        look(preset)
      }}/>}
      {tab==='map'&&<div className="world-chart">
        <Atlas go={go} place={place}/>
        {shared && <nav aria-label="海岸与窗边小海" className="sea-chart">
          <h3>海岸与窗边小海</h3>
          <SeaChart visitor={admin} current={coast} onChoose={id=>{
            if (!navigateSea.current) return say('场景准备中，请稍候')
            navigateSea.current(id)
          }}/>
        </nav>}
      </div>}
      {tab==='more'&&<div className="menu-grid">{menu.map(charm)}{!admin&&charm('home')}</div>}
      {tab==='profile'&&<div className="options">
        {winter&&<button onClick={()=>open('winter')}>🎄 冬日来信 · 2026</button>}
        <strong>{role} {level&&' · '+level.current.title+' · '+level.progress+'%'}</strong>
        <button className="book-link" onClick={()=>open('achievements')}>✦ 月光成就册　{book.stars} / {book.total} 星{prizeReady?' · 可领奖':''}</button>
        {level&&<p>累计获得 {state.totalEarned} 分 · 签到 {state.checkins.length} 天</p>}
        <label>本机昵称<input value={nickname} placeholder={role} maxLength={8} onChange={e=>{
          name(e.target.value)
          try{localStorage.setItem('moon-name-'+admin,e.target.value)}catch{say('昵称仅本次有效')}
        }}/></label>
        <button onClick={()=>open(admin?'guide':'home')}>{admin?'守护者手册':'今日手账'}</button>
      </div>}
      {tab==='settings'&&<div className="options">{settings}
        <button onClick={()=>open('sky')}>天气与光线</button>
        <button onClick={()=>open('view')}>镜头与楼层</button>
        <button onClick={()=>{close();hide(true)}}>纯净观景 · H</button>{fullscreen}
        <button onClick={()=>{close();onLock()}}>{shared?'锁定小屋':'本地管理'}</button>
        <small>月光小屋 2.0 · 属于我们的世界</small>
      </div>}
      {tab==='sky'&&<div className="options">
        <label>窗外远景<select value={backdrop} onChange={e=>{
          setBackdrop(e.target.value)
          try{localStorage.setItem('moon-backdrop',e.target.value)}catch{say('仅本次切换')}
        }}>
          <option value="bay">雾光海湾</option><option value="paper">手绘海港</option>
        </select></label>
        {shared?<><label>室内光线<select value={light} onChange={e=>setLight(e.target.value)}>
          <option value="auto">北京时</option><option value="day">白天</option><option value="dusk">日落</option><option value="night">月夜</option>
        </select></label>
        <label>窗外天气<select value={sky} onChange={e=>setSky(e.target.value)}>
          <option value="auto">{winter?.active?'圣诞飘雪':WEATHER[actual].name} · 自动</option>
          {Object.entries(WEATHER).map(([k,v])=><option key={k} value={k}>{v.name}</option>)}
        </select></label><small>模拟天气仅在本机预览，刷新后恢复自动。</small></>:<p>本地手账的晨曦随今日任务进度点亮。</p>}
        <button onClick={()=>{close();look('terrace')}}>去露台观景</button>
      </div>}
      {tab==='view'&&<div className="options">
        {shared&&<button onClick={()=>open('map')}>打开地图</button>}
        {Object.entries(cameras).map(([id,label])=><button key={id} onClick={()=>{close();look(id)}}>{label}</button>)}
      </div>}
      {children}
      {tab&&(toast||notice)&&<p className="receipt" role="status">{notice||toast}</p>}
    </Window>
    {!tab&&(notice||toast)&&<p className="receipt" role="status">{notice||toast}</p>}
  </div>
}

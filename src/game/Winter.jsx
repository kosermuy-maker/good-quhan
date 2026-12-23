import { useState,useRef,useContext,useEffect } from 'react'
import { Wall } from '../components/wallContext'
import { availablePoints } from '../utils/frost'
import { ornaments,prizes,keepsakes,boxCost,tasks,christmas,deck,winterCollection,treeCost } from './winter'
import './winter.css'

function Tree({hung}){
  const ref=useRef(), redraw=useRef()
  const [fallback,fail]=useState(false)
  useEffect(()=>{
    let stop=false,dispose
    const canvas=ref.current
    Promise.all([import('three'),import('../components/room3d/winter')]).then(([T,{fir}])=>{
      if(stop)return
      const render=new T.WebGLRenderer({canvas,alpha:true,antialias:true})
      render.setSize(420,490,false)
      const scene=new T.Scene(), tree=fir()
      const camera=new T.OrthographicCamera(-1.56,1.56,1.82,-1.82,.1,20)
      camera.position.set(0,3.15,7)
      camera.lookAt(0,1.58,0)
      const key=new T.DirectionalLight(0xffe4ac,2.1)
      key.position.set(-3,4,4)
      scene.add(new T.HemisphereLight(0xfff9e9,0xbdd6ff,1.92),tree,key)
      let x=null
      const draw=()=>{tree.hang(redraw.current.selection);render.render(scene,camera)}
      redraw.current.draw=draw
      canvas.onpointerdown=e=>{x=e.clientX;canvas.setPointerCapture(e.pointerId)}
      canvas.onpointermove=e=>{if(x!==null){tree.rotation.y+=(e.clientX-x)*.017;x=e.clientX;draw()}}
      canvas.onlostpointercapture=()=>{x=null}
      dispose=()=>{tree.traverse(o=>{o.material?.dispose();o.geometry?.dispose()});render.dispose();render.forceContextLoss()}
      draw()
    }).catch(()=>{if(!stop)fail(true)})
    return ()=>{stop=true;dispose?.()}
  },[])
  useEffect(()=>{
    redraw.current??={}
    redraw.current.selection=hung
    redraw.current.draw?.()
  },[hung])
  return fallback?<span className="pine-fallback">🎄</span>:<canvas ref={ref} aria-label="拖动旋转圣诞树"/>
}
const local=ms=>new Date(ms+28800000).toISOString().slice(0,16)
async function picture(file){
  const img=await createImageBitmap(file)
  const c=document.createElement('canvas')
  const k=Math.min(1,720/Math.max(img.width,img.height))
  c.width=Math.max(1,img.width*k)
  c.height=Math.max(1,img.height*k)
  c.getContext('2d').drawImage(img,0,0,c.width,c.height)
  img.close()
  for(const q of [.78,.56,.35,.18]){
    const url=c.toDataURL('image/jpeg',q)
    if(url.length<=90000)return url
  }
  throw new Error()
}
function Letter({w,admin,run,busy}){
  const {winterMedia}=useContext(Wall)
  const l=w.letter
  const [note,msg]=useState('')
  const [media,set]=useState(l?.photo||l?.audio?null:{photo:'',audio:''})
  const [loading,wait]=useState(false)
  const [recording,recordingNow]=useState(false)
  const [earliest]=useState(()=>Math.max(christmas,Math.ceil((Date.now()+60000)/60000)*60000))
  const formRef=useRef()
  const recorder=useRef()
  const edit=admin&&!w.ready&&!w.opened&&w.day<="2027-01-03"
  useEffect(()=>{
    let gone=false
    if(l?.photo||l?.audio)winterMedia().then(data=>{
      if(!gone){if(data.id===l.id)set(data);else msg('附件加载失败，请重新打开。')}
    })
    return ()=>{gone=true;recorder.current?.stream.getTracks().forEach(t=>t.stop());recorder.current=null}
  },[l?.id,l?.photo,l?.audio,winterMedia])
  async function record(){
    if(recorder.current){if(recorder.current.state==='recording')recorder.current.stop();return}
    let stream
    try{
      wait(true)
      stream=await navigator.mediaDevices.getUserMedia({audio:true})
      if(!formRef.current){stream.getTracks().forEach(t=>t.stop());return}
      const r=new MediaRecorder(stream,{audioBitsPerSecond:24000})
      recorder.current=r
      r.ondataavailable=e=>{
        const reader=new FileReader()
        reader.onload=()=>{
          if(reader.result.length>90000||!/^data:audio\/(ogg|webm|mp4)(;codecs=opus)?;base64,/.test(reader.result))msg('录音格式或大小不支持，请缩短录音或更换浏览器。')
          else {set(m=>({...m,audio:reader.result}));msg('语音已录好')}
          wait(false)
        }
        reader.readAsDataURL(e.data)
      }
      r.onstop=()=>{stream.getTracks().forEach(t=>t.stop());recorder.current=null;recordingNow(false)}
      r.start()
      recordingNow(true)
      msg('录音中，最多 12 秒')
      setTimeout(()=>{if(r.state==='recording')r.stop()},12000)
    }catch{stream?.getTracks().forEach(t=>t.stop());wait(false);msg('无法使用麦克风，请检查浏览器权限。')}
  }
  const attachments=<>
    {media?.photo&&<img alt="信中的合照" src={media.photo}/>}
    {media?.audio&&<audio controls src={media.audio}/>}
    {note&&<p role="status">{note}</p>}
  </>
  if(!edit)return <div className="snow-letter">
    {w.ready&&!admin?<><h3>小猫把礼物送到啦</h3><p>这封信只属于你，拆开后会一直保存在阁楼。</p><button disabled={busy} onClick={()=>run('winterOpen')}>亲手拆开</button></>:
    l?<><h3>{local(l.at).replace('T',' ')} · 冬日来信</h3><p style={{whiteSpace:'pre-wrap'}}>{l.body}</p>{attachments}{l.coupon&&<b>🎟️ {l.coupon}</b>}</>:<p>窗边的信箱静悄悄的，先去看看圣诞树吧。</p>}
  </div>
  return <form ref={formRef} className="snow-letter" onSubmit={e=>{
    e.preventDefault()
    const data=Object.fromEntries(new FormData(e.currentTarget))
    run('winterLetter',{...data,at:Date.parse(data.at+':00+08:00'),previous:l?.id??'',photo:media.photo,audio:media.audio,surprise:data.surprise||''})
  }}>
    <h3>圣诞老人工作台</h3>
    <p>送达前只有你能看到，送达后锁定。礼物免费，不需要她完成任务。</p>
    <label>送达时间 · 北京时间<input required type="datetime-local" name="at" min="2026-12-25T00:00" max="2027-01-03T23:59" defaultValue={local(l?.at??earliest)}/></label>
    <textarea name="body" required maxLength={1000} rows={4} placeholder="想对她说的话…" defaultValue={l?.body}/>
    <input name="coupon" maxLength={48} placeholder="随信赠券，例如一起去吃火锅（可选）" defaultValue={l?.coupon}/>
    <input name="surprise" maxLength={48} placeholder={Object.keys(w.boxes).length?'礼物盒已开启，奖池锁定':'礼物盒惊喜券（可选，首次拆盒前设置）'} defaultValue={w.surprise} disabled={!!Object.keys(w.boxes).length}/>
    <div className="snow-row">
      <label>＋ 照片<input hidden type="file" accept="image/*" disabled={busy||loading||!media} onChange={async e=>{
        const f=e.target.files[0]
        if(!f)return
        wait(true)
        try{const photo=await picture(f);set(m=>({...m,photo}));msg('照片已缩小至最长边 720 像素以内')}catch{msg('请选择较小的照片')}finally{wait(false)}
      }}/></label>
      <button type="button" disabled={!media||busy||(loading&&!recording)} onClick={record}>{recording?'停止录音':'录一段语音'}</button>
      {(media?.photo||media?.audio)&&<button type="button" onClick={()=>set({photo:'',audio:''})}>清空附件</button>}
    </div>
    {attachments}
    <button disabled={busy||!media||loading}>{l?'更新定时信':'封好定时信'}</button>
  </form>
}

function Match({w,run,busy,shop}){
  const [cards,flip]=useState([])
  const [solved,pair]=useState([])
  const board=deck(w.day)
  const won=solved.length===board.length
  const claimed=w.quests.find(q=>q.id===3)?.claimed
  useEffect(()=>{
    if(cards.length!==2)return
    const timer=setTimeout(()=>flip([]),800)
    return ()=>clearTimeout(timer)
  },[cards])
  function turn(i){
    if(cards.length===1&&board[cards[0]]===board[i]){
      pair([...solved,cards[0],i])
      flip([])
    }else flip([...cards,i])
  }
  return <div className="snow-game">
    <div className="snow-row"><b>姜饼翻翻乐</b>
      {won?<button disabled={!shop||claimed||busy} onClick={()=>run('winterSnow',{index:3,pairs:solved})}>{claimed?'已领取':'领取 ❄'}</button>:<small>配对 {solved.length/2} / 4 {claimed?'· 已领奖':''}</small>}
    </div>
    <div>{board.map((symbol,i)=>{
      const up=cards.includes(i)||solved.includes(i)
      return <button key={i} aria-label={'翻牌 '+(i+1)+(up?' '+symbol:'')} disabled={up||cards.length===2} data-up={up} onClick={()=>turn(i)}>{up?symbol:'✧'}</button>
    })}</div>
    {won&&<button onClick={()=>pair([])}>再玩一次</button>}
  </div>
}
export default function Winter({state,admin,album,visit}){
  const w=state.winter
  const {dispatch}=useContext(Wall)
  const [page,select]=useState(w.ready&&!admin?3:album||(!w.active&&!admin)?2:0)
  const [message,say]=useState('')
  const [busy,lock]=useState(false)
  const [choice,pick]=useState(null)
  const balance=availablePoints(state)
  const draws=Object.entries(w.boxes)
  const cost=draws.length?boxCost:0
  const today=w.boxes[w.day]
  const full=w.owned.length===ornaments.length
  const shop=w.active&&!admin
  async function run(type,params={}){
    if(busy)return
    lock(true);say('正在同步…')
    try{
      const result=await dispatch({type,day:w.day,...params})
      say(result.error||result.winterMessage||'请刷新查看结果')
      pick(null)
    }catch{say('没有收到回执，请稍后重试。')}finally{lock(false)}
  }
  const collection=winterCollection(w)
  const actions=({id,name,voucher})=>{
    if(voucher)return <button onClick={()=>visit(id)}>查看礼券</button>
    const worn=w.equipped?.includes(id)
    const verb=id==='box-6'?'给猫咪戴上':id==='box-10'?'点亮极光':'摆放'
    return <div className="gift-actions">
      {!admin&&<button disabled={busy} aria-label={(worn?'取下':verb)+name} onClick={()=>run('winterEquip',{item:id,wear:!worn})}>{worn?'取下':verb}</button>}
      {admin&&!worn&&<small>尚未布置</small>}
      {worn&&<button aria-label={'查看'+name} onClick={()=>visit(id)}>去看看</button>}
    </div>
  }
  return <section className="winter-book">
    <nav>{['圣诞树','拆礼物','阁楼收藏',admin?'写封信':'来信'].map((s,i)=>
      <button key={s} aria-pressed={page===i} onClick={()=>{select(i);say('');pick(null)}}>{s}{i===3&&w.ready?' •':''}</button>)}</nav>
    <div className="snow-status" role="status">{message||('可用 '+balance+' 分　·　❄ '+w.snow+'　·　'+(w.active?'12.23 — 01.03 北京时间':'圣诞纪念册'))}</div>
    {(page===0||page===2)&&<div className={page===0?'snow-layout':'gift-album'}>
      {page===0&&
      <div className={'snow-scene'+(w.hung.length===ornaments.length?' lit':'')}>
        <small>NOËL　✦　2026</small><h3>{full?'我们的第一个圣诞':'松枝上的小心愿'}</h3>
        <Tree hung={w.hung}/>
        <p>已收藏 {w.owned.length} / 8　·　左右拖动旋转</p>
      </div>}
      {page===0?<div className="snow-items">
        <h3>装点圣诞树</h3>
        <p>全套 {treeCost} 分 · 挂齐八件送一张奶茶券，仅一次。</p>
        {w.treeTea?<div className="snow-row"><b>🥤 奶茶券已发放</b>{!admin&&<button onClick={()=>visit('box-11')}>查看背包</button>}</div>:
          full&&!admin&&<div className="snow-row"><button disabled={busy} onClick={()=>run('winterLight')}>挂齐点亮，免费领奶茶券</button></div>}
        <div className="snow-grid">{ornaments.map(([name,price,icon],i)=>{
          const buy=!w.owned.includes(i),wear=!w.hung.includes(i)
          return <button key={name} disabled={busy||!shop||(buy&&balance<price)} onClick={()=>buy?pick(i):run('winterTree',{index:i,buy,wear})}>
            <i>{icon}</i>{name}<small>{buy?price+' 分':wear?'挂上':'已挂 · 取下'}</small></button>
        })}</div>
        {choice!==null&&<div className="snow-row"><button disabled={busy} onClick={()=>run('winterTree',{index:choice,buy:true,wear:true,cost:ornaments[choice][1]})}>花 {ornaments[choice][1]} 分挂上{ornaments[choice][0]}</button><button onClick={()=>pick(null)}>取消</button></div>}
      </div>:<div className="snow-items"><h3>阁楼 · 冬日纪念</h3>
        {full&&<p>🏅 我们的第一个圣诞</p>}
        {w.opened&&<button onClick={()=>select(3)}>重读冬日来信</button>}
        <p>{collection.length?(admin?'主人布置后，两个人都能在小屋里看到。':'可以同时摆放多件。取下会保留收藏，节后也能用。'):'拆礼物或用雪花兑换，就能给小屋添新装。'}</p>
        {!collection.length&&w.active&&<button onClick={()=>select(1)}>去拆礼物</button>}
        <div className="gift-grid">{collection.map(item=><article key={item.id} data-worn={!!w.equipped?.includes(item.id)}>
          <div><i>{item.icon}</i><b>{item.name}</b><small>{item.date} · {item.place}</small></div>
          {actions(item)}
        </article>)}</div>
      </div>}
    </div>}
    {page===1&&<div className="snow-shop">
      <div className="snow-box" key={draws.length}><i>{today?prizes[today.index][1]:'🎁'}</i>
      <h3>{today?'今日收藏 · '+prizes[today.index][0]:'松林礼物工坊'}</h3>
      {shop&&!today&&<button disabled={busy||balance<cost} onClick={()=>run('winterBox',{cost})}>{cost?'花 20 分拆一盒':'免费拆第一盒'}</button>}
      {today&&actions(collection.find(item=>item.id==='box-'+today.index))}
      <p>每日限一盒，首盒免费，之后每盒 20 分。装饰不重复。</p>
      <small>普通 50% · 稀有 30% · 珍藏 15% · 惊喜券 5%（{w.special?'最多一张':'本期未设置'}）。缺货或未设置时改送未拥有的装饰。</small></div>
      <div className="snow-items"><h3>每日雪花</h3>
        {w.quests.filter(q=>q.id!==3).map(q=><div className="snow-row" key={q.id}>{tasks[q.id]}<button disabled={!shop||busy||!q.done||q.claimed} onClick={()=>run('winterSnow',{index:q.id})}>{q.claimed?'已领取':q.done?'领取 ❄':'未完成'}</button></div>)}
        <Match key={w.day} {...{w,run,busy,shop}}/>
        <h3>雪花兑换</h3>
        {keepsakes.map(([name,n,icon],i)=><div className="snow-row" key={name}>{icon} {name}<button disabled={!shop||busy||w.snow<n||w.souvenirs.includes(i)} onClick={()=>run('winterTrade',{index:i})}>{w.souvenirs.includes(i)?'已收藏':n+' ❄ 兑换'}</button></div>)}
      </div>
    </div>}
    {page===3&&<Letter key={w.letter?.id} {...{w,admin,run,busy}}/>}
  </section>
}

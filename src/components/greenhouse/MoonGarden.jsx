import { useEffect, useRef, useState } from 'react'
import * as T from 'three'
import { BookHeart, Droplets, Sprout } from 'lucide-react'
import { FLOWERS } from '../../data/greenhouse'
import { STUDY_ZONE } from '../../utils/studyClock'
import { moonFlower } from './moonFlower'
import './moonGarden.css'

const dates=new Intl.DateTimeFormat('zh-CN',{timeZone:STUDY_ZONE,year:'numeric',month:'short',day:'numeric'})
const prints=new Map()
let renderer
function Portrait({species,variant=0,level=4}) {
  const ref=useRef(null)
  useEffect(()=>{
    const canvas=ref.current
    const key=[species,variant,level].join('-')
    if(!prints.has(key)){
      try {
        renderer ??= new T.WebGLRenderer({alpha:true,antialias:true})
        renderer.setSize(384,384)
        const scene=new T.Scene()
        const mesh=moonFlower(species,level,variant)
        const camera=new T.OrthographicCamera(-.65,.65,.65,-.65,.01,10)
        camera.position.set(.48,1.44,3)
        camera.lookAt(0,.5,0)
        const moon=new T.DirectionalLight(0xc8dfff,2.1)
        moon.position.set(2,3,-2)
        const warm=new T.DirectionalLight(0xffedcb,2)
        warm.position.set(-2,3,2)
        scene.add(mesh,moon,warm,new T.HemisphereLight(0xfffaff,0xfacdad,1.68))
        renderer.render(scene,camera)
        const print=document.createElement('canvas')
        print.width=print.height=384
        print.getContext('2d').drawImage(renderer.domElement,0,0)
        prints.set(key,print)
        mesh.geometry.dispose()
        mesh.material.dispose()
        renderer.renderLists.dispose()
      } catch { return }
    }
    const ctx=canvas.getContext('2d')
    ctx.clearRect(0,0,384,384)
    ctx.drawImage(prints.get(key),0,0)
  },[species,variant,level])
  return <canvas aria-hidden="true" ref={ref} width="384" height="384"/>
}

function Album({album}){
  const [selection,select]=useState(null)
  const row=album.find(item=>item.id===selection)??album[0]
  const unique=new Set(album.map(item=>item.species))
  const flower=FLOWERS[row?.species]
  return <details className="mg-book">
    <summary><BookHeart size={18}/> 月光花册 · {unique.size} 枚徽章 <span>翻阅</span></summary>
    <div className="mg-grid">{Object.entries(FLOWERS).map(([key,item])=>{
      const record=album.find(f=>f.species===key)
      return record?<button key={key} aria-pressed={row.species===key} onClick={()=>select(record.id)}>
        <Portrait species={key} variant={record.variant}/>✦ {item.name}</button>:
        <div key={key}><b>☾</b>未发现</div>
    })}</div>
    {row?<article>
      <Portrait species={row.species} variant={row.variant}/>
      <h3>{flower.name} · {flower.shades[row.variant]}</h3>
      <p>{flower.detail}</p>
      <p>{dates.format(row.plantedAt)} 播种<br/>{dates.format(row.bloomedAt)} 花开</p>
      {row.note && <p>「{row.note}」</p>}
      <select aria-label="往日花签" value={row.id} onChange={e=>select(e.target.value)}>
        {album.map(f=><option key={f.id} value={f.id}>{dates.format(f.bloomedAt)} · {FLOWERS[f.species].name} · {FLOWERS[f.species].shades[f.variant]} · +{f.points} 分</option>)}
      </select>
    </article>:<p>第一朵花入册时，就会得到它的徽章。慢慢来，不必集齐。</p>}
  </details>
}

function Harvest({plant,room,busy,tend}){
  const [note,setNote]=useState('')
  const points=Math.min(3-room.earned,FLOWERS[plant.species].points)
  return <div className="mg-harvest">
    <p>花会一直开着。想腾出花盆时，再把它收进花册。</p>
    <input value={note} maxLength={120} aria-label="纪念文字" placeholder="给这朵花留句话（选填）" onChange={e=>setNote(e.target.value)}/>
    <button className="greenhouse-primary" disabled={busy} onClick={()=>tend({type:'harvest',id:plant.id,note})}>
      收入花册，腾出花盆 · +{points} 分</button>
    <p>今日花园积分 {room.earned} / 3</p>
  </div>
}

export default function MoonGarden({room,stage,role,busy,tend,notice}){
  const {plant,album,stock,claimed,care,today,oldest}=room
  const owner=role==='owner', bloom=stage.level===4
  const flower=FLOWERS[plant?.species]
  const watered=care.some(entry=>entry.day===today && entry.role===role)
  const mystery=['藏在土里的秘密','第一抹新绿','叶片舒展开了']
  return <section className="mg" aria-labelledby="greenhouse-pot-title">
    <header><h2 id="greenhouse-pot-title">月光花园</h2><span>种子袋 · {stock}</span></header>
    <div className="mg-scene">
      <div className="mg-art" key={plant?.id+':'+stage.level}>
        <i/>{plant && <Portrait {...plant} level={stage.level}/>}
      </div>
      <div>
        <small>{plant?stage.name:'等待播种'} {flower && ' · '+flower.rarity}</small>
        <h3>{plant?flower?.name??mystery[stage.level]:'一盆松软的土'}</h3>
        <p>{bloom?flower.shades[plant.variant]+' · '+flower.detail:plant?
          care.length+' / '+plant.goal+' 次照料 · 每天浇一次，不会枯萎':'种下一颗秘密，等它自己揭晓。'}</p>
        {plant && <progress aria-label="开花进度" value={care.length} max={plant.goal}/>}
      </div>
    </div>
    {owner && !plant && stock>0 && <button className="greenhouse-primary" disabled={busy}
      onClick={()=>tend({type:'sow',seed:oldest})}><Sprout size={17}/>播种一颗神秘种子</button>}
    {plant && !bloom && (owner || plant.id==='legacy') && <button className="greenhouse-primary" disabled={busy||watered}
      onClick={()=>tend({type:'water',id:plant.id})}><Droplets size={16}/>{watered?'今天已浇水':'浇一点水'}</button>}
    {bloom && owner && <Harvest key={plant.id} {...{plant,room,busy,tend}}/>}
    {notice && <p className="greenhouse-notice" role="status">{notice}</p>}
    {owner && <div className="mg-seeds">
      <button className={plant||stock?'greenhouse-outline':'greenhouse-primary'} disabled={busy||claimed}
        onClick={()=>tend({type:'claimSeed'})}>{claimed?'今日已领取':'免费领取神秘种子'}</button>
      <p>每天免费一颗，可攒着。普通 70% · 稀有 25% · 珍稀 5%</p>
    </div>}
    <Album album={album}/>
  </section>
}

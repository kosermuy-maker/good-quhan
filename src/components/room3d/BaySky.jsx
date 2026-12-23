import { memo, useEffect, useRef } from 'react'
import { WEATHER } from './coastalWeather'

// A seeded height field keeps the same coastline across lighting changes.
// Paint the horizon once per resize/light change, not every WebGL frame.
function paint(canvas, light, weather) {
  const ctx = canvas.getContext('2d', { alpha: false })
  const w = canvas.width, h = canvas.height
  const sea = Math.floor(h * .555)
  const unit = Math.min(w, h)
  let seed = 1767
  const rand = () => (seed = Math.imul(1664525, seed) + 1013904223 >>> 0) / 4294967296
  const noise = Float32Array.from({length:65536}, rand)
  function sample(x,y) {
    const i=Math.floor(x), j=Math.floor(y)
    const k=(i+256*j)&65535
    const a=x-i, b=y-j
    const u=a*a*(3-2*a), v=b*b*(3-2*b)
    return (noise[k]*(1-u)+noise[(k+1)&65535]*u)*(1-v)
      +(noise[(k+256)&65535]*(1-u)+noise[(k+257)&65535]*u)*v
  }
  function field(x,y) {
    return sample(x,y)*.5+sample(x*2.1,y*2.1)*.26+sample(x*4,y*4)*.14+
      sample(x*8.2,y*8.2)*.07+sample(x*16,y*16)*.03
  }
  const cover=WEATHER[weather]?.cover || 0
  const mix=(a,b,t)=>a.map((c,i)=>c+(b[i]-c)*t)
  const rgb=c=>'rgb('+c.join(',')+')'
  const tone=(moon,dusk,noon)=>{
    const c=light<.36?mix(moon,dusk,light/.36):mix(dusk,noon,(light-.36)/.64)
    return mix(c,[89+75*light,111+77*light,143+66*light],cover*.38)
  }
  const top=tone([5,14,42],[55,62,116],[29,103,165])
  const mid=tone([34,59,110],[214,116,132],[111,188,224])
  const horizon=tone([150,151,192],[255,209,135],[239,234,206])
  const mist=tone([95,124,175],[249,164,130],[172,212,229])
  const deep=tone([6,21,47],[30,41,79],[9,83,111])
  const sunX=w*.812, sunY=h*(.245+Math.sin(light*Math.PI)*.157)
  const sky=ctx.createLinearGradient(0,0,0,sea)
  sky.addColorStop(0,rgb(top));sky.addColorStop(.61,rgb(mid));sky.addColorStop(1,rgb(horizon))
  ctx.fillStyle=sky
  ctx.fillRect(0,0,w,sea)
  function glow(x,y,r,color){
    const g=ctx.createRadialGradient(x,y,0,x,y,r)
    g.addColorStop(0,color);g.addColorStop(1,color.slice(0,7)+'00')
    ctx.fillStyle=g;ctx.fillRect(x-r,y-r,2*r,2*r)
  }
  const night=light<.18
  for(let i=0;i<w*.65;i++){
    const x=rand()*w,y=rand()*sea,r=rand()**6*1.45+.35
    ctx.globalAlpha=Math.max(0,1-light*4)*(1-y/sea)*(.4+rand()*.6)
    if(r>1.3)glow(x,y,6,'#b7d9ff99')
    ctx.fillStyle='#fff9ed';ctx.fillRect(x,y,r,r)
  }
  ctx.globalAlpha=1-cover*.86
  const radius=unit*.033
  glow(sunX,sunY,unit*.34,night?'#90bfff77':'#ffda8ed9')
  glow(sunX,sunY,radius*2,night?'#b8defa':'#fff3b1')
  ctx.fillStyle=night?'#fff9dc':'#fffad5'
  ctx.beginPath();ctx.arc(sunX,sunY,radius,0,Math.PI*2);ctx.fill()
  ctx.globalAlpha=1

  // Thin wind-stretched cloud banks and a brighter lower rim.
  const skyPixels=ctx.getImageData(0,0,w,sea)
  const pixels=skyPixels.data
  for(let y=0;y<sea;y++){
    const v=y/sea
    const f=1/(1.45-v)
    for(let x=0;x<w;x++){
      const k=(y*w+x)*4
      const density=field((x-w*.5)/h*4*f+10,12*f)
      const opacity=Math.min(.78,Math.max(0,(density-.545+cover*.125)*2.25))*Math.min(1,(1-v)*6)
      const rim=Math.max(0,1-Math.abs(density-.59)*6)
      const grain=(rand()-.5)*3
      for(let c=0;c<3;c++){
        const cloud=mid[c]*.76+mist[c]*.18+rim*(night?17:52)
        pixels[k+c]+=(cloud-pixels[k+c])*opacity+grain
      }
    }
  }
  ctx.putImageData(skyPixels,0,0)
  const lights=[]
  for(let layer=0;layer<5;layer++){
    const depth=layer/4
    const base=sea-(4-layer)*h*.014
    const pigment=mix(mist,deep,.16+.81*depth)
    const slope=ctx.createLinearGradient(0,base-h*.15,0,base)
    slope.addColorStop(0,rgb(pigment));slope.addColorStop(1,rgb(mix(pigment,horizon,.36*(1-depth)+.04)))
    ctx.fillStyle=slope
    for(let x=0;x<w;x++){
      const pos=x/w
      const edge=Math.abs(pos-.53)*2
      const ridge=field(x/h*(6-layer*.65)+5,layer*23+.7)
      const rise=(ridge-.36)*.33+edge*(.07+depth*.18)-depth*.235
      if(rise<=0)continue
      const y=base-rise*h
      ctx.fillRect(x,y,1,sea-y+1)
      if(layer>=3 && rand()<.42){
        const size=(.002+rand()*.012)*unit
        ctx.beginPath();ctx.moveTo(x,y-size);ctx.lineTo(x+size*.26,y+2);ctx.lineTo(x-size*.26,y+2);ctx.fill()
      }
      if(layer===4 && rand()<.25) lights.push([x,sea-rand()*Math.min(16,rise*h)])
    }
  }
  for(const [x,y] of lights){
    ctx.globalAlpha=1-light*.85
    glow(x,y,8,'#ffaf5577')
    ctx.fillStyle='#ffde87';ctx.fillRect(x,y,1+rand()*3,1.6)
  }
  ctx.globalAlpha=1
  // Reflect and refract the actual painted skyline with perspective-scaled ripples.
  const source=ctx.getImageData(0,0,w,sea).data
  const water=ctx.createImageData(w,h-sea)
  const out=water.data
  for(let y=0;y<h-sea;y++){
    const t=y/(h-sea), stride=.12+t
    const channel=mix(mist,deep,Math.min(1,.26+Math.sqrt(t)*.79))
    for(let x=0;x<w;x++){
      const k=(y*w+x)*4
      const wave=sample(x/(32*stride),Math.log(1+t*8)*97)*.66+sample(x/(9*stride),y*.72)*.34-.5
      const dx=(x-sunX)/(unit*(.02+.135*t))
      const gleam=Math.exp(-dx*dx)*(1-cover*.8)*Math.max(0,wave*4+.12)
      const sy=Math.max(0,Math.min(sea-1,Math.floor(sea-1-y*.92+wave*stride*h*.43)))
      const sx=Math.min(w-1,Math.max(0,Math.round(x+wave*stride*48)))
      const reflect=.73-.47*t
      for(let c=0;c<3;c++){
        out[k+c]=channel[c]*(1-reflect)+source[(sy*w+sx)*4+c]*reflect+
          wave*(night?23:36)+gleam*(night?125:167)*(1-c*(night ? .04 : .16))
      }
    }
  }
  for(let i=3;i<out.length;i+=4)out[i]=255
  ctx.putImageData(water,0,sea)
  if(cover){
    ctx.globalAlpha=cover*.44
    ctx.fillStyle=rgb(mist);ctx.fillRect(0,0,w,h)
  }
}

export default memo(function BaySky({light,weather}) {
  const ref=useRef(null)
  useEffect(()=>{
    const canvas=ref.current
    let timer
    const observer=new ResizeObserver(()=>{
      clearTimeout(timer)
      timer=setTimeout(()=>{
        const {clientWidth:w,clientHeight:h}=canvas
        if(!w||!h)return
        const scale=Math.min(devicePixelRatio,1.45,Math.sqrt(1250000/(w*h)))
        canvas.width=Math.round(w*scale)
        canvas.height=Math.round(h*scale)
        paint(canvas,light,weather)
      },70)
    })
    observer.observe(canvas)
    return ()=>{clearTimeout(timer);observer.disconnect()}
  },[light,weather])
  return <div className="study-model-sky" aria-hidden="true">
    <canvas ref={ref} className="bay-sky" style={{width:'100%',height:'100%'}}/>
    <div className="bay-shimmer" style={{opacity:1-(WEATHER[weather]?.cover || 0)}}>
      {Array.from({length:26},(_,i)=>{
        const depth=((i*31)%53)/53
        const x=81.2+Math.sin(i*74)*(2+depth*9)
        return <i key={i} style={{left:x+'%',top:57+depth*42+'%',width:3+depth*13,
          animationDelay:-i*.71+'s',animationDuration:2+depth*2+'s'}}/>
      })}
    </div>
  </div>
})

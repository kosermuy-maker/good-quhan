import { mountLoft } from './loftModel'
import { atticCamera } from './atticCamera'
import * as T from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import { loftRewards } from './winterRewards'
import { fir,garland } from './winter'
import { createWindowCat } from './cat'
import { prowl } from './prowl'

function texture(size, paint) {
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = size
  paint(canvas.getContext('2d'), size)
  const tex = new T.CanvasTexture(canvas)
  tex.colorSpace = T.SRGBColorSpace
  return tex
}

function skyTexture(aurora=false) {
  return texture(1024, (ctx,n) => {
    const gradient = ctx.createLinearGradient(0,0,0,n)
    ;['#0c103b','#243a88','#7567ad','#ffa881'].forEach((color,i)=>gradient.addColorStop(i/3,color))
    ctx.fillStyle = gradient
    ctx.fillRect(0,0,n,n)
    if(aurora){
      ctx.globalCompositeOperation='screen'
      for(let i=0;i<2;i++)for(let x=0;x<n;x++){
        const u=x/n,y=n*(.44+.17*i+.105*Math.sin(u*6+i)+.054*Math.cos(u*13+i))
        const light=ctx.createLinearGradient(x,y-n*.33,x,y+35)
        light.addColorStop(0,'#4dd3ff00')
        light.addColorStop(.86,i?'#9870ff':'#24ffbd')
        light.addColorStop(1,'#26dbff00')
        ctx.globalAlpha=.7+.15*Math.sin(x*.19)
        ctx.fillStyle=light
        ctx.fillRect(x,0,1,n)
      }
      ctx.globalAlpha=1
      ctx.globalCompositeOperation='source-over'
    }
    for (let i=0;i<1300;i++) {
      const x=Math.random()*n, y=Math.random()*n
      const r=Math.random()**4*3+.4
      ctx.fillStyle = i%3 ? '#fffbdf' : '#a8cbff'
      ctx.fillRect(x,y,r,r)
      if (!(i%34)) {
        ctx.fillRect(x-6,y,14,1.7)
        ctx.fillRect(x,y-7,1.7,16)
      }
    }
    for(let layer=0;layer<3;layer++){
      ctx.fillStyle=['#55538c','#343469','#242346'][layer]
      ctx.beginPath()
      ctx.moveTo(0,n)
      for(let x=0;x<=n;x+=4) ctx.lineTo(x,700+layer*93+65*Math.sin(layer+x*.011)+15*Math.cos(x*.028))
      ctx.lineTo(n,n)
      ctx.fill()
    }
  })
}

function roundWindow(background){
  return texture(background.image.width,(ctx,n)=>{
    ctx.drawImage(background.image,0,0)
    ctx.fillStyle='#fff6c8'
    ctx.shadowColor='#ffe5a2'
    ctx.shadowBlur=n*.054
    ctx.beginPath()
    ctx.arc(n*.602,n*.367,n*.08,0,Math.PI*2)
    ctx.fill()
  })
}

export function buildAttic(canvas, state, select, toggleSeat, capture, animate, reset) {
  const renderer = new T.WebGLRenderer({canvas, antialias:true})
  const gl=renderer.getContext()
  const info=gl.getExtension('WEBGL_debug_renderer_info')
  const software=info && /swiftshader|llvmpipe|software/i.test(gl.getParameter(info.UNMASKED_RENDERER_WEBGL))
  renderer.setPixelRatio(Math.min(devicePixelRatio,software ? .85 : innerWidth < 850 ? 1.25 : 1.55))
  const scene = new T.Scene()
  const camera = new T.PerspectiveCamera(45,1,.05,50)
  capture.current=()=>{
    renderer.render(scene,camera)
    canvas.toBlob(blob=>{
      if(!blob)return
      const link=document.createElement('a')
      link.download='月光小屋-'+new Date(Date.now()+28800000).toISOString().slice(0,10)+'.png'
      link.href=URL.createObjectURL(blob)
      link.click()
      setTimeout(()=>URL.revokeObjectURL(link.href),30000)
    })
  }
  const reduced = matchMedia('(prefers-reduced-motion: reduce)')
  const targets = []
  const tree=fir(), fairy=garland()
  tree.position.set(-2.48,.04,-1.78)
  tree.scale.setScalar(.74)
  fairy.position.set(0,2.98,-2.34)
  tree.userData.action=()=>state.current.showWinter?.()
  scene.add(tree,fairy)
  const materials = new Map()
  function mesh(geo,color,x,y,z,action) {
    if(!color.isMaterial && !materials.has(color)) materials.set(color,new T.MeshStandardMaterial({color,roughness:.86}))
    const obj = new T.Mesh(geo,color.isMaterial ? color : materials.get(color))
    obj.position.set(x,y,z)
    scene.add(obj)
    if(action){obj.userData.action=action;targets.push(obj)}
    return obj
  }
  const box=(x,y,z,w,h,d,color,r=0,action)=>mesh(r ? new RoundedBoxGeometry(w,h,d,2,r) : new T.BoxGeometry(w,h,d),color,x,y,z,action)
  const ball=(x,y,z,r,color)=>mesh(new T.SphereGeometry(r,16,12),color,x,y,z)
  const beam=0x63352b, gold=0xefab57, ivory=0xffe2ae, jade=0x397076
  const nightSky=skyTexture()
  const arrange=loftRewards(scene)
  let polar,polarWindow
  const daySky=texture(512,(c,n)=>{
    const g=c.createLinearGradient(0,0,0,n)
    g.addColorStop(0,'#60a8e7');g.addColorStop(1,'#ffebbc');c.fillStyle=g;c.fillRect(0,0,n,n)
  })
  const sky=new T.MeshBasicMaterial({map:roundWindow(nightSky),side:T.DoubleSide})
  sky.userData.night=sky.map
  sky.userData.day=roundWindow(daySky)
  scene.background=nightSky
  const roofGlass=new T.MeshBasicMaterial({map:nightSky.clone(),side:T.DoubleSide})
  // Peel the near roof away as the camera moves across the gable.
  // The beams stay in place and the overview keeps its own material.
  const cut=new T.Plane(new T.Vector3(0,0,-1),3.4)
  renderer.localClippingEnabled=true
  roofGlass.clippingPlanes=[cut]
  roofGlass.map.repeat.set(.82,.28)
  roofGlass.map.offset.set(.11,.69)
  box(2.25,3.965,0,3.31,.035,6.2,roofGlass).rotation.z=-.61
  box(2.25,3.89,0,.075,.07,6.2,beam)
  // Round gable window, brass trim and radial panes.
  mesh(new T.CircleGeometry(1.02,64),sky,0,4,-2.91)
  const paper=[]
  for(let i=0;i<8;i++){
    const x=(i%4-1.5)*1.19,y=i<4?1.99:.9
    const card=box(x,y,-2.61,1.01,.91,.05,new T.MeshStandardMaterial(),.02,()=>select(i+1))
    card.rotation.z=Math.sin(i*3.7)*.06
    paper.push(card)
    ball(x,y+.36,-2.54,.06,i%2?0xb03932:gold)
  }
  const glow=texture(64,c=>{
    const g=c.createRadialGradient(32,32,0,32,32,32)
    g.addColorStop(0,'#fff8b5');g.addColorStop(.22,'#ffb13388');g.addColorStop(1,'#ff8f2200')
    c.fillStyle=g;c.fillRect(0,0,64,64)
  })
  const halo=new T.SpriteMaterial({map:glow,blending:T.AdditiveBlending,depthWrite:false})
  const bulb=new T.MeshBasicMaterial({color:0xffed9c})
  for(const s of [-1,1]){
    const wire=[]
    for(let i=0;i<=13;i++){
      const u=i/13,x=s*(.88+3.45*u),y=3.48-1.19*u-.5*Math.sin(u*Math.PI)
      wire.push(new T.Vector3(x,y,-2.42))
      ball(x,y-.06,-2.42,.05,bulb)
      const sprite=new T.Sprite(halo)
      sprite.position.set(x,y-.06,-2.36);sprite.scale.setScalar(.55);scene.add(sprite)
    }
    mesh(new T.TubeGeometry(new T.CatmullRomCurve3(wire),26,.015,5),beam,0,0,0)
    const lamp=new T.PointLight(0xffa147,6,6)
    lamp.position.set(s*2.6,2.27,-1.55);scene.add(lamp)
  }
  function simpleRoom(){
    const timber = texture(256,(c,n)=>{
      c.fillStyle='#ffeddb'
      c.fillRect(0,0,n,n)
      for(let i=0;i<140;i++){
        c.fillStyle='rgba(73,24,19,'+Math.random()*.18+')'
        c.fillRect(Math.random()*n-90,Math.random()*n,180,Math.random()*3)
      }
    })
    const plank=[0xad6542,0xa35b3f,0x935134].map(color=>new T.MeshStandardMaterial({map:timber,color}))
    for(let i=0;i<19;i++)box(0,-.09,-2.9+i*.35,9,.17,.346,plank[i%3])
    for(let i=0;i<18;i++){
      const y=.15+i*.3
      const width=Math.min(9,(5.58-y)*2.9)
      box(0,y,-3.05,width,.294,.16,plank[i%3])
    }
    for(const s of [-1,1]){
      box(s*4.46,1.15,0,.16,2.3,6.2,beam)
      for(const z of [-2.84,-.5,2.1]){
        box(s*2.24,3.87,z,5.64,.22,.24,beam,.025).rotation.z=-s*.61
        box(s*4.28,1.21,z,.26,2.42,.28,beam)
      }
      for(let i=0;i<10;i++){
        const x=.22+i*.45
        const glass=i>=2 && i<8 && s===1
        if(!glass) box(s*x,5.54-x*.70,0,.55,.1,6.2,plank[i%3]).rotation.z=-s*.61
      }
    }
    box(0,5.34,0,.24,.31,6.3,beam)
    for(const r of [1,1.12])mesh(new T.TorusGeometry(r,.056,8,56),r===1?gold:beam,0,4,-2.85)
    for(const a of [0,Math.PI/2])box(0,4,-2.82,2,.052,.074,beam).rotation.z=a
    box(0,1.44,-2.82,5.18,2.56,.22,beam,.06)
    box(0,1.44,-2.69,4.94,2.34,.08,0xbf8750)
    // Low bookcase with alternating bindings and gold spine bands.
    for(const s of [-1,1]){
      const x=s*3.43
      for(const y of [.08,.79,1.5])box(x,y,-2.33,1.45,.1,.72,beam,.03)
      for(const dx of [-.68,.68])box(x+dx,.78,-2.33,.09,1.4,.7,beam)
      for(let i=0;i<14;i++){
        const xx=x-.54+i%7*.18,y=.13+Math.floor(i/7)*.71,h=.43+.15*Math.sin(i*4)**2
        box(xx,y+h/2,-2.26,.16,h,.44,[jade,0xb14338,ivory,0x53738c,gold][i%5],.015)
        box(xx,y+h-.09,-2.03,.14,.025,.02,gold)
      }
      mesh(new T.CylinderGeometry(.21,.15,.3),jade,x,1.7,-2.36)
      for(let i=-2;i<=2;i++){
        const leaf=ball(x+i*.125,1.98,-2.4+i*.08,.12,0x608757)
        leaf.scale.y=2.4;leaf.rotation.z=-i*.52
      }
    }
    for(let i=0;i<4;i++){
      const rug=mesh(new T.CylinderGeometry(1,1,.02,64),[0x912e3f,ivory,0xa94c41,0xbf6252][i],0,.018+i*.019,.64)
      rug.scale.set(3.3-i*.14,1,1.94-i*.1)
    }
    for(let i=0;i<24;i++){
      const a=i*Math.PI/12
      box(2.71*Math.sin(a),.09,.64+1.36*Math.cos(a),.13,.015,.13,ivory).rotation.y=a+.78
    }
    const sofa=new T.Group()
    scene.add(sofa)
    sofa.position.set(-3.06,0,.32)
    sofa.rotation.y=1.19
    sofa.scale.setScalar(.89)
    const seat=(x,y,z,w,h,d,c,r)=>sofa.add(box(x+2.48,y,z,w,h,d,c,r,toggleSeat))
    seat(-2.48,.35,.08,3.1,.5,1.52,jade,.19)
    seat(-2.48,.96,-.5,3.12,1.25,.44,jade,.2)
    for(const x of [-3.85,-1.11])seat(x,.69,.09,.4,.84,1.53,jade,.19)
    for(const x of [-3.05,-1.91])seat(x,.66,.2,1.13,.27,1.19,0x61918a,.11)
    for(const x of [-3.22,-2.2])seat(x,1.12,-.06,.76,.73,.32,x===-3.22?gold:ivory,.15).rotation.z=x===-3.22?.22:-.14
    seat(-1.68,.81,.42,.73,.07,.89,0xd37242,.03)
    seat(-1.68,.55,.85,.73,.59,.07,0xd37242,.03)
    for(let i=0;i<9;i++)sofa.add(box(.49+.077*i,.26,.88,.025,.17,.02,ivory))
    const bed=mesh(new T.CylinderGeometry(.89,.78,.24,44),0xb47048,2.58,.16,.54)
    bed.scale.z=.83
    mesh(new T.TorusGeometry(.77,.12,10,44),ivory,2.58,.34,.54).rotation.x=Math.PI/2
    mesh(new T.CylinderGeometry(.7,.7,.1,44),0xca7661,2.58,.3,.54)
    // A brass trophy on the right bookcase opens the same ledger as the toolbar.
    const trophy=new T.MeshStandardMaterial({color:0xffc45f,metalness:.24,roughness:.33,emissive:0x67340c})
    const ledger=()=>state.current.showBook()
    box(2.95,1.62,-1.93,.48,.14,.39,beam,.025,ledger)
    box(2.95,1.76,-1.93,.11,.19,.11,trophy,0,ledger)
    mesh(new T.CylinderGeometry(.235,.083,.32,18),trophy,2.95,1.99,-1.93,ledger)
    for(const x of [2.73,3.17])mesh(new T.TorusGeometry(.10,.024,6,18),trophy,x,2,-1.93,ledger)
  }
  const unmountLoft=mountLoft(scene,false,model=>{
    const ceiling=model.getObjectByName('Ceiling')
    ceiling.material=ceiling.material.clone()
    ceiling.material.clippingPlanes=[cut]
    for(const name of ['Settee','SetteeTrim','Prize']){
      const node=model.getObjectByName(name)
      node.userData.action=name==='Prize' ? ()=>state.current.showBook() : toggleSeat
      targets.push(node)
    }
  },simpleRoom)
  const cat=createWindowCat()
  scene.add(cat.group)
  cat.group.scale.setScalar(1.34)
  cat.group.userData.action=()=>cat.changePose()
  targets.push(cat.group)
  const ambient=new T.HemisphereLight(0xffebff,0xd29288,1.1)
  const key=new T.DirectionalLight(0xffdcba,1.2)
  key.position.set(2,5,3)
  scene.add(ambient,key)
  const flakes=new T.BufferGeometry()
  const pos=new T.Float32BufferAttribute(new Float32Array(180*3),3)
  flakes.setAttribute('position',pos)
  const snow=new T.Points(flakes,new T.PointsMaterial({size:.033,color:0xffffff}))
  const rain=new T.LineSegments(flakes,new T.LineBasicMaterial({color:0xc4eaff}))
  snow.frustumCulled=rain.frustumCulled=false
  scene.add(snow,rain)
  const ray=new T.Raycaster()
  function click(e){
    const r=canvas.getBoundingClientRect()
    ray.setFromCamera({x:(e.clientX-r.left)/r.width*2-1,y:1-(e.clientY-r.top)/r.height*2},camera)
    let hit=ray.intersectObjects(targets,true)[0]?.object
    while(hit && !hit.userData.action)hit=hit.parent
    hit?.userData.action()
  }
  const orbit=atticCamera(canvas,camera,reset.current,click)
  let seated=false
  const resize=new ResizeObserver(()=>{
    const {clientWidth:w,clientHeight:h}=canvas
    if(!w||!h)return
    renderer.setSize(w,h,false)
    camera.aspect=w/h;camera.updateProjectionMatrix()
  })
  resize.observe(canvas)
  let frame,last=-1000,blend=0,signature=''
  const night=new T.Color(0x737fff),day=new T.Color(0xfff0cb)
  function draw(ms){
    frame=requestAnimationFrame(draw)
    if(!state.current.active||document.hidden||(!orbit.dirty && ms-last<(reduced.matches?150:software?80:32)))return
    last=ms
    const {light,weather,cards,seat}=state.current
    const t=reduced.matches?0:ms/1000
    const w=state.current.winter
    const equipped=w?.equipped
    arrange(equipped)
    cat.group.userData.scarf=equipped?.includes('box-6')
    tree.visible=!!(w?.active||w?.owned.length||w?.opened)
    fairy.visible=cat.group.userData.festive=!!w?.active
    if(tree.visible){
      tree.hang(w.hung,t)
      if(!targets.includes(tree))targets.push(tree)
    }
    const ids=cards.map(c=>c.slot+c.id).join(',')+'!'
    if(ids!==signature){
      signature=ids
      paper.forEach(({material},i)=>{
        const note=cards.find(c=>c.slot===i+1)
        material.map?.dispose()
        material.map=texture(256,(c,n)=>{
          c.fillStyle=note?(note.atLamp?'#ffce88':'#fff3d5'):'#cb9d72'
          c.fillRect(0,0,n,n)
          c.fillStyle=note?'#663932':'#986241'
          c.textAlign='center'
          if(!note){c.font='52px serif';c.fillText('✦',128,150);return}
          c.font='bold 24px serif'
          const chars=Array.from(note.body.replace(/\s/g,' '))
          for(let j=0;j<4;j++)c.fillText(chars.slice(j*8,j*8+8).join(''),128,82+j*34)
          c.font='18px serif'
          c.fillText(new Date(note.sentAt).toLocaleDateString('zh-CN',{timeZone:'Asia/Shanghai'}),128,226)
        })
        material.needsUpdate=true
      })
    }
    const cloudy=weather!=='sun'
    sky.color.setScalar(cloudy ? .65 : 1)
    scene.background=light>.48?daySky:nightSky
    sky.map=light>.48?sky.userData.day:sky.userData.night
    if(equipped?.includes('box-10')){
      polar??=skyTexture(true)
      polarWindow??=roundWindow(polar)
      sky.map=polarWindow
      sky.color.setScalar(1)
      scene.background=polar
    }
    if(roofGlass.map.image!==scene.background.image){
      roofGlass.map.dispose()
      roofGlass.map=scene.background.clone()
      roofGlass.map.repeat.set(.82,.28)
      roofGlass.map.offset.set(.11,.69)
    }
    roofGlass.color.copy(sky.color)
    ambient.color.lerpColors(night,day,light)
    ambient.intensity=1.12+light*.7
    key.intensity=1.17+light*(cloudy ? .4 : 1.3)
    key.color.setHex(light>.1 && light<.55?0xff9951:0xffdeca)
    snow.visible=weather==='snow';rain.visible=weather==='rain'
    if(snow.visible||rain.visible){
      for(let i=0;i<90;i++){
        const x=((i*37)%91)/45-1,y=1-2*((i*.347+t*(snow.visible ? .17 : .95))%1)
        const z=x*x+y*y<.89?-2.87:-4
        pos.setXYZ(i*2,x,y+4,z)
        pos.setXYZ(i*2+1,x+.02,y+4+(rain.visible ? .12 : .02),z)
      }
      pos.needsUpdate=true
    }
    const walk=prowl(t,reduced.matches,2.26,.26)
    cat.group.position.set(2.58-walk.offset,.36+walk.rise,.54+walk.offset*.43)
    cat.group.rotation.y=walk.reverse?-.35:Math.PI+.92
    cat.update(walk.asleep||reduced.matches,t,reduced.matches,.15,walk.stride)
    blend+=(Number(seat)-blend)*(reduced.matches?1:.11)
    if(seat!==seated){seated=seat;orbit.clear()}
    orbit.update(blend)
    cut.constant=orbit.roofCut
    renderer.render(scene,camera)
  }
  animate.current=active=>{
    if(!active){
      orbit.clear()
      cancelAnimationFrame(frame)
      frame=null
    }else if(frame==null){
      last=-1000
      frame=requestAnimationFrame(draw)
    }
  }
  animate.current(state.current.active)
  return ()=>{
    unmountLoft()
    animate.current=null
    cancelAnimationFrame(frame);resize.disconnect();orbit.dispose()
    cat.dispose()
    capture.current=null
    const resources=new Set([nightSky,daySky,sky.userData.day,sky.userData.night,polar,polarWindow])
    scene.traverse(obj=>{
      resources.add(obj.geometry)
      for(const m of [obj.material].flat()){resources.add(m);resources.add(m?.map)}
    })
    resources.forEach(r=>r?.dispose())
    renderer.dispose()
  }
}

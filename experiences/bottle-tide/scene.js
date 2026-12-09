import * as T from 'three'
import {v,mesh,texture,rand,waterY,makeCradle,makeCork,makeIsland,makeTower,makeBoat,makeChest,marineLife} from './miniatures.js'

const profile=[
  [-4.08,.0],[-4.075,.55],[-4.045,1.00],[-3.99,1.30],[-3.90,1.48],[-3.77,1.58],[-3.57,1.633],
  [-3.29,1.67],[-2.86,1.688],[-.73,1.688],[1.75,1.672],[2.16,1.626],[2.42,1.520],
  [2.62,1.335],[2.79,1.105],[2.95,.864],[3.12,.704],[3.34,.622],[3.68,.617],[3.84,.62],[3.96,.628],[4.03,.616],
]
const ringSegments=104
const radius=(x)=>{
  for(let i=1;i<profile.length;i++){
    if(x<=profile[i][0]){const [x1,y1]=profile[i-1],[x2,y2]=profile[i];return T.MathUtils.lerp(y1,y2,T.MathUtils.clamp((x-x1)/(x2-x1),0,1))}
  }
  return profile.at(-1)[1]
}
const surfacePoint=(x,a,offset=0)=>{ const r=radius(x)+offset;return v(x,Math.cos(a)*r,Math.sin(a)*r) }
const waveGLSL=`
  float wave(vec2 p,float t){
    return .016*sin(p.x*3.4+p.y*4.8+t*1.5)
    +.011*sin(p.x*7.7-p.y*2.7-t*1.65)+.005*sin(p.x*11.2+p.y*9.3+t*.9);
  }
`
const atmosphere={value:0}
const seconds={value:0}
const diveMix={value:0}
function geom(pos,indices,cols) {
  const g=new T.BufferGeometry()
  g.setAttribute('position',new T.Float32BufferAttribute(pos,3))
  if(cols)g.setAttribute('color',new T.Float32BufferAttribute(cols,3))
  g.setIndex(indices);g.computeVertexNormals();return g
}
function ringSkin(rows,segments,start,end,cap=false){
  const pos=[],indices=[]
  for(let i=0;i<rows.length;i++){
    const [x,r]=rows[i], [a,b]=[start(r),end(r)]
    for(let j=0;j<=segments;j++){
      const angle=T.MathUtils.lerp(a,b,j/segments)
      pos.push(x,Math.cos(angle)*r,Math.sin(angle)*r)
      if(i<rows.length-1&&j<segments){const p=i*(segments+1)+j,h=p+segments+1;indices.push(p,p+1,h,p+1,h+1,h)}
    }
  }
  const g=geom(pos,indices)
  if(cap){
    const ns=g.attributes.normal
    for(let i=0;i<rows.length;i++){
      const k=i*(segments+1),n=v(0,0,0).fromBufferAttribute(ns,k).add(v(0,0,0).fromBufferAttribute(ns,k+segments)).normalize()
      ns.setXYZ(k,...n);ns.setXYZ(k+segments,...n)
    }
  }
  return g
}
function shader(vert,frag,ops={}){
  return new T.ShaderMaterial({vertexShader:vert,fragmentShader:frag,uniforms:{seconds,night:atmosphere,dive:diveMix},...ops})
}
function glass(parent) {
  const g=ringSkin(profile,ringSegments,()=>0,()=>Math.PI*2,true)
  const reflection=shader(`
    varying vec3 norm,scenePos,localP;
    void main(){
      vec4 wp=modelMatrix*vec4(position,1.);
      scenePos=wp.xyz;norm=normalize(mat3(modelMatrix)*normal);localP=position;
      gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
    }
  `,`
    uniform float night;varying vec3 norm,scenePos,localP;
    void main(){
      vec3 n=normalize(norm),look=normalize(cameraPosition-scenePos);
      float rim=pow(1.-max(0.,dot(n,look)),2.5);
      vec3 refl=reflect(-look,n);
      float soft=pow(max(0.,dot(refl,normalize(vec3(.22,.86,1.)))),15.);
      float bright=pow(max(0.,dot(refl,normalize(vec3(-.37,.94,.55)))),105.);
      float cool=pow(max(0.,dot(refl,normalize(vec3(.34,-.28,.57)))),33.);
      float bands=.016+.04*soft + .21*bright + .048*cool;
      vec3 c=mix(vec3(.25,.65,.63),vec3(.64,.88,.91),clamp(rim*.65+soft*.64+bright,0.,1.));
      c=mix(c,mix(vec3(.91,.62,.41),vec3(.35,.57,.88),night),bright*.55);
      gl_FragColor=vec4(c,(rim*.34+bands)*(.84+.16*step(-.28,localP.y)));
      #include <colorspace_fragment>
    }
  `,{transparent:true,depthWrite:false})
  mesh(g,reflection,parent).renderOrder=14
  function line(x1,x2,a0,dr,r,color,opacity){
    const points=[]
    for(let i=0;i<=25;i++){const t=i/25;points.push(surfacePoint(T.MathUtils.lerp(x1,x2,t),a0+dr*Math.sin(t*Math.PI),.006))}
    const mat=new T.MeshBasicMaterial({color,transparent:true,opacity,depthWrite:false})
    mesh(new T.TubeGeometry(new T.CatmullRomCurve3(points),42,r,6,false),mat,parent).renderOrder=15
  }
  line(-3.58,1.2,.98,-.046,.011,0xfff4cd,.37)
  line(-3.42,1.70,1.035,-.028,.0039,0xfae5cf,.43)
  line(-3.64,-2.94,2.61,.075,.015,0xa2e7df,.70)
  line(1.68,2.75,.99,-.06,.012,0xfbe0bb,.43)
  line(-1.4,2.15,2.62,.119,.005,0xace1d9,.41)
  for(const [x,r,tube,col,a] of [[-3.78,1.581,.018,0xc4ebd8,.28],[3.925,.637,.050,0xb7ded8,.54],
    [4.016,.636,.043,0xb9e4da,.58],[3.857,.619,.023,0xf4e5c6,.47],[4.048,.594,.012,0xe1eee0,.55]]){
    const lip = mesh(new T.TorusGeometry(r,tube,9,68), new T.MeshStandardMaterial({
      color:col,transparent:true,opacity:a,depthWrite:false,roughness:.30,metalness:.13,
    }),parent,x,0,0)
    lip.rotation.y=Math.PI/2;lip.renderOrder=13
  }
  // Small air-catching ribbon along the outer heel, not a wireframe outline.
  const fleckMat=new T.MeshBasicMaterial({ color:0xecf5d9,transparent:true,opacity:.62,depthWrite:false })
  const anchor=surfacePoint(-3.49,.94,.015)
  const glint=mesh(new T.SphereGeometry(.022,10,8),fleckMat,parent,...anchor)
  glint.scale.set(2.4,.65,.75);glint.renderOrder=16
}
function water(parent){
  const fresnel=`
    float lines(vec2 p){
      vec2 g=sin(p*.77) + cos(p.yx*.92 + vec2(.4,1.2))*1.76;
      return 1.-smoothstep(.018,.24,abs(sin(p.x*.90 + g.x*1.7)+sin(p.y*.86 + g.y*1.9)));
    }
  `
  const volumeRows=profile.filter(p=>p[1]>.48).map(([x,r])=>[x+.002,Math.max(.36,r-.058)])
  const underwater=ringSkin(volumeRows,82,r=>Math.acos(waterY/r),r=>Math.PI*2-Math.acos(waterY/r))
  const seaWall=shader(`
    varying vec3 p,n,wp;void main(){p=position;n=normalize(mat3(modelMatrix)*normal);wp=(modelMatrix*vec4(position,1.)).xyz;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}
  `,`
    varying vec3 p,n,wp;uniform float seconds,night,dive;
    ${fresnel}
    void main(){
      float height=clamp((p.y+1.63)/1.47,0.,1.);
      float rim=pow(1.-max(0.,dot(normalize(n),normalize(cameraPosition-wp))),3.);
      vec3 deep=mix(vec3(.022,.23,.31),vec3(.026,.12,.25),night);
      vec3 top=mix(vec3(.075,.74,.60),vec3(.05,.50,.68),night);
      float gleam=pow(height,10.)*.26 + lines(vec2(p.x,p.y)*16.+vec2(seconds*.55,-seconds*.30))*.032;
      vec3 c=mix(deep,top,pow(height,.95))+vec3(.3,.85,.72)*gleam;
      float tide=pow(height,14.);
      gl_FragColor=vec4(c,(.22+rim*.26+tide*.19)*(1.-dive*.38));
      #include <colorspace_fragment>
    }
  `,{transparent:true,depthWrite:false})
  mesh(underwater,seaWall,parent).renderOrder=5
  const pos=[],ix=[], x0=-4.059,x1=3.75, nx=114,nz=36
  for(let i=0;i<=nx;i++){
    const x=x0+(x1-x0)*i/nx
    const r=Math.max(.23,radius(x)-.065), width=Math.sqrt(r*r-waterY*waterY)
    for(let j=0;j<=nz;j++){
      pos.push(x,waterY,(j/nz*2-1)*width)
      if(i<nx&&j<nz){const k=i*(nz+1)+j;ix.push(k,k+1,k+nz+1,k+1,k+nz+2,k+nz+1)}
    }
  }
  const surf=shader(`
    ${waveGLSL}
    varying vec3 p,wp;uniform float seconds;
    void main(){p=position;p.y+=wave(p.xz,seconds);
      vec4 world=modelMatrix*vec4(p,1.);wp=world.xyz;gl_Position=projectionMatrix*viewMatrix*world;}
  `,`
    uniform float seconds,night,dive;varying vec3 p,wp;
    ${waveGLSL}
    ${fresnel}
    void main(){
      vec3 n=normalize(vec3(
        wave(p.xz-vec2(.03,0.),seconds)-wave(p.xz+vec2(.03,0.),seconds),.06,
        wave(p.xz-vec2(0.,.03),seconds)-wave(p.xz+vec2(0.,.03),seconds)));
      vec3 ray=normalize(cameraPosition-wp);
      float angle=abs(dot(ray,n));
      float shine=pow(max(0.,dot(reflect(-normalize(vec3(-.03,.92,.40)),n),ray)),11.);
      float lace=lines(vec2(p.x*13.,p.z*25.)+vec2(seconds*.53,-seconds*.48));
      float coarse=.45+.43*sin(p.x*2.9+p.z*4.6+seconds*.65);
      vec3 c=mix(vec3(.024,.48,.41),vec3(.03,.35,.52),night);
      c=mix(c,vec3(.38,.91,.78),pow(angle,.7)*.62+lace*.22);
      c+=vec3(1.,.60,.28)*shine*.17+vec3(.22,.44,.38)*lace*coarse;
      gl_FragColor=vec4(c,(.37+lace*.15+shine*.22)*(1.-dive*.46));
      #include <colorspace_fragment>
    }
  `, {transparent:true,depthWrite:false,side:T.DoubleSide})
  mesh(geom(pos,ix),surf,parent).renderOrder=4
  // Crisp pale meniscus makes the vessel read as filled, not two painted hemispheres.
  for(const sign of [-1,1]){
    const points=[]
    for(let i=0;i<=92;i++){
      const x=T.MathUtils.lerp(x0,x1,i/92), r=Math.max(.24,radius(x)-.060)
      points.push(v(x,waterY+.004+.006*Math.sin(x*5),sign*Math.sqrt(r*r-waterY*waterY)))
    }
    const line=new T.Line(new T.BufferGeometry().setFromPoints(points),new T.LineBasicMaterial({color:0xa3f8d5,transparent:true,opacity:sign>0?.69:.41,depthWrite:false}))
    line.renderOrder=6;parent.add(line)
  }
}
const seafloor=(x,z)=>{
  const r=Math.max(.53,radius(x)-.050)
  return -Math.sqrt(Math.max(.16,r*r-z*z))+.095+.024*Math.sin(7.7*x+3*z)+.042*Math.cos(4.1*z+2.8*x)
}
function sediment(parent){
  const pos=[],ix=[],cols=[],n=60,m=32
  for(let i=0;i<=n;i++){
    const x=T.MathUtils.lerp(-3.91,2.73,i/n),r=radius(x)-.06
    const width=Math.min(1.44,Math.sqrt(Math.max(.5,r*r-.40))*.98)
    for(let j=0;j<=m;j++){
      const z=(j/m*2-1)*width,y=seafloor(x,z)
      const c=new T.Color(0x6fb5a2)
        .lerp(new T.Color(0xb8b08a),.3+.22*Math.cos(z*2.6+x*2.3)+.13*Math.sin(x*4.7))
        .multiplyScalar(.82+.16*Math.sin(x*3+z*2.9)**2+.05*Math.sin(j*2+i*.6))
      pos.push(x,y,z);cols.push(c.r,c.g,c.b)
      if(i<n&&j<m){const k=i*(m+1)+j;ix.push(k,k+1,k+m+1,k+1,k+m+2,k+m+1)}
    }
  }
  mesh(geom(pos,ix,cols),new T.MeshStandardMaterial({vertexColors:true,roughness:.93,side:T.DoubleSide}),parent)
}
function ground(scene){
  const alpha=texture(128,128,(c,w,h)=>{
    const g=c.createRadialGradient(w/2,h/2,4,w/2,h/2,w/2)
    g.addColorStop(0,'#151120c7');g.addColorStop(.51,'#1c102cca');g.addColorStop(.84,'#20172e52');g.addColorStop(1,'#22152d00')
    c.fillStyle=g;c.fillRect(0,0,w,h)
  })
  const shadow=mesh(new T.PlaneGeometry(12,5.9),new T.MeshBasicMaterial({map:alpha,transparent:true,depthWrite:false}),scene,-.34,-.076,.28)
  shadow.rotation.x=-Math.PI/2;shadow.renderOrder=1
  const back=mesh(new T.PlaneGeometry(10.7,3.95),new T.MeshBasicMaterial({map:alpha,transparent:true,opacity:.46,depthWrite:false}),scene,-.62,-.07,-.66)
  back.rotation.x=-Math.PI/2;back.renderOrder=1
}
export function createTideScene(stage,{embedded=false,onPick,onArrive,onLoad,onLost}={}){
  const scene=new T.Scene()
  const compact=matchMedia('(max-width: 700px)').matches
  const reduced=matchMedia('(prefers-reduced-motion: reduce)')
  const renderer=new T.WebGLRenderer({alpha:true,antialias:true,powerPreference:'default'})
  renderer.setPixelRatio(Math.min(compact?1.45:1.7,devicePixelRatio||1))
  renderer.outputColorSpace=T.SRGBColorSpace;renderer.toneMapping=T.ACESFilmicToneMapping;renderer.toneMappingExposure=1.21
  renderer.setClearColor(0,0)
  const canvas=renderer.domElement;canvas.tabIndex=0
  canvas.setAttribute('aria-label','三维玻璃瓶。拖动或用方向键旋转。邮局按钮也可操作场景。')
  stage.prepend(canvas)
  const camera=new T.OrthographicCamera(-5,5,2.85,-2.85,.1,70)
  const daylight=new T.DirectionalLight(0xffddb5,3.08);daylight.position.set(-3.8,8,5.2);scene.add(daylight)
  const sky=new T.HemisphereLight(0xc1f0f0,0x927087,1.85);scene.add(sky)
  const rim=new T.DirectionalLight(0xb6e7fa,1.95);rim.position.set(4.0,3.1,-3.2);scene.add(rim)
  const amber=new T.PointLight(0xffbc72,15.6,8,2);amber.position.set(4.35,4.45,1.4);scene.add(amber)
  ground(scene);makeCradle(scene)
  const bottle=new T.Group();bottle.position.set(0,2.115,0);scene.add(bottle)
  glass(bottle);water(bottle);sediment(bottle);makeCork(bottle,.62)
  const {island,postWindow}=makeIsland(bottle)
  const tower= makeTower(island), boat=makeBoat(bottle), chest=makeChest(bottle,seafloor)
  const {swimmers,bubbles,bubblePose}=marineLife(bottle,seafloor)
  const bubbleOffsets=Array.from({length:22},(_,i)=>{const r=rand(89+i*8879);return [r(),r(),r(),r()]})
  const wake = new T.Group();boat.add(wake)
  const wakeMat=new T.MeshBasicMaterial({color:0xe0fff0,transparent:true,opacity:0,depthWrite:false,side:T.DoubleSide})
  for(let i=0;i<2;i++){
    const q= mesh(new T.RingGeometry(.101,.113,24,1,.28,2.58),wakeMat,wake,-.49-.158*i,-.025,0)
    q.rotation.set(-Math.PI/2,0,Math.PI/2);q.scale.set(1.08,1.29+i*.4,1);q.renderOrder=8
  }
  const route=new T.CatmullRomCurve3([
    v(.08,waterY+.012,.84),v(.98,waterY+.012,1.04),v(1.93,waterY+.012,.67),v(2.11,waterY+.012,-.18),
    v(1.07,waterY+.012,-.96),v(.13,waterY+.012,-.88),v(-.40,waterY+.012,-.26),
    v(-.22,waterY+.012,.57),v(.08,waterY+.012,.84),
  ],false,'centripetal')
  let yaw=.105,pitch=.198,targetYaw=yaw,targetPitch=pitch,aspect=1,zoom=1,
      isNight=false,dive=false,lamp=false,opened=false,launchedAt=null,arrived=false,openAmount=0,boatProgress=0
  const worldLook=v(0,0,0), chart=[0xf9d6ad,0x8aaedb].map(c=>new T.Color(c)), skyColors=[0xd2f3ed,0xa7c5f4].map(c=>new T.Color(c))
  const setBox=()=>{
    const {clientWidth:w,clientHeight:h}=stage
    if(!w||!h)return
    aspect=w/h;renderer.setSize(w,h,false)
  }
  let pointer=null
  const targets=[]
  const invis=new T.MeshBasicMaterial({visible:false})
  const target=(parent,id,s,x,y,z)=>{
    const a=mesh(new T.BoxGeometry(...s),invis,parent,x,y,z);a.userData.action=id;targets.push(a)
  }
  target(tower.tower,'lamp',[.49,1.32,.52],0,.70,0)
  target(boat,'boat',[1.06,.78,.40],.02,.38,0)
  target(chest.chest,'chest',[.76,.52,.56],0,.235,0)
  const ray=new T.Raycaster(),pointerVec=new T.Vector2()
  const hit=(e)=>{
    const r=canvas.getBoundingClientRect()
    pointerVec.set((e.clientX-r.left)/r.width*2-1,1-(e.clientY-r.top)/r.height*2)
    ray.setFromCamera(pointerVec,camera)
    return ray.intersectObjects(targets,false)[0]?.object.userData.action
  }
  canvas.addEventListener('pointerdown',(e)=>{
    if(!e.isPrimary||e.button!==0)return
    pointer={id:e.pointerId,x:e.clientX,y:e.clientY,yaw:targetYaw,pitch:targetPitch,drag:false}
    canvas.setPointerCapture(e.pointerId)
  })
  canvas.addEventListener('pointermove',(e)=>{
    if(!pointer){if(e.pointerType==='mouse')canvas.classList.toggle('pointing',!!hit(e));return}
    if(e.pointerId!==pointer.id)return
    const dx=e.clientX-pointer.x,dy=e.clientY-pointer.y
    if(Math.hypot(dx,dy)>5)pointer.drag=true
    if(pointer.drag){
      canvas.classList.add('dragging')
      targetYaw=pointer.yaw-dx*.0082
      targetPitch=T.MathUtils.clamp(pointer.pitch+dy*.005,-.42,.93)
    }
  })
  const release=(e)=>{
    if(pointer?.id!==e.pointerId)return
    if(e.type==='pointerup'&&!pointer.drag){const h=hit(e);if(h)onPick?.(h)}
    pointer=null;canvas.classList.remove('dragging')
  }
  canvas.addEventListener('pointerup',release);canvas.addEventListener('pointercancel',release);canvas.addEventListener('lostpointercapture',release)
  canvas.addEventListener('keydown',(e)=>{
    if(e.key==='ArrowLeft')targetYaw+=.18
    else if(e.key==='ArrowRight')targetYaw-=.18
    else if(e.key==='ArrowUp')targetPitch=Math.min(.93,targetPitch+.105)
    else if(e.key==='ArrowDown')targetPitch=Math.max(-.42,targetPitch-.105)
    else if(e.key==='Home'){targetYaw=.105;targetPitch=.198}
    else return
    e.preventDefault()
  })
  canvas.addEventListener('webglcontextlost',(event)=>{
    event.preventDefault()
    renderer.setAnimationLoop(null);stage.dataset.ready='false';canvas.hidden=true
    launchedAt=null;onLost?.()
  })
  canvas.addEventListener('webglcontextrestored',()=>{
    canvas.hidden=false;first=true;renderer.setAnimationLoop(frame)
  })
  if(typeof ResizeObserver!=='undefined')new ResizeObserver(setBox).observe(stage)
  else window.addEventListener('resize',setBox)
  setBox()
  let first=true,lastRender=-Infinity
  const frame=(now)=>{
    if (!first && compact && !reduced.matches && now-lastRender<30) return
    lastRender=now
    const t=reduced.matches?0:now*.001,a=reduced.matches?1:.123
    yaw+=a*(targetYaw-yaw);pitch+=a*(targetPitch-pitch)
    if(Math.abs(targetYaw)>30){const adjustment=Math.round(targetYaw/(Math.PI*2))*Math.PI*2;yaw-=adjustment;targetYaw-=adjustment}
    atmosphere.value+=(Number(isNight)-atmosphere.value)*a
    diveMix.value+=(Number(dive)-diveMix.value)*a
    seconds.value=t
    const n=atmosphere.value,d=diveMix.value
    zoom+=(1+.22*d-zoom)*a
    const h=Math.max(5.42,(compact?9.66:10.88)/aspect)/zoom
    camera.left=-h*aspect/2;camera.right=h*aspect/2;camera.top=h/2;camera.bottom=-h/2;camera.updateProjectionMatrix()
    worldLook.set(.05-.16*d,1.93-.91*d,0)
    camera.position.set(Math.sin(yaw)*Math.cos(pitch)*16,Math.sin(pitch)*16,Math.cos(yaw)*Math.cos(pitch)*16).add(worldLook)
    camera.lookAt(worldLook)
    daylight.intensity=2.82-2.01*n;daylight.color.lerpColors(...chart,n)
    sky.intensity=1.58-.72*n;sky.color.lerpColors(...skyColors,n)
    rim.intensity=1.57+.71*n;amber.intensity=13.2-10.9*n
    const illum=lamp?(n>.5?4.8:3.1):.064
    tower.lanternMat.emissiveIntensity+=(illum-tower.lanternMat.emissiveIntensity)*a
    tower.beacon.intensity+=(Number(lamp)*(3.5+3.0*n)-tower.beacon.intensity)*a
    tower.beamGroup.visible=lamp
    tower.beamGroup.rotation.y= - .30+t*.61
    postWindow.emissiveIntensity+=(Number(arrived)*(1.2+n*.74)-postWindow.emissiveIntensity)*a

    if(launchedAt!==null){
      boatProgress=reduced.matches?1:Math.min(1,(now-launchedAt)/6750)
      const u=T.MathUtils.smoothstep(boatProgress,0,1)
      boat.position.copy(route.getPointAt(u))
      const tangent=route.getTangentAt(u)
      boat.rotation.y=-Math.atan2(tangent.z,tangent.x)
      wakeMat.opacity=Math.sin(boatProgress*Math.PI)*.52
      if(boatProgress>=1){
        launchedAt=null;arrived=true;onArrive?.()
      }
    }
    boat.position.y=waterY+.01+.018*Math.sin(t*2.3+.7)
    boat.rotation.z=.027*Math.sin(t*1.65)
    boat.rotation.x=.038*Math.sin(t*1.77+.2)

    openAmount+=(Number(opened)-openAmount)*a
    chest.lid.rotation.x=-openAmount*1.35
    chest.mail.position.y=.23+openAmount*(.24+.028*Math.sin(t*2))
    chest.mail.rotation.x=-.16+openAmount*.55
    chest.gleam.intensity=3.7*openAmount
    swimmers.forEach((f,i)=>{
      const phase=t*(i>4?.36:.44)+i*.38, side=i<5?1:-1
      f.position.set(.69+1.73*Math.sin(phase)*side-i*.14,
        -.72-.055*i+.052*Math.cos(phase*2+i),.20+.39*Math.cos(phase)*side+(i<4?.42:-.45))
      f.rotation.y=Math.cos(phase)*side>=0?.0:Math.PI
      f.rotation.z=.09*Math.sin(t*3+i)
    })
    for(let i=0;i<bubbleOffsets.length;i++){
      const [p,q,r,s]=bubbleOffsets[i], life=(t*(.18+q*.15)+p)%1
      bubblePose.position.set(-3.23+q*5+.085*Math.sin(t+q*5),-.23-(1-life)*(.83+s*.44),-.95+r*2)
      const scale=(.012+s*.022)*Math.sin(life*Math.PI)
      bubblePose.scale.setScalar(scale);bubblePose.updateMatrix();bubbles.setMatrixAt(i,bubblePose.matrix)
    }
    bubbles.instanceMatrix.needsUpdate=true
    renderer.render(scene,camera)
    if(first){first=false;stage.dataset.ready='true';onLoad?.()}
  }
  renderer.setAnimationLoop(frame)
  if (embedded) window.addEventListener('pagehide', () => {
    renderer.setAnimationLoop(null)
    renderer.dispose()
  }, {once:true})
  return {
    setNight(value){isNight=value},
    setDive(value){dive=value;targetPitch=value?.04:.198},
    setLamp(value){lamp=value},
    setChest(value){opened=value},
    launch(){if(launchedAt!==null)return false;launchedAt=performance.now();arrived=false;return true},
    reset(){targetYaw=.105;targetPitch=dive?.04:.198},
  }
}

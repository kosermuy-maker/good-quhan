import * as T from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
export const v = (x,y,z)=>new T.Vector3(x,y,z)
export const waterY = -.20
export const mesh = (geometry, material, parent, x=0,y=0,z=0)=>{
  const object = new T.Mesh(geometry, material)
  object.position.set(x,y,z)
  parent.add(object)
  return object
}
const cache = new Map()
export const paint = (color,roughness=.73, metalness=0)=>{
  const key = `${color}:${roughness}:${metalness}`
  if(!cache.has(key)) cache.set(key,new T.MeshStandardMaterial({color,roughness,metalness}))
  return cache.get(key)
}
const box = (w,h,d,r,color,parent,x=0,y=0,z=0)=>mesh(r?new RoundedBoxGeometry(w,h,d,2,r):new T.BoxGeometry(w,h,d), typeof color==='object'?color:paint(color),parent,x,y,z)
const cyl=(rt,rb,h,color,parent,x=0,y=0,z=0,n=32)=>mesh(new T.CylinderGeometry(rt,rb,h,n),typeof color==='object'?color:paint(color),parent,x,y,z)
const pebble=(r,color,parent,x,y,z,sx,sy,sz,detail=1)=>{
  const m=mesh(new T.IcosahedronGeometry(r,detail),typeof color==='object'?color:paint(color),parent,x,y,z)
  m.scale.set(sx,sy,sz)
  return m
}
const tube=(pts,r,material,parent,subdiv=18,closed=false)=>{
  const curve=new T.CatmullRomCurve3(pts,closed)
  return mesh(new T.TubeGeometry(curve,subdiv,r,6,closed),typeof material==='object'?material:paint(material),parent)
}
const connecting=(a,b,r1,r2,material,parent,n=8)=>{
  const delta=b.clone().sub(a)
  const m=cyl(r2,r1,delta.length(),material,parent,...a.clone().lerp(b,.5),n)
  m.quaternion.setFromUnitVectors(v(0,1,0),delta.normalize())
  return m
}
export function rand(seed) {
  let value=seed>>>0
  return ()=>((value=Math.imul(1664525,value)+1013904223>>>0)/4294967296)
}
export function texture(width,height,draw) {
  const canvas=document.createElement('canvas')
  canvas.width=width;canvas.height=height
  draw(canvas.getContext('2d'),width,height)
  const tex=new T.CanvasTexture(canvas)
  tex.colorSpace=T.SRGBColorSpace
  tex.anisotropy=4
  return tex
}
function wood() {
  const map=texture(512,96,(c,w,h)=>{
    const random=rand(842),g=c.createLinearGradient(0,0,0,h)
    g.addColorStop(0,'#8d563e');g.addColorStop(.44,'#9b5e41');g.addColorStop(1,'#734534');c.fillStyle=g;c.fillRect(0,0,w,h)
    for(let i=0;i<95;i++){
      const y=i*h/95+random()*1.4, a=random()*6.28, b=random()*w, k=random()*5
      c.beginPath()
      for(let x=0;x<=w;x+=4){
        const j=Math.sin(x*.019+a)*1.2+Math.exp(-((x-b)**2)/4200)*Math.cos(i*.47)*k
        if(!x)c.moveTo(x,y+j);else c.lineTo(x,y+j)
      }
      c.lineWidth=random()*.8+.3;c.strokeStyle=i%4===0?'#e9b7817a':'#49291e60';c.stroke()
    }
    for(let i=0;i<12;i++) {const x=random()*w,y=random()*h;c.strokeStyle='#462b224e';c.beginPath();c.ellipse(x,y,16+random()*27,1+random()*3,.015,0,6.3);c.stroke()}
  })
  return new T.MeshStandardMaterial({map,roughness:.65})
}
const brass=paint(0xb98a58,.38,.52)
const paleBrass=paint(0xefc68a,.42,.44)
export function makeCradle(scene){
  const honey=wood(),foot=paint(0x4e302f), lip=paint(0xb48058,.65)
  box(7.45,.17,2.06,.069,foot,scene,-.33,.015,0)
  box(7.55,.225,2.14,.075,honey,scene,-.33,.159,0)
  box(7.39,.045,2.00,.018,lip,scene,-.33,.274,0)
  for(const [x,r] of [[-2.89,1.59],[1.98,1.63]]){
    const shape=new T.Shape()
    shape.moveTo(-1.14,.29);shape.lineTo(1.14,.29);shape.lineTo(1.06,.86)
    shape.quadraticCurveTo(.97,.95,.88,.79)
    shape.bezierCurveTo(.64,.51,.3,.45,0,.45)
    shape.bezierCurveTo(-.3,.45,-.64,.51,-.88,.79)
    shape.quadraticCurveTo(-.97,.95,-1.06,.86);shape.closePath()
    const g=new T.ExtrudeGeometry(shape,{depth:.31,bevelEnabled:true,bevelSegments:2,bevelThickness:.032,bevelSize:.028,curveSegments:12})
    g.translate(0,0,-.155);g.rotateY(Math.PI/2)
    mesh(g, lip, scene, x,.0,0)
    for(const z of [-.91,.91]){
      const fastener=cyl(.071,.071,.022,paleBrass,scene,x+(x>0?.172:-.172),.53,z,16)
      fastener.rotation.z=Math.PI/2
    }
    const pts=[]
    for(let i=0;i<=18;i++){
      const z=.89*(i-9)/9
      pts.push(v(x,2.11-Math.sqrt(r*r-z*z),z))
    }
    tube(pts,.027,brass,scene,22)
  }
  box(1.89,.27,.065,.027,brass,scene,-.33,.151,1.09)
  const map=texture(384,64,(c,w,h)=>{
    c.fillStyle='#cb9a63';c.fillRect(0,0,w,h)
    c.strokeStyle='#624133';c.lineWidth=2;c.strokeRect(6,5,w-12,h-10)
    c.font='bold 20px Georgia';c.fillStyle='#4b302c';c.textAlign='center';c.fillText('T I D E   P O S T    •    N O .  0 1',w/2,40)
  })
  mesh(new T.PlaneGeometry(1.79,.224),new T.MeshBasicMaterial({map}),scene,-.33,.151,1.128)
  for(const x of [-1.194,.534]) {
    const rivet=cyl(.033,.033,.021,paleBrass,scene,x,.151,1.129,12)
    rivet.rotation.x=Math.PI/2
  }
}
export function makeCork(parent,colRadius){
  const b=rand(7361)
  const map=texture(224,128,(c,w,h)=>{
    c.fillStyle='#ba8253';c.fillRect(0,0,w,h)
    for(let i=0;i<1020;i++){
      c.fillStyle=i%5===0?'#e9ba7cbd':i%3===0?'#71453598':'#94633c72'
      c.beginPath();c.ellipse(b()*w,b()*h,.5+b()*3.1,.35+b()*1.55,b()*3,0,Math.PI*2);c.fill()
    }
  })
  const corkMat=new T.MeshStandardMaterial({map,roughness:.95})
  const plug=cyl(.595,.536,.66,corkMat,parent,4.01,0,0,50)
  plug.rotation.z=-Math.PI/2
  for(const [x,r] of [[4.305,.551],[4.253,.582]]){
    const seam=mesh(new T.TorusGeometry(r,.016,6,48),paint(0x855634),parent,x,0,0);seam.rotation.y=Math.PI/2
  }
  const loop=[]
  for(let i=0;i<32;i++){
    const a=i/32*Math.PI*2
    loop.push(v(3.78+.018*Math.sin(a*2),Math.cos(a)*(colRadius+.036),Math.sin(a)*(colRadius+.036)))
  }
  tube(loop,.021,paint(0xe4bd83),parent,64,true)
  const hook=[v(3.79,.19,.61),v(3.87,.01,.73),v(3.98,-.42,.74),v(4.10,-.67,.55)]
  tube(hook,.019,0xe4bd83,parent,16)
  const tag=new T.Group();tag.position.set(4.1,-.80,.52);tag.rotation.z=.16;tag.rotation.y=-.28;parent.add(tag)
  box(.42,.58,.054,.031,0xd7b691,tag)
  const art=texture(112,148,(c,w,h)=>{
    c.fillStyle='#e8cda4';c.fillRect(0,0,w,h)
    c.strokeStyle='#896552';c.lineWidth=2;c.strokeRect(6,6,w-12,h-12)
    c.beginPath();c.arc(w/2,21,6,0,7);c.stroke()
    c.fillStyle='#72483a';c.font='bold 35px Georgia';c.textAlign='center';c.fillText('01',w/2,81)
    c.font='9px Georgia';c.fillText('TIDE MAIL',w/2,112)
  })
  mesh(new T.PlaneGeometry(.395,.54),new T.MeshBasicMaterial({map:art}),tag,0,0,.029)
}
export function makeIsland(parent) {
  const island=new T.Group()
  island.position.set(-1.64,waterY,-.16);parent.add(island)
  const params=[[-.33,.76,0x946f5e],[-.17,1.06,0x9b8c6d],[-.024,1.02,0xdebb79],[.071,.83,0xe5c98d],[.135,.53,0xf4d79b],[.144,.02,0xead194]]
  const cols=[],pos=[],ind=[]
  const n=48
  for(let r=0;r<params.length;r++){
    const [y,len,tone]=params[r]
    for(let i=0;i<=n;i++){
      const u=i/n*Math.PI*2,b=(.088*Math.sin(3*u+.7)+.04*Math.cos(7*u+1))*len
      pos.push((len+b)*1.15*Math.cos(u),y+.025*Math.sin(u*3)*len,(len+b)*.70*Math.sin(u)+.13*len*Math.cos(2*u))
      const c=new T.Color(tone).multiplyScalar(.94+.08*Math.sin(3*u+1)+.032*Math.cos(15*u))
      cols.push(c.r,c.g,c.b)
      if(r<params.length-1&&i<n){const k=r*(n+1)+i;ind.push(k,k+n+1,k+1,k+1,k+n+1,k+n+2)}
    }
  }
  const g=new T.BufferGeometry()
  g.setAttribute('position', new T.Float32BufferAttribute(pos,3))
  g.setAttribute('color',new T.Float32BufferAttribute(cols,3))
  g.setIndex(ind);g.computeVertexNormals()
  // The skirt is double-sided as the low ring is open under the silt.
  mesh(g,new T.MeshStandardMaterial({vertexColors:true,roughness:.86,side:T.DoubleSide}),island)
  const random=rand(11)
  for(let i=0;i<15;i++){
    const a=random()*6.28, speed=.70+random()*.28
    pebble(.067+random()*.065,[0xb39675,0x9b8c83,0xc4a77b][i%3],island,Math.cos(a)*speed*1.17,
      -.006+random()*.055,Math.sin(a)*speed*.66,1.2,.62,.89,0)
  }
  for(let layer=0;layer<2;layer++){
    const pts=[]
    for(let i=0;i<40;i++) {
      const a=i/40*Math.PI*2,r=1.03+layer*.052
      const l=r+.081*Math.sin(a*3+.7)+.04*Math.cos(a*7+1)
      pts.push(v(l*1.16*Math.cos(a),.006+layer*.002,l*.71*Math.sin(a)+.13*l*Math.cos(2*a)))
    }
    tube(pts,layer?.008:.012,new T.MeshBasicMaterial({color:0xc9f6da,transparent:true,opacity:layer?.32:.66}),island,62,true)
  }
  palm(island,-.83,.04,.085,.78,.39)
  palm(island,.68,.07,-.22,.58,2.3)
  const post=new T.Group();post.position.set(.39,.108,.275);post.rotation.y=.16;island.add(post)
  box(.32,.315,.25,.026,0xf0d8a8,post,0,.125,0)
  const roof=box(.41,.15,.365,.024,0xa7584d,post,0,.307,0);roof.scale.y=.66
  const glow=new T.MeshStandardMaterial({color:0x75483d,roughness:.7,emissive:0xffb060,emissiveIntensity:0})
  box(.12,.102,.018,.009,glow,post,.068,.15,.138)
  box(.084,.17,.015,.007,0x638279,post,-.07,.073,.14)
  box(.11,.054,.017,.007,0x9b6263,post,.02,.24,.14)
  for(let i=0;i<6;i++) box(.25,.031,.073,.009,0x8b5d45,island,.87,.015,.24+i*.081)
  for(const x of [.76,.99])for(const z of [.29,.68])cyl(.022,.029,.185,0x634d42,island,x,-.062,z,8)
  for(let i=0;i<4;i++) pebble(.051,0xf4dfbd,island,.27-i*.12,.104,.49-i*.075,1.18,.28,.7,0)
  return {island,postWindow:glow}
}
function palm(parent,x,y,z,height,yaw) {
  const palm=new T.Group();palm.position.set(x,y,z);palm.rotation.y=yaw;parent.add(palm)
  const trunk=[v(0,0,0),v(.025,height*.27,.02),v(.095,height*.59,.027),v(.11,height,0)]
  const curve=new T.CatmullRomCurve3(trunk)
  tube(trunk,.039,0x976642,palm,18)
  for(let i=1;i<9;i++){
    const a=curve.getPoint(i/10),band=cyl(.04,.044,.035,0xb38456,palm,...a,9)
    band.quaternion.setFromUnitVectors(v(0,1,0),curve.getTangent(i/10).normalize())
  }
  const top=trunk[3]
  for(let i=0;i<8;i++){
    const a=i*2.4,length=(.33+.045*Math.sin(i*1.8))*(height/.65)
    const pos=[],colors=[],ix=[]
    for(let j=0;j<=9;j++){
      const t=j/9,w=(.018+.098*Math.sin(Math.PI*t)**.68)*(1-t*.65)
      const h=.11*Math.sin(t*Math.PI)-.17*t*t+.014*Math.sin(i)
      for(let k=-1;k<=1;k++){
        pos.push(t*length,h+(1-Math.abs(k))*.034*Math.sin(Math.PI*t),w*k)
        const tone=new T.Color(k===-1?0x246e5b:k===0?0x77b878:0x4b9b67).multiplyScalar(1.03-.12*t)
        colors.push(tone.r,tone.g,tone.b)
      }
      if(j<9)for(let k=0;k<2;k++){const q=j*3+k;ix.push(q,q+3,q+1,q+1,q+3,q+4)}
    }
    const geo=new T.BufferGeometry();geo.setAttribute('position',new T.Float32BufferAttribute(pos,3));geo.setAttribute('color',new T.Float32BufferAttribute(colors,3))
    geo.setIndex(ix);geo.computeVertexNormals()
    mesh(geo,new T.MeshStandardMaterial({vertexColors:true,side:T.DoubleSide,roughness:.86}),palm,...top).rotation.y=a
  }
  for(let i=0;i<3;i++)pebble(.052,0x886241,palm,.11+.035*Math.sin(i*2.1),height-.028,.043*Math.cos(i*2.1),1,.9,1,0)
}
export function makeTower(island) {
  const tower=new T.Group(); tower.position.set(-.12,.130,-.12);island.add(tower)
  cyl(.247,.269,.095,0x9b7f68,tower,0,.039,0)
  const layers=[ [.228,.213,.26,0xf4e7cb], [.213,.191,.205,0xbb6358], [.191,.172,.249,0xf3dfbc], [.172,.160,.108,0xb85d52] ]
  let floor=.078
  for(const [b,r,h,c] of layers){cyl(r,b,h,c,tower,0,floor+h/2,0);floor+=h}
  const door=box(.115,.168,.031,.026,0x6c7c72,tower,0,.173,.221)
  door.rotation.x=-.073
  for(const y of [.43,.67])box(.056,.080,.016,.01,0x775755,tower,0,y,y>.5?.182:.202)
  cyl(.238,.202,.046,0x91554e,tower,0,.896,0)
  cyl(.251,.252,.028,paleBrass,tower,0,.925,0)
  const lanternMat=new T.MeshStandardMaterial({color:0xc78b52,emissive:0xffb456,emissiveIntensity:.12,roughness:.58})
  cyl(.124,.13,.198,lanternMat,tower,0,1.032,0,8)
  for(let i=0;i<8;i++){
    const a=(i+.5)/8*Math.PI*2
    cyl(.011,.012,.207,0x653f40,tower,.133*Math.sin(a),1.038,.133*Math.cos(a),7)
    cyl(.008,.009,.077,paleBrass,tower,.229*Math.sin(a),.964,.229*Math.cos(a),7)
  }
  mesh(new T.TorusGeometry(.229,.010,6,36),paleBrass,tower,0,.997,0).rotation.x=-Math.PI/2
  cyl(.018,.185,.176,0xb45f56,tower,0,1.224,0,16)
  cyl(.189,.189,.032,0x6f474b,tower,0,1.133,0,20)
  pebble(.030,paleBrass,tower,0,1.331,0,1,.97,1)
  const beacon = new T.PointLight(0xffbd6b,0,3.0,2)
  beacon.position.set(0,1.037,.0);tower.add(beacon)
  const beamGroup=new T.Group();beamGroup.position.copy(beacon.position);tower.add(beamGroup)
  const coneGeom=new T.ConeGeometry(.206,1.63,40,1,true)
  coneGeom.rotateZ(Math.PI/2);coneGeom.translate(.81,0,0)
  const beamMesh=mesh(coneGeom,new T.ShaderMaterial({vertexShader:`
    varying vec3 p;void main(){p=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}
  `,fragmentShader:`
    varying vec3 p;void main(){gl_FragColor=vec4(1.,.68,.27,.24*pow(clamp(1.-p.x/1.66,0.,1.),.9));
    #include <colorspace_fragment>
    }
  `, side:T.FrontSide,transparent:true,depthWrite:false,blending:T.AdditiveBlending}),beamGroup)
  beamMesh.renderOrder=9;beamGroup.visible=false
  return {tower,lanternMat,beacon,beamGroup}
}
export function makeBoat(parent) {
  const sail=new T.Group();parent.add(sail)
  const pts=[[-.42,0],[-.30,-.137],[.12,-.17],[.35,-.11],[.475,0],[.35,.11],[.12,.17],[-.30,.137]]
  const pos=[],indices=[]
  for(const [height,s] of [[-.082,.55],[.011,.90],[.073,1]]) for(const [x,z] of pts)pos.push(x*s,height,z*s)
  for(let r=0;r<2;r++)for(let k=0;k<8;k++){const a=r*8+k,b=r*8+(k+1)%8;indices.push(a,a+8,b,b,a+8,b+8)}
  for(let i=1;i<7;i++)indices.push(16,16+i+1,16+i)
  const hull=new T.BufferGeometry();hull.setAttribute('position',new T.Float32BufferAttribute(pos,3));hull.setIndex(indices);hull.computeVertexNormals()
  mesh(hull,new T.MeshStandardMaterial({color:0xad6950,roughness:.7,side:T.DoubleSide}),sail)
  tube(pts.map(([x,z])=>v(x,.073,z)),.014,0xf1d1a2,sail,35,true)
  box(.36,.055,.165,.019,0xe6b079,sail,.03,.095,0)
  cyl(.012,.019,.628,0x734f44,sail,.096,.379,0,12)
  connecting(v(.10,.20,0),v(-.36,.20,.014),.012,.010,0x8e674d,sail)
  for(const [sign,len,height,col] of [[-1,.43,.54,0xf9e8c9],[1,.29,.42,0xe4d8ad]]) {
    const xyz=[],ix=[]
    for(let y=0;y<=12;y++)for(let i=0;i<=8;i++){
      const row=y/12,x=i/8
      xyz.push(.088+sign*x*len*(1-row),.156+row*height,.015+.10*Math.sin(x*Math.PI)*(1-row)*Math.sin((row+.19)*Math.PI))
      if(y<12&&i<8){const a=y*9+i;ix.push(a,a+1,a+9,a+1,a+10,a+9)}
    }
    const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(xyz,3));g.setIndex(ix);g.computeVertexNormals()
    mesh(g,new T.MeshStandardMaterial({color:col,roughness:.92,side:T.DoubleSide}),sail)
    tube([v(.088,.16,.015),v(.088+sign*len,.156,.016),v(.088+sign*len*.36,.156+height*.64,.026),v(.088,.156+height,.018)],.006,0xcba57d,sail,15)
  }
  const flag=new T.BufferGeometry()
  flag.setAttribute('position',new T.Float32BufferAttribute([.097,.69,0,-.112,.704,.028,.097,.756,0],3));flag.computeVertexNormals()
  mesh(flag,new T.MeshStandardMaterial({color:0xc87365,roughness:.84,side:T.DoubleSide}),sail)
  const packet=box(.147,.037,.117,.007,0xf0d4a3,sail,.290,.117,0)
  packet.rotation.y=-.12
  box(.028,.007,.026,.003,0xc96761,sail,.29,.139,0)
  sail.position.set(.08,waterY+.012,.84)
  return sail
}
export function makeChest(parent,seafloor) {
  const c=new T.Group()
  c.position.set(1.24,seafloor(1.24,.86)+.027,.86)
  c.rotation.y=-.10; parent.add(c)
  box(.63,.248,.381,.026,0x986145,c,0,.112,0)
  box(.54,.118,.299,.016,0x473c3d,c,0,.179,0)
  for(const x of [-.211,.211]) {
    box(.061,.214,.402,.008,brass,c,x,.127,0)
  }
  for(const y of [.051,.186])box(.627,.036,.396,.008,0x613e39,c,0,y,0)
  const lid=new T.Group();lid.position.set(0,.23,-.185);c.add(lid)
  const cap = new T.CylinderGeometry(.188,.188,.625,28,1,false,0,Math.PI)
  cap.rotateZ(Math.PI/2);cap.translate(0,0,.185)
  mesh(cap,new T.MeshStandardMaterial({color:0xb78055,roughness:.71,side:T.DoubleSide}),lid)
  box(.631,.027,.371,.009,0x94573c,lid,0,.02,.186)
  for(const x of [-.207,.207]){
    const ring=new T.TorusGeometry(.19,.017,7,24,Math.PI)
    ring.rotateY(Math.PI/2)
    mesh(ring,paleBrass,lid,x,0,.185)
  }
  box(.083,.099,.052,.011,paleBrass,lid,0,.003,.365)
  const mail=new T.Group();mail.position.set(0,.23,.03);mail.rotation.x=-.1;c.add(mail)
  const envelopeMat=new T.MeshStandardMaterial({color:0xffe0a6,emissive:0xffbe6a,emissiveIntensity:.36,roughness:.94})
  box(.33,.032,.224,.013,envelopeMat,mail)
  const line=new T.Line(new T.BufferGeometry().setFromPoints([v(-.119,.018,-.067),v(.0,.02,.027),v(.119,.018,-.067)]),new T.LineBasicMaterial({color:0xa46d53}))
  mail.add(line)
  cyl(.026,.027,.009,0xb97561,mail,0,.024,.018,15)
  const gleam=new T.PointLight(0xffbd73,0,1.1,1.5);gleam.position.set(0,.29,.07);c.add(gleam)
  return { chest:c,lid,mail,gleam }
}
export function marineLife(parent, seafloor) {
  const random=rand(1411)
  const model=new T.IcosahedronGeometry(1,1), color=new T.Color()
  const stones=new T.InstancedMesh(model,paint(0xffffff),59)
  const dummy=new T.Object3D()
  let used=0
  for(let i=0;i<80&&used<59;i++){
    const x=-3.58+random()*5.8,z=(random()-.5)*2.12
    if(Math.abs(x-1.24)<.44&&z>.55 || x<-2.85&&Math.abs(z)>.85) continue
    const r=.027+random()*.127
    dummy.position.set(x,seafloor(x,z)+r*.13,z)
    dummy.rotation.set(random()*.38,random()*6.28,random()*.22)
    dummy.scale.set(r*(.83+random()*.62),r*.45,r*(.68+random()*.4));dummy.updateMatrix()
    stones.setMatrixAt(used,dummy.matrix)
    color.set([0xd9be97,0x76968d,0xb68e81,0x5b9491,0xa9b69f][i%5]);stones.setColorAt(used,color);used++
  }
  stones.count=used;parent.add(stones)
  for(const [x,z,s,col] of [[-2.92,.68,.69,0xe9a09b],[-1.99,.91,.57,0xe48a83],[-.62,.92,.62,0xcb938d],[2.02,.49,.72,0xeaa48a],[.43,-.76,.56,0xe1b282],[-2.72,-.54,.51,0xb68d9c]]) {
    const group=new T.Group();group.position.set(x,seafloor(x,z),z);group.rotation.y=random()*.8-.4;parent.add(group)
    const base=v(0,0,0)
    for(let j=0;j<4;j++){
      const angle=j*1.8,h=s*(.47+.39*random()),length=s*(.22+.19*random())
      const bend=v(Math.cos(angle)*length*.59,h*.42,Math.sin(angle)*length*.59)
      const tip=v(Math.cos(angle)*length,h,Math.sin(angle)*length)
      connecting(base,bend,.037,.028,0xb97875,group,7);connecting(bend,tip,.028,.020,col,group,7)
      const fork=v(tip.x+Math.cos(angle+.8)*.13,tip.y-.062,tip.z+Math.sin(angle+.8)*.13)
      connecting(bend.clone().lerp(tip,.56),fork,.020,.011,col,group,7)
      pebble(.022,col,group,...tip,1,1,1,0)
    }
  }
  for(const [x,z] of [[-3.13,.45],[-1.1,.86],[-2.35,-.76],[1.86,-.48],[.84,.88],[1.93,.76]]) {
    const y=seafloor(x,z),group=new T.Group(); group.position.set(x,y,z);parent.add(group)
    for(let j=0;j<4;j++){
      const h=.15+random()*.48,x=(j-1.5)*.068
      const path=[v(x,0,0),v(x-.04,h*.43,.025),v(x+.05*Math.cos(j*1.6),h,.02)]
      tube(path,.021,j%2?0x6cb5a1:0x408d83,group,10)
    }
  }
  const fish=new T.Group();parent.add(fish)
  const swimmers=[]
  for(let i=0;i<8;i++){
    const f=new T.Group();fish.add(f)
    pebble(.095,i%3?0xf1b474:0xef8b80,f,0,0,0,1.16,.47,.29,1)
    const t=new T.BufferGeometry()
    t.setAttribute('position',new T.Float32BufferAttribute([-.046,0,0,-.151,.055,0,-.151,-.055,0],3));t.computeVertexNormals()
    mesh(t,new T.MeshStandardMaterial({color:i%3?0xe6a470:0xea9a89,side:T.DoubleSide,roughness:.83}),f)
    pebble(.009,0x25464e,f,.055,.014,.025,1,1,1,0)
    swimmers.push(f)
  }
  const bubbles=new T.InstancedMesh(new T.SphereGeometry(1,8,6),new T.MeshBasicMaterial({
    color:0xb9eee5,transparent:true,opacity:.46,depthWrite:false,
  }),22)
  bubbles.renderOrder=7
  bubbles.frustumCulled=false
  parent.add(bubbles)
  return {swimmers,bubbles,bubblePose:new T.Object3D()}
}

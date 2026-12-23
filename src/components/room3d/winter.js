import * as T from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'

// Bake the small painted pieces into one draw per removable ornament.
export function paint(build,glow=false){
  const parts=[]
  function piece(g,c,x,y,z,w,h,d,tilt=0){
    const p=g.index?g.toNonIndexed():g
    p.deleteAttribute('uv')
    p.scale(w,h,d).rotateZ(tilt).translate(x,y,z)
    const rgb=new T.Color(c), colors=new T.BufferAttribute(new Float32Array(3*p.attributes.position.count),3)
    for(let i=0;i<colors.count;i++)colors.setXYZ(i,rgb.r,rgb.g,rgb.b)
    p.setAttribute('color',colors)
    parts.push(p)
  }
  const ball=(c,x,y,z,r,h=r,d=r,t)=>piece(new T.SphereGeometry(1,10,7),c,x,y,z,r,h,d,t)
  const box=(...args)=>piece(new T.BoxGeometry(),...args)
  const cone=(c,x,y,z,r,h,t,top=0)=>piece(new T.CylinderGeometry(top,1,1,14),c,x,y,z,r,h,r,t)
  build(ball,box,cone,piece)
  return new T.Mesh(mergeGeometries(parts),glow?new T.MeshBasicMaterial({vertexColors:true}):new T.MeshStandardMaterial({vertexColors:true,roughness:.65}))
}
const cream=0xfff3cf, red=0xd53632, gold=0xffb837, brown=0x7e3824
function parcel(box,x,y,z,s,c){
  box(c,x,y+s*.43,z,s,s*.86,s)
  box(cream,x,y+s*.43,z,s*.2,s*.89,s*1.02)
  box(gold,x,y+s*.43,z,s*1.02,s*.9,s*.18)
  for(const sign of [-1,1])box(gold,x+sign*s*.15,y+s*.96,z,s*.35,s*.12,s*.15,.5*sign)
}
export function fir(){
  const tree=new T.Group()
  tree.add(paint((ball,box,cone)=>{
    cone(brown,0,.28,0,.15,.56,0,.84)
    cone(0xa4202a,0,.055,0,1.02,.065,0,.99)
    cone(gold,0,.09,0,.96,.02,0,1)
    cone(0xb72933,0,.108,0,.91,.02,0,1)
    for(let i=0;i<5;i++){
      const r=.88-.118*i,y=.48+i*.38
      cone([0x065149,0x126052,0x147763,0x198368,0x24886c][i],0,y+.45,0,r,.98)
      for(let j=0;j<12;j++){
        const a=j*Math.PI/6+i*.4,x=Math.sin(a)*r,z=Math.cos(a)*r
        ball(i%2?0x17745a:0x126452,x*.78,y+.08,z*.78,r*.24,.15,r*.24)
        ball(0xe3f9ed,x*.76,y+.18+.03*Math.sin(j*3),z*.76,r*.245,.082,r*.245)
      }
    }
    parcel(box,-.52,.12,.58,.43,red)
    parcel(box,.55,.12,.62,.32,0x219e98)
    parcel(box,.26,.12,.77,.23,gold)
  }))
  const ornaments=[
    paint((ball,box,cone)=>{for(const s of [-1,1]){
      cone(gold,s*.31,1.34,.55,.112,.19,s*.25,.5)
      ball(cream,s*.33,1.235,.55,.035)
      ball(red,s*.29,1.45,.55,.053)
    }}),
    paint((ball,box)=>{for(let j=0;j<6;j++)box(j%2?red:cream,.04+j*.014,.59+j*.054,.82,.061,.065,.06,-.26)
      for(let j=0;j<6;j++)ball(j%2?red:cream,.045+.07*Math.cos(j*.6),.88+.07*Math.sin(j*.6),.82,.035)}),
    paint((ball)=>{for(const s of [-1,1]){
      ball(red,s*.11,1.84,.46,.14,.095,.05,s*.25)
      ball(red,s*.075,1.7,.46,.052,.103,.035,s*.48)
    }ball(gold,0,1.83,.49,.069)}),
    paint((ball,box)=>{for(const [x,y,z] of [[-.5,.94,.57],[.52,1.02,.56],[0,2.34,.28]]){
      for(let k=0;k<3;k++)box(0xbdf9ff,x,y,z,.026,.26,.03,k*Math.PI/3)
    }},true),
    ...[-1,1].map(s=>paint((ball,box,cone)=>{
      const x=.32*s,y=s<0?.81:.88,z=.8,c=s<0?0xce8140:cream
      ball(c,x,y,z,.146,.132,.11)
      for(const sign of [-1,1]){
        if(s<0)ball(c,x+sign*.108,y+.093,z,.062)
        else cone(c,x+sign*.098,y+.12,z,.067,.13,-sign*.25)
        ball(0x281521,x+sign*.053,y+.012,z+.105,.017)
      }
      ball(cream,x,y-.044,z+.093,.054,.041,.028)
      ball(brown,x,y-.029,z+.121,.02)
    })),
    paint((ball)=>{for(let i=0;i<88;i++){
      const a=i*.32,r=.986-i*.0086
      ball([gold,cream,0xff7952,0xffef95][i%4],Math.sin(a)*r,.49+i*.023,Math.cos(a)*r,.039)
    }},true),
    paint((ball,box,cone,piece)=>{
      const shape=new T.Shape()
      for(let k=0;k<10;k++){
        const a=k*Math.PI/5,r=k%2?.133:.29
        shape[k?'lineTo':'moveTo'](r*Math.sin(a),r*Math.cos(a))
      }
      piece(new T.ExtrudeGeometry(shape,{depth:.066,bevelSegments:1,bevelSize:.014,bevelThickness:.014}),gold,0,3,0,1,1,1)
      ball(cream,0,3,.08,.077)
    },true)
  ]
  ;[ornaments[5],ornaments[6]]=[ornaments[6],ornaments[5]]
  tree.add(...ornaments)
  tree.hang=(hung,t=0)=>{
    ornaments.forEach((obj,i)=>{obj.visible=hung.includes(i)})
    const lit=hung.length===8
    ornaments[7].scale.setScalar(lit?1+.016*Math.sin(t*3):1)
    ornaments[5].material.color.setScalar(lit?.87+.13*Math.cos(4*t):1)
  }
  tree.hang([])
  return tree
}
export function hat(){
  return paint((ball,box,cone)=>{
    cone(red,.015,.091,0,.126,.167,-.17,.23)
    ball(cream,0,0,0,.159,.044,.157)
    ball(cream,.047,.169,0,.044)
  })
}
export function garland(){
  return paint(ball=>{
    for(let i=0;i<47;i++)ball([0xffcf58,0xfff5d3,0xff7751][i%3],(i-23)*.16,-.28*Math.abs(Math.sin(i*Math.PI/11.5)),0,.047)
  },true)
}
export function snowman(){
  return paint((ball,box,cone)=>{
    ball(cream,0,.38,0,.42)
    ball(cream,0,.99,0,.315)
    ball(red,0,.735,0,.34,.097,.34)
    box(red,.17,.56,.32,.12,.34,.09,.2)
    for(const s of [-1,1]){
      ball(0x302336,s*.115,1.05,.287,.033)
      box(brown,s*.49,.54,0,.54,.054,.045,.61*s)
    }
    ball(0xf77a26,0,.96,.35,.052,.052,.134)
    cone(0x193644,0,1.4,0,.241,.35,0,.87)
    cone(0x193644,0,1.24,0,.365,.055,0,1)
    cone(red,0,1.316,0,.242,.07,0,1)
  })
}
export const present=()=>paint((ball,box)=>parcel(box,0,0,0,.2,red))
export function poinsettia(){
  return paint((ball,box,cone)=>{
    cone(0xb53d2e,0,.22,0,.28,.42,0,1.26)
    cone(gold,0,.41,0,.36,.065,0,1)
    for(let i=0;i<12;i++){
      const a=i*Math.PI/6
      ball(0x187551,.24*Math.cos(a),.57,.24*Math.sin(a),.15,.245,.15,-Math.cos(a)*.83)
    }
    for(let i=0;i<7;i++){
      const a=i*Math.PI*2/7
      ball(red,.165*Math.cos(a),.78,.165*Math.sin(a),.135,.18,.12,-Math.cos(a)*1.23)
    }
    ball(gold,0,.9,0,.085)
  })
}
export function lanterns(){
  return paint((ball,box,cone)=>{
    for(let i=0;i<9;i++){
      const x=7.1+.64*i,z=-2.4+.38*Math.sin(i*1.8)
      cone(0x9b4426,x,.025,z,.15,.08,0,1)
      cone(i%2?0xffae52:0xffdb7b,x,.172,z,.095,.23,0,.9)
      ball(0xfff6d4,x,.305,z,.038,.082,.038)
    }
  },true)
}

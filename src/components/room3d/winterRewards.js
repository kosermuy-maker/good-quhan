import * as T from 'three'
import {paint} from './winter'

const scarlet=0xc21e35, ivory=0xffedc7, gold=0xffbe44, wood=0x854326, pine=0x12594f
export function scarf(){
  return paint((ball,box,cone,piece)=>{
    for(const [h,r,c] of [[.012,.037,scarlet],[-.018,.031,scarlet],[-.006,.01,ivory]]){
      piece(new T.TorusGeometry(.134,r,10,36).rotateX(Math.PI/2),c,0,h,0,1,1,.985)
    }
    for(let i=0;i<32;i++){
      const a=i*Math.PI/16
      ball(i%4?0xde3040:gold,.166*Math.cos(a),.015,.163*Math.sin(a),.006,.011,.006,.23)
    }
    for(const [x,z,s] of [[.13,.114,1],[.092,.15,-1]]){
      ball(scarlet,x,-.038,z,.032,.089,.026,.22*s)
      for(const y of [-.073,-.092])ball(ivory,x+s*.012,y,z,.031,.008,.026,.22*s)
      ball(ivory,x+.018*s,-.128,z,.033)
    }
    ball(scarlet,.107,.012,.126,.047)
    ball(gold,.133,.006,.156,.023)
  })
}
function ginger(){
  return paint((ball,box)=>{
    box(0xb96629,0,.23,0,.58,.46,.44)
    for(const s of [-1,1]){
      box(0xb76628,s*.143,.51,0,.443,.11,.56,-s*.7)
      box(ivory,s*.143,.56,0,.46,.065,.58,-s*.7)
      for(let j=0;j<7;j++)ball(j%2?scarlet:ivory,j*.092-.276,.42+j*.003,.236,.035)
      box(ivory,s*.183,.211,.228,.14,.17,.02)
      box(gold,s*.183,.211,.242,.112,.133,.018)
      box(wood,s*.183,.211,.253,.015,.155,.01)
      box(wood,s*.183,.211,.253,.135,.014,.01)
    }
    box(scarlet,0,.137,.24,.121,.26,.04)
    ball(gold,.034,.12,.265,.014)
    box(wood,.205,.604,-.096,.09,.23,.114)
    box(ivory,.205,.73,-.096,.115,.04,.14)
  })
}
function apple(){
  return paint((ball,box,cone)=>{
    cone(gold,0,.022,0,.26,.044,0,1.15)
    cone(ivory,0,.05,0,.28,.02,0,1)
    for(const s of [-1,1])ball(scarlet,s*.063,.222,0,.148,.179,.186,s*-.2)
    box(wood,.012,.412,0,.036,.15,.038,-.22)
    ball(0x65a532,-.077,.44,0,.12,.045,.062,-.3)
    ball(0xff9566,-.105,.29,.15,.023,.043,.016,-.33)
  })
}
function globe(){
  const base=paint((ball,box,cone)=>{
    cone(wood,0,.079,0,.296,.158,0,.78)
    cone(gold,0,.14,0,.27,.033,0,1)
    ball(ivory,0,.192,0,.22,.071,.222)
    for(let i=0;i<3;i++)cone(pine,-.06,.315+i*.101,0,.16-i*.03,.21)
    ball(gold,-.06,.627,0,.038)
    ball(ivory,.11,.32,.09,.09)
    ball(ivory,.11,.44,.09,.064)
    for(let i=0;i<20;i++)ball(ivory,.22*Math.cos(i*5),.451+.179*Math.sin(i*8),.22*Math.sin(i*5),.013)
  })
  const glass=new T.Mesh(new T.SphereGeometry(.344,28,20),new T.MeshPhongMaterial({color:0x9ae8ff,transparent:true,opacity:.26,shininess:96,depthWrite:false}))
  glass.position.y=.428
  base.add(glass)
  return base
}
function stocking(){
  return paint((ball,box)=>{
    ball(scarlet,0,.36,0,.134,.302,.08)
    ball(scarlet,.091,.14,0,.201,.121,.094,.1)
    ball(ivory,.224,.147,0,.094,.113,.091)
    box(ivory,0,.62,0,.332,.135,.187)
    for(let i=0;i<3;i++)box(gold,0,.38,.085,.165,.019,.012,i*Math.PI/3)
  })
}
function deer(){
  return paint((ball,box)=>{
    ball(0xbe7240,0,.28,0,.252,.258,.16)
    for(const s of [-1,1]){
      box(wood,s*.16,.57,0,.046,.34,.05,-s*.39)
      box(wood,s*.248,.606,0,.049,.184,.051,-s*1.06)
      ball(0xd89455,s*.228,.41,0,.135,.063,.068,.48*s)
      ball(0x251616,s*.102,.302,.148,.028)
    }
    ball(ivory,0,.179,.131,.136,.104,.076)
    ball(scarlet,0,.218,.205,.065)
    ball(gold,0,.02,.066,.048)
  })
}
export function cocoa(){
  return paint((ball,box,cone,piece)=>{
    cone(pine,0,.114,0,.102,.22,0,1.12)
    cone(ivory,0,.223,0,.116,.018,0,1)
    cone(0x642d19,0,.234,0,.103,.01,0,1)
    piece(new T.TorusGeometry(.071,.018,8,18),pine,.108,.127,0,1,1,1)
    for(let i=0;i<3;i++){
      box(ivory,Math.cos(i*2)*.055,.25,Math.sin(i*2)*.055,.048,.046,.045,i*.3)
      box(gold,0,.12,.112,.127,.013,.01,i*Math.PI/3)
    }
    box(wood,-.064,.292,-.05,.024,.166,.026,.25)
  })
}
export function sled(){
  return paint((ball,box,cone,piece)=>{
    for(const s of [-1,1]){
      box(scarlet,0,.06,s*.32,1.46,.087,.076)
      piece(new T.TorusGeometry(.185,.043,8,18,Math.PI).rotateZ(-Math.PI/2),scarlet,.732,.245,s*.32,1,1,1)
      for(const x of [-.496,.482])box(wood,x,.23,s*.32,.095,.326,.091,.14)
    }
    for(let i=-2;i<=2;i++)box(i%2?0xc56c3c:0xf3af64,0,.401,i*.17,1.51,.084,.148)
    box(pine,-.34,.656,0,.455,.422,.458)
    box(gold,-.34,.656,0,.086,.435,.473)
    box(gold,-.34,.656,0,.466,.436,.077)
  })
}
const engravings={
  'box-1':['冬青','🌿','#1c6356'],'box-2':['初雪','✉️','#446588'],'box-12':['雪松','🌲','#246560'],
  'snow-0':['雪人','☃️','#3982a5'],'snow-1':['松林','🏔️','#446d66'],'snow-2':['极地','💫','#484896'],
}
function print(id){
  const [title,symbol,color]=engravings[id]
  const c=document.createElement('canvas')
  c.width=240;c.height=192
  const g=c.getContext('2d')
  g.fillStyle='#fff0cf';g.fillRect(0,0,240,192)
  g.fillStyle=color;g.fillRect(9,9,222,174)
  g.strokeStyle='#f6d09c';g.lineWidth=4;g.setLineDash([6,6]);g.strokeRect(16,16,208,160)
  g.textAlign='center';g.font='92px "Segoe UI Emoji",sans-serif';g.fillText(symbol,120,117)
  g.fillStyle='#fff0cf';g.font='bold 34px serif';g.fillText(title,120,162)
  const tex=new T.CanvasTexture(c);tex.colorSpace=T.SRGBColorSpace
  return new T.Mesh(new T.PlaneGeometry(.595,.476),new T.MeshBasicMaterial({map:tex,side:T.DoubleSide}))
}
export function rewardModel(id){
  const build={'box-0':ginger,'box-4':apple,'box-7':deer,'box-8':stocking,'box-9':globe,'box-3':cocoa,'box-5':sled}
  return build[id]?build[id]():print(id)
}

export function loftRewards(scene){
  const shelf=paint((ball,box)=>{
    box(wood,0,.31,0,2.89,.108,.79)
    box(gold,0,.31,.4,2.82,.021,.009)
    for(const x of [-1.24,1.24])for(const z of [-.275,.275])box(wood,x,.151,z,.099,.302,.1)
  })
  shelf.position.set(0,0,-.46)
  shelf.visible=false
  scene.add(shelf)
  const made=new Map()
  const tabletop=['box-0','box-4','box-9']
  const hangers=Object.keys(engravings)
  let last
  return ids=>{
    if(ids===last)return
    last=ids
    const items=tabletop.filter(id=>ids?.includes(id))
    shelf.visible=items.length>0
    for(const id of [...tabletop,'box-7','box-8',...hangers]){
      let obj=made.get(id)
      if(!ids?.includes(id)){if(obj)obj.visible=false;continue}
      if(!obj){
        obj=rewardModel(id)
        made.set(id,obj)
        scene.add(obj)
      }
      obj.visible=true
      if(tabletop.includes(id))obj.position.set((items.indexOf(id)-(items.length-1)/2)*.92,.365,shelf.position.z)
      else if(hangers.includes(id)){
        const i=hangers.indexOf(id)
        obj.position.set((i-2.5)*.71,2.805,-2.16)
        obj.rotation.z=i%2?.067:-.067
      }else obj.position.set(id==='box-7'?-1.21:1.21,3.28,-2.39)
    }
  }
}

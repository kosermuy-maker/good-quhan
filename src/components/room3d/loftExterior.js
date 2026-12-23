import * as T from 'three'
import { batchPaint } from './craft'
import { mountLoft } from './loftModel'
import { UPPER_FLOOR_Y } from '../../data/moonlightHouse'

// Cutaway above the solid lounge wall. Leave the greenhouse glass roof exposed.
export function createLoftExterior() {
  const group = new T.Group()
  const shell = new T.Group()
  const stairs = new T.Group()
  const entry = new T.Group()
  const dispose = mountLoft(group,true,()=>{shell.visible=false},()=>{shell.visible=true},stairs,entry)
  group.add(shell)
  const timber=0x7a4436, slate=0x375765, copper=0xcb854c, cream=0xffdea2
  const materials=new Map()
  function part(geometry,color,x,y,z) {
    if(!materials.has(color))materials.set(color,new T.MeshStandardMaterial({color,roughness:.83,
      emissive:color===cream ? 0xff972d : 0,emissiveIntensity:.64}))
    const mesh=new T.Mesh(geometry,materials.get(color))
    mesh.position.set(x,y,z)
    shell.add(mesh)
    return mesh
  }
  const box=(x,y,z,w,h,d,color)=>part(new T.BoxGeometry(w,h,d),color,x,y,z)
  box(0,0,0,4.56,.23,6.63,timber)
  box(0,.14,0,4.63,.1,6.72,copper)
  for(const s of [-1,1]){
    for(const z of [-3.1,2.95]){
      box(s*2.09,-1.78,z,.13,3.48,.13,slate)
      box(s*2.09,1.05,z,.13,1.91,.13,timber)
      box(s*1.09,2.72,z,2.75,.17,.17,timber).rotation.z=-s*.61
    }
    box(s*2.1,1.94,0,.18,.17,6.57,slate)
    const panel=box(s*1.14,2.78,s<0?-1.55:0,2.93,.15,s<0?3.62:6.85,slate)
    panel.rotation.z=-s*.61
    for(let i=0;i<6;i++){
      const z=-3.08+i*1.21
      if(s<0 && z>.26)continue
      box(s*1.14,2.86,z,2.92,.06,.059,copper).rotation.z=-s*.61
    }
    box(s*1.99,.45,-2.33,.38,.6,1.25,slate)
    for(let j=0;j<8;j++){
      const u=j/7
      part(new T.SphereGeometry(.065,8,5),cream,s*(.43+1.55*u),2.28-.65*u-.16*Math.sin(Math.PI*u),-2.68)
    }
  }
  box(0,3.61,0,.22,.17,6.93,copper)
  for(let i=0;i<21;i++){
    const x=(i-10)*.21
    const h=3.24-Math.abs(x)*.7
    box(x,h/2+.18,-3.1,.207,h,.15,0xad6849)
  }
  part(new T.CircleGeometry(.57,28),cream,0,2.43,-3)
  part(new T.TorusGeometry(.57,.065,6,28),timber,0,2.43,-2.96)
  box(0,2.43,-2.91,1.13,.05,.06,timber)
  box(0,2.43,-2.91,.05,1.13,.06,timber)
  box(0,1,-2.95,2.55,1.37,.11,timber)
  for(let i=0;i<8;i++)box((i%4-1.5)*.55,i<4?1.29:.72,-2.86,.46,.45,.05,i%3?0xffdfa9:0xfda662)
  box(-1.54,.51,0,.88,.62,2.14,0x357975)
  box(-1.94,.9,0,.18,.69,2.14,0x357975)
  box(-1.54,.85,.6,.92,.08,.5,0xda8051)
  part(new T.CylinderGeometry(1.1,1.1,.05,24),0xb15449,.14,.23,.84)
  part(new T.CylinderGeometry(.52,.46,.19,20),0xe8af78,1.32,.32,1.73)
  part(new T.TorusGeometry(.43,.1,6,24),cream,1.32,.41,1.73).rotation.x=Math.PI/2
  for(let i=0;i<13;i++)box(0,.198,(i-6)*.5,4.5,.01,.014,0xab6037)
  for(let i=0;i<12;i++){
    const u=i/11
    part(new T.SphereGeometry(.063,8,6),cream,4*u-2,1.96-.4*Math.sin(Math.PI*u),2.94)
  }
  batchPaint(shell)
  group.position.set(2.07,UPPER_FLOOR_Y+3.58,0)
  stairs.position.copy(group.position)
  entry.position.copy(group.position)
  entry.visible=false
  stairs.visible=false
  const target=new T.Mesh(new T.BoxGeometry(4.52,3.1,6.5),new T.MeshBasicMaterial({visible:false}))
  target.position.y=1.5
  target.userData.houseTarget='attic'
  group.add(target)
  return {group,target,stairs,entry,dispose}
}

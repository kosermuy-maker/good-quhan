import { MathUtils, Vector3 } from 'three'

// A cutaway has no back view. Stop short of the eaves and keep the pivot
// near the room even when the user pans while zoomed in.
export function atticCamera(canvas, camera, reset, pick) {
  const {clamp}=MathUtils
  const points=new Map()
  const target=new Vector3()
  let yaw=0, pitch=0, zoom=1, x=0, y=0, moved=false, dirty=true
  function home(){
    yaw=pitch=x=y=0
    zoom=1
    reset.hidden=true
    dirty=true
  }
  function change(){
    reset.hidden=false
    dirty=true
  }
  function down(e){
    if(e.button!==0 && e.button!==2)return
    canvas.setPointerCapture(e.pointerId)
    points.set(e.pointerId,{x:e.clientX,y:e.clientY,pan:e.button===2||e.shiftKey})
    moved=points.size>1
  }
  function move(e){
    const p=points.get(e.pointerId)
    if(!p)return
    const dx=e.clientX-p.x, dy=e.clientY-p.y
    if(!moved && dx*dx+dy*dy<36)return
    moved=true
    const w=canvas.clientWidth, h=canvas.clientHeight
    const other=[...points.values()].find(q=>q!==p)
    if(other || p.pan){
      if(other){
        const old=Math.hypot(other.x-p.x,other.y-p.y)
        const next=Math.hypot(other.x-e.clientX,other.y-e.clientY)
        if(old>1 && next>1)zoom=clamp(zoom*next/old,.75,2.45)
      }
      const k=(other ? .5 : 1)/zoom
      x=clamp(x-dx*12*k/w,-2.2,2.2)
      y=clamp(y+dy*8*k/h,-1.32,1.32)
    }else{
      yaw=clamp(yaw-dx*2.65/w,-.77,.77)
      pitch=clamp(pitch+dy*1.25/h,-.105,.31)
    }
    p.x=e.clientX
    p.y=e.clientY
    change()
  }
  function up(e){
    const point=points.get(e.pointerId)
    if(!point)return
    points.delete(e.pointerId)
    if(!moved && !point.pan && e.button===0 && Math.hypot(e.clientX-point.x,e.clientY-point.y)<6)pick(e)
  }
  function cancel(e){points.delete(e.pointerId)}
  function wheel(e){
    e.preventDefault()
    zoom=clamp(zoom*Math.exp(-clamp(e.deltaY*(e.deltaMode?16:1),-180,180)*.0017),.75,2.45)
    change()
  }
  const handlers={pointerdown:down,pointermove:move,pointerup:up,pointercancel:cancel,
    lostpointercapture:cancel,wheel,contextmenu:e=>e.preventDefault()}
  for(const [name,fn] of Object.entries(handlers))canvas.addEventListener(name,fn,{passive:false})
  reset.addEventListener('click',home)
  return {
    get dirty(){return dirty},
    get roofCut(){
      return 3.4-5.9*MathUtils.smoothstep(Math.max(Math.abs(yaw),pitch*2.1),.16,.72)
    },
    clear(){points.clear();home()},
    update(blend){
      const dist=Math.max(9.65,11.58/camera.aspect)
      const z=dist+(1.94-dist)*blend
      target.set(.95*blend+x,2.1+1.88*blend+y,-1.7)
      camera.position.set(-2.5*blend,.98-3.67*blend,z+1.7)
      camera.position.applyAxisAngle(right,-pitch).applyAxisAngle(upAxis,yaw).add(target)
      camera.lookAt(target)
      if(camera.zoom!==zoom){camera.zoom=zoom;camera.updateProjectionMatrix()}
      dirty=false
    },
    dispose(){
      reset.removeEventListener('click',home)
      for(const [name,fn] of Object.entries(handlers))canvas.removeEventListener(name,fn)
    }
  }
}
const right=new Vector3(1,0,0), upAxis=new Vector3(0,1,0)

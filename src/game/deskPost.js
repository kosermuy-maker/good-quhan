import * as T from 'three'

// The room traversal in HouseScene owns disposal of all these resources.
export function addDeskPost(room, register, shared) {
  const page=document.createElement('canvas')
  page.width=192
  page.height=220
  const paper=page.getContext('2d')
  const texture=new T.CanvasTexture(page)
  texture.colorSpace=T.SRGBColorSpace
  const calendar=new T.Mesh(new T.BoxGeometry(.56,.65,.06),new T.MeshStandardMaterial({map:texture}))
  calendar.position.set(-3.46,1.93,-3.47)
  room.add(calendar)
  register(calendar,'home','撕页日历 · 今日签到')
  const brass=new T.MeshStandardMaterial({color:0xf7c472,metalness:.55,roughness:.39})
  for(const x of [-.16,.16]){
    const loop=new T.Mesh(new T.TorusGeometry(.046,.013,6,12),brass)
    loop.position.set(x,.31,.015)
    loop.rotation.y=Math.PI/2
    calendar.add(loop)
  }
  if(shared){
    const post=new T.Mesh(new T.BoxGeometry(.78,.53,.29),new T.MeshStandardMaterial({color:0x994b3a}))
    post.position.set(3.31,1.94,-3.34)
    const top=new T.Mesh(new T.CylinderGeometry(.19,.19,.85,18,1,false,0,Math.PI),new T.MeshStandardMaterial({color:0x6a897e}))
    top.rotation.z=Math.PI/2
    top.rotation.y=-Math.PI/2
    top.position.y=.26
    const slot=new T.Mesh(new T.BoxGeometry(.59,.08,.05),brass)
    slot.position.set(0,.12,.15)
    const seal=new T.Mesh(new T.CircleGeometry(.083,14),brass)
    seal.position.set(0,-.09,.151)
    post.add(top,slot,seal)
    room.add(post)
    register(post,'inbox','铜扣信箱 · 邮件与红包')
  }
  let last=''
  return date=>{
    if(date===last)return
    last=date
    paper.fillStyle='#fff2d7'
    paper.fillRect(0,0,192,220)
    paper.fillStyle='#af4b3f'
    paper.fillRect(0,0,192,58)
    paper.textAlign='center'
    paper.font='bold 32px serif'
    paper.fillStyle='#fff2d7'
    paper.fillText(date.slice(5,7)+' 月',96,43)
    paper.font='bold 120px serif'
    paper.fillStyle='#604033'
    paper.fillText(date.slice(8),96,175)
    texture.needsUpdate=true
  }
}

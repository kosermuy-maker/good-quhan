import * as THREE from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'

const vec = (x, y, z) => new THREE.Vector3(x, y, z)
const profile = (points) => points.map(([x, y]) => new THREE.Vector2(x, y))

export function createWindowOlive() {
  const tree = new THREE.Group()
  const clay = new THREE.MeshStandardMaterial({color: 0xd1aa92, roughness: .69})
  const pot = new THREE.Mesh(new THREE.LatheGeometry(profile([
    [.003,.012],[.228,.012],[.253,.035],[.268,.20],[.305,.42],[.32,.46],
    [.316,.49],[.292,.494],[.277,.47],[.273,.429],
  ]), 36), clay)
  pot.castShadow = pot.receiveShadow = true
  tree.add(pot)
  const foot = new THREE.Mesh(new THREE.LatheGeometry(profile([
    [.236,.017],[.285,.017],[.301,.035],[.30,.055],[.272,.057],
  ]), 32), new THREE.MeshStandardMaterial({color:0x806764,roughness:.88}))
  const soil = new THREE.Mesh(new THREE.CircleGeometry(.276, 32),
    new THREE.MeshStandardMaterial({color: 0x433333, roughness: 1}))
  soil.rotation.x = -Math.PI / 2
  soil.position.y = .443
  tree.add(foot, soil)

  // The asymmetrical outline stays readable at room scale; allocate one mesh for each material.
  const shoots = [
    [[-.16,1.08,.04],[-.38,1.37,.25],[-.57,1.73,.4]],
    [[-.10,1.31,.015],[.13,1.60,.17],[.47,1.95,.30]],
    [[-.075,1.48,-.02],[-.30,1.78,-.12],[-.49,2.12,-.18]],
    [[-.015,1.64,-.035],[.19,1.86,-.24],[.48,2.16,-.29]],
    [[.075,1.89,-.027],[.26,2.11,.084],[.39,2.43,.19]],
    [[.125,2.10,-.02],[.04,2.34,-.11],[-.13,2.60,-.15]],
    [[.13,2.15,-.01],[.32,2.39,-.16],[.51,2.69,-.2]],
  ].map((points) => new THREE.CatmullRomCurve3(points.map(([x,y,z]) => vec(x,y,z))))
  const trunk = new THREE.CatmullRomCurve3([
    vec(.045,.44,.008), vec(-.16,1.07,.04), vec(-.065,1.51,-.03), vec(.094,1.97,-.026), vec(.17,2.38,.014),
  ])
  const stems = []
  function addStem(curve, startRadius, endRadius, count) {
    for (let i=0; i<count; i++) {
      const t=i/count, next=(i+1)/count
      const a=curve.getPoint(t), b=curve.getPoint(next)
      const geom=new THREE.CylinderGeometry(THREE.MathUtils.lerp(startRadius,endRadius,next),
        THREE.MathUtils.lerp(startRadius,endRadius,t),a.distanceTo(b)+.003,7)
      const rotation=new THREE.Quaternion().setFromUnitVectors(vec(0,1,0),b.clone().sub(a).normalize())
      geom.applyQuaternion(rotation).translate(...a.lerp(b,.5).toArray())
      stems.push(geom)
    }
  }
  addStem(trunk,.052,.012,12)
  for (const shoot of shoots) addStem(shoot,.022,.003,7)

  const leafData=[]
  const tint=[0x55785d,0x789570,0x9da576,0x3e655c,0x9cb88e]
  let seed=84573
  const rand=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296)
  for (const [i, shoot] of shoots.entries()) {
    for (let j=0;j<4;j++) {
      const t=.37+j*.162
      const base=shoot.getPoint(t)
      const spread=(i+j)%2===0 ? -1:1
      const tip=base.clone().add(vec(spread*(.15+rand()*.09), .09+rand()*.11, (rand()-.5)*.28))
      const offshoot=new THREE.LineCurve3(base,tip)
      addStem(offshoot,.007,.002,1)
      for (let k=0;k<6;k++) {
        const pos=offshoot.getPoint(.13+k*.14)
        const dx=(rand()-.5)*.36+(tip.x-base.x)*.66
        const dz=(k%2===0?1:-1)*(.12+rand()*.24)
        leafData.push({pos, aim:vec(dx,.12+(rand()-.5)*.16,dz).normalize(), size:.74+rand()*.42})
      }
    }
    for(let j=0;j<7;j++) {
      leafData.push({pos:shoot.getPoint(.68+j*.049), aim:vec((rand()-.5)*.55,.12+rand()*.24,(rand()-.5)*.65).normalize(),size:.80+rand()*.4})
    }
  }
  const bark = new THREE.Mesh(mergeGeometries(stems),new THREE.MeshStandardMaterial({color:0x765a48,roughness:.94}))
  // Narrow the canopy across the wall, without squashing the ceramic pot.
  bark.scale.x = .79
  bark.castShadow = true
  tree.add(bark)
  stems.forEach(geom=>geom.dispose())

  // A folded lance-shaped leaf: ridge normals catch the light even without a bitmap.
  const blade = new THREE.BufferGeometry()
  blade.setAttribute('position',new THREE.Float32BufferAttribute([
    0,0,0, -.07,.105,0, 0,.139,.032, .07,.105,0,
    -.054,.233,.006, 0,.262,.031, .054,.233,.006, 0,.355,.009,
  ],3))
  blade.setIndex([0,2,1,0,3,2,1,2,4,2,5,4,2,3,6,2,6,5,4,5,7,5,6,7])
  blade.computeVertexNormals()
  const leaves=new THREE.InstancedMesh(blade,new THREE.MeshStandardMaterial({
    color:0xffffff,side:THREE.DoubleSide,roughness:.73,
  }),leafData.length)
  const stamp=new THREE.Object3D()
  leafData.forEach(({pos,aim,size},i)=>{
    stamp.position.copy(pos)
    stamp.quaternion.setFromUnitVectors(vec(0,1,0),aim)
    stamp.rotateY((rand()-.5)*2.7)
    stamp.scale.set(size*(.8+rand()*.2),size,size)
    stamp.updateMatrix()
    leaves.setMatrixAt(i,stamp.matrix)
    leaves.setColorAt(i,new THREE.Color(tint[Math.floor(rand()*tint.length)]))
  })
  leaves.scale.x = .79
  leaves.castShadow = true
  leaves.receiveShadow=true
  tree.add(leaves)
  return tree
}

export const DESK_CAT_REST = { x: -1.18, y: 1.079, z: .405 }

export function createDeskCatCushion(grain) {
  const cushion = new THREE.Group()
  const rx=.415, rz=.226
  // A lightly indented center and a rounded seam, with enough room for the stretching pose.
  const outline = (r,a,y) => {
    const c=Math.cos(a),s=Math.sin(a)
    return vec(rx*r*Math.sign(c)*Math.abs(c)**.66,y,rz*r*Math.sign(s)*Math.abs(s)**.66)
  }
  const rings=[[.002,.003],[.88,.004],[.98,.022],[1,.037],[.974,.054],[.88,.072],[.74,.081],[.61,.079],[.40,.051],[.002,.050]]
  const positions=[],uv=[],indices=[]
  const segments=48
  for(const [r,y] of rings) {
    for(let i=0;i<=segments;i++) {
      const v=outline(r,i*2*Math.PI/segments,y)
      positions.push(...v.toArray())
      uv.push(.5+v.x/2/rx,.5+v.z/2/rz)
    }
  }
  for(let r=0;r<rings.length-1;r++) for(let i=0;i<segments;i++){
    const a=r*(segments+1)+i, b=a+segments+1
    indices.push(a,b,a+1,a+1,b,b+1)
  }
  const geometry=new THREE.BufferGeometry()
  geometry.setAttribute('position',new THREE.Float32BufferAttribute(positions,3))
  geometry.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2))
  geometry.setIndex(indices)
  geometry.computeVertexNormals()
  // Match normals across the wrap of the sewn cloth.
  const n=geometry.attributes.normal
  const avg=vec(0,0,0), edge=vec(0,0,0)
  for(let r=0;r<rings.length;r++){
    const a=r*(segments+1), b=a+segments
    avg.fromBufferAttribute(n,a).add(edge.fromBufferAttribute(n,b)).normalize()
    n.setXYZ(a,avg.x,avg.y,avg.z)
    n.setXYZ(b,avg.x,avg.y,avg.z)
  }
  const pad = new THREE.Mesh(geometry,new THREE.MeshStandardMaterial({color:0x57918a,map:grain,roughness:.96}))
  pad.castShadow=pad.receiveShadow=true
  const cordPath=new THREE.CatmullRomCurve3(Array.from({length:48},(_,i)=>outline(.995,i*2*Math.PI/48,.038)),true)
  const cord=new THREE.Mesh(new THREE.TubeGeometry(cordPath,64,.008,5,true),
    new THREE.MeshStandardMaterial({color:0xc2bd94,roughness:.88}))
  const tag=new THREE.Mesh(new THREE.BoxGeometry(.048,.012,.092),
    new THREE.MeshStandardMaterial({color:0xefcfab,roughness:.91}))
  tag.position.set(.34,.027,.18)
  tag.rotation.y=.27
  cushion.add(pad,cord,tag)
  cushion.position.set(DESK_CAT_REST.x,1.027,DESK_CAT_REST.z)
  return cushion
}

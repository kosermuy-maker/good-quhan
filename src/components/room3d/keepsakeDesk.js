import * as THREE from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'

// One low-frequency veneer texture, generated once per room. The desktop is
// long grained; projecting the UVs keeps it that way even around the eased lip.
function walnutVeneer() {
  const canvas = document.createElement('canvas')
  canvas.width = 384
  canvas.height = 128
  const ctx = canvas.getContext('2d')
  const base = ctx.createLinearGradient(0, 0, 0, 128)
  base.addColorStop(0, '#bc897a')
  base.addColorStop(.45, '#a86f64')
  base.addColorStop(1, '#bd8b77')
  ctx.fillStyle = base
  ctx.fillRect(0, 0, 384, 128)
  for (let i = 0; i < 40; i++) {
    const center = i * 3.8 - 7
    const warp = Math.exp(-(((center - 76) / 23) ** 2))
    ctx.beginPath()
    for (let x = -4; x <= 388; x += 4) {
      const y = center + 1.7 * Math.sin(.021*x + i*.17) +
        warp * 8 * Math.exp(-(((x-105)/59) ** 2)) * Math.cos(i*.44)
      if (x === -4) ctx.moveTo(x, y)
      else ctx.lineTo(x, y)
    }
    ctx.lineWidth = i%4 === 0 ? 1.8 : .85
    ctx.strokeStyle = i%3 ? '#714a463e' : '#f6c3a350'
    ctx.stroke()
  }
  const map = new THREE.CanvasTexture(canvas)
  map.colorSpace = THREE.SRGBColorSpace
  return new THREE.MeshStandardMaterial({ map, roughness: .62 })
}

function topWithVeneer() {
  const geo = new RoundedBoxGeometry(3.28, .099, 1.35, 2, .038)
  const {position, normal, uv} = geo.attributes
  for (let i = 0; i < position.count; i++) {
    const x = position.getX(i), y = position.getY(i), z = position.getZ(i)
    // Reference major plane of each face, not the bevel's cube atlas.
    if (Math.abs(normal.getY(i)) > .66) uv.setXY(i, x/3.28+.5, .5-z/1.35)
    else if (Math.abs(normal.getZ(i)) > .6) uv.setXY(i, x/3.28+.5, .35+y/.38)
    else uv.setXY(i, z/1.35+.5, .35+y/.38)
  }
  return geo
}

export function makeKeepsakeDesktop(darkWood) {
  const veneer = walnutVeneer()
  const top = new THREE.Mesh(topWithVeneer(), veneer)
  top.position.y = .9755 // Preserve the original y=1.025 contact plane.
  top.castShadow = top.receiveShadow = true
  const group = new THREE.Group()
  group.add(top)
  const underlip = new THREE.Mesh(new RoundedBoxGeometry(3.20, .047, 1.27, 1, .022), darkWood)
  underlip.position.y = .92
  underlip.castShadow = true
  group.add(underlip)

  // A shallow ogee at the knee opening makes the desk read as cabinetry
  // instead of a sheet on four poles. No change to physical object placement.
  const shape = new THREE.Shape()
  shape.moveTo(-1.49, .919); shape.lineTo(.84, .919); shape.lineTo(.84, .724)
  shape.bezierCurveTo(.62,.722,.69,.805,.48,.816)
  shape.bezierCurveTo(.12,.845,-.91,.845,-1.13,.816)
  shape.bezierCurveTo(-1.34,.802,-1.27,.724,-1.49,.724)
  shape.closePath()
  const apron = new THREE.Mesh(new THREE.ExtrudeGeometry(shape, {
    depth: .04, bevelEnabled: true, bevelThickness: .008,
    bevelSize: .009, bevelSegments: 1, curveSegments: 8,
  }), new THREE.MeshStandardMaterial({color:0x96675d, roughness:.72}))
  apron.position.z = .523
  apron.castShadow = apron.receiveShadow = true
  group.add(apron)
  return {group, veneer}
}

// UVs travel once around the lampshade. Pigment also modulates transmitted
// light: a folded hem stays dark even while the existing lamp switch glows.
export function makeLinenShade() {
  const n = 112, pleats = 14
  const profile = [
    [-.133,.302,1],[-.120,.309,.98],[-.099,.292,.85],
    [-.008,.231,.49],[.088,.162,.18],[.135,.116,0],
  ]
  const pos = [], uv = [], ix = []
  for (let j=0;j<profile.length;j++) {
    const [y,r,flare]=profile[j]
    for(let i=0;i<=n;i++) {
      const u=i/n, a=u*Math.PI*2, fold=.5+.5*Math.cos(pleats*a)
      const radius=r+(.004+.015*flare)*(fold*2-1)
      pos.push(radius*Math.sin(a),y-flare*.012*fold,radius*Math.cos(a))
      uv.push(u,(y+.133)/.268)
      if(j<profile.length-1 && i<n) {
        const k=j*(n+1)+i, h=k+n+1
        ix.push(k,k+1,h, k+1,h+1,h)
      }
    }
  }
  const geo=new THREE.BufferGeometry()
  geo.setAttribute('position',new THREE.Float32BufferAttribute(pos,3))
  geo.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2))
  geo.setIndex(ix)
  geo.computeVertexNormals()
  // Stitch normals at the UV seam just as on a closed piece of cloth.
  const normal=geo.attributes.normal
  for(let j=0;j<profile.length;j++) {
    const k=j*(n+1)
    const v=new THREE.Vector3().fromBufferAttribute(normal,k)
      .add(new THREE.Vector3().fromBufferAttribute(normal,k+n)).normalize()
    normal.setXYZ(k,v.x,v.y,v.z); normal.setXYZ(k+n,v.x,v.y,v.z)
  }
  const canvas=document.createElement('canvas')
  canvas.width=224; canvas.height=64
  const ctx=canvas.getContext('2d')
  for(let x=0;x<224;x++) {
    const fold=.5+.5*Math.cos(x*Math.PI/8)
    ctx.fillStyle=`rgb(${Math.round(211+41*fold)},${Math.round(177+50*fold)},${Math.round(134+52*fold)})`
    ctx.fillRect(x,0,1,64)
  }
  // One wide folded binding and the two hand-sewn lines, not hundreds of
  // separate meshes. Mipmaps collapse them gracefully at overview scale.
  ctx.fillStyle='#8155358c'; ctx.fillRect(0,0,224,4); ctx.fillRect(0,53,224,9)
  ctx.fillStyle='#80583c';ctx.fillRect(0,62,224,2)
  ctx.fillStyle='#f3d7a8';for(let x=1;x<224;x+=8) ctx.fillRect(x,55,4,1)
  const map=new THREE.CanvasTexture(canvas)
  map.colorSpace=THREE.SRGBColorSpace
  const material=new THREE.MeshStandardMaterial({map, emissiveMap:map, roughness:.91,
    emissive:0xffb978, emissiveIntensity:.9, side:THREE.DoubleSide})
  const shade=new THREE.Mesh(geo,material)
  shade.position.y=.74
  shade.castShadow=true
  return shade
}

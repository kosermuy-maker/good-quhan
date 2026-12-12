import * as T from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import { batchPaint, turned } from './craft.js'

function place(parent, geometry, material, x, y, z) {
  const mesh = new T.Mesh(geometry, material)
  mesh.position.set(x, y, z)
  mesh.castShadow = mesh.receiveShadow = true
  parent.add(mesh)
  return mesh
}

// Extrude an annular sector with closed ends, then drop the shoulders
// smoothly towards the armrests. The centre of the opening faces local +Z.
export function upholsteredBack(radius, thickness, height, span, roll) {
  const shape = new T.Shape()
  const start = Math.PI / 2 - span / 2, end = start + span
  shape.absarc(0, 0, radius - roll, start, end, false)
  shape.absarc(0, 0, radius - thickness + roll, end, start, true)
  shape.closePath()
  const geo = new T.ExtrudeGeometry(shape, {
    depth: height - 2 * roll, bevelSegments: 3, curveSegments: 16,
    bevelThickness: roll, bevelSize: roll, steps: 1,
  })
  geo.rotateX(-Math.PI / 2).translate(0, roll, 0)
  const p = geo.attributes.position
  for (let i = 0; i < p.count; i++) {
    const side = Math.abs(Math.atan2(p.getX(i), -p.getZ(i))) / (span / 2)
    const y = p.getY(i)
    p.setY(i, y * (1 - .39 * T.MathUtils.smoothstep(side, .25, 1)))
    p.setZ(i, p.getZ(i) - .08 * y)
  }
  geo.computeVertexNormals()
  return geo
}

function welt(group, radius, y, width, material) {
  place(group, new T.TorusGeometry(radius, width, 6, 40), material, 0, y, 0).rotation.x = Math.PI / 2
}

export function studyChair(cloth, brass) {
  const chair = new T.Group()
  chair.position.set(-.1, 0, 1.07)
  chair.rotation.y = Math.PI + .18
  const trim = new T.MeshStandardMaterial({ color: 0xe6cb99, roughness: .75 })
  const seat = turned([[0,.49],[.28,.49],[.335,.505],[.36,.54],[.36,.57],[.347,.6],[.31,.615],[.21,.621],[0,.61]])
  place(chair, seat, cloth, 0, 0, 0)
  place(chair, upholsteredBack(.389, .094, .57, Math.PI * .91, .027), cloth, 0, .5, 0)
  welt(chair, .357, .556, .009, trim)
  place(chair, turned([[0,.045],[.068,.045],[.062,.109],[.04,.152],[.031,.435],[.106,.483],[.22,.49],[.22,.502]]), brass, 0, 0, 0)
  for (let i = 0; i < 5; i++) {
    const a = i * Math.PI * .4
    const x = Math.sin(a), z = Math.cos(a)
    const spoke = place(chair, new RoundedBoxGeometry(.046,.033,.318,1,.012), brass, x*.159, .081, z*.159)
    spoke.rotation.set(.147, a, 0, 'YXZ')
    place(chair, new T.CylinderGeometry(.027,.037,.059,10), brass, x*.301, .03, z*.301)
  }
  batchPaint(chair)
  return chair
}

export function readingChair(cloth, wood) {
  const lounge = new T.Group()
  lounge.position.set(-2.45, .104, 1.48)
  lounge.rotation.y = .58
  const piping = new T.MeshStandardMaterial({ color: 0x829d81, roughness: .85 })
  place(lounge, turned([[0,0],[.52,0],[.57,.04],[.56,.11],[0,.11]]), wood, 0, 0, 0)
  place(lounge, turned([[0,.069],[.55,.069],[.632,.092],[.676,.18],[.677,.325],[.63,.39],[0,.39]]), cloth, 0, 0, 0)
  place(lounge, turned([[0,.348],[.52,.348],[.592,.386],[.60,.461],[.568,.508],[.426,.529],[0,.521]]), cloth, 0, 0, .081)
  welt(lounge, .672, .337, .013, piping)
  place(lounge, upholsteredBack(.687,.17,.797,Math.PI*1.19,.056), cloth, 0, .269, 0)
  const pillow = place(lounge, new RoundedBoxGeometry(.50,.395,.203,4,.095),
    new T.MeshStandardMaterial({color:0xd48889, roughness:.95, map:cloth.map}), -.14,.69,-.263)
  pillow.rotation.set(-.26,.28,.09)
  const foot = new T.Group()
  foot.position.set(.24,0,1.097)
  place(foot, turned([[0,0],[.29,0],[.29,.046],[0,.046]]), wood,0,0,0)
  place(foot, turned([[0,.034],[.31,.034],[.355,.077],[.36,.265],[.34,.318],[.29,.342],[0,.36]]), cloth,0,0,0)
  welt(foot,.36,.253,.009,piping)
  lounge.add(foot)
  return { lounge, pillow }
}

// A single low-frequency print keeps the keyboard legible without a mesh per key.
export function keyboard() {
  const canvas = document.createElement('canvas')
  canvas.width = 512
  canvas.height = 288
  const ctx = canvas.getContext('2d')
  ctx.fillStyle = '#b6a99e'
  ctx.fillRect(0,0,512,288)
  ctx.fillStyle = '#5a5053'
  ctx.fillRect(0,0,512,176)
  for (let row = 0; row < 6; row++) {
    for (let col=0; col<14; col++) {
      if (row === 5 && col > 3 && col < 10) continue
      ctx.fillStyle = '#26232b'
      ctx.fillRect(4+col*36, 4+row*28, row===5 && col===3 ? 248 : 32, 24)
    }
  }
  ctx.strokeStyle='#7a6c6d'
  ctx.lineWidth=4
  ctx.strokeRect(158,190,196,92)
  const map = new T.CanvasTexture(canvas)
  map.colorSpace = T.SRGBColorSpace
  map.anisotropy = 4
  const mesh = new T.Mesh(new T.PlaneGeometry(.603,.355), new T.MeshStandardMaterial({map, roughness:.58}))
  mesh.rotation.x = -Math.PI/2
  mesh.position.set(0,.021,.023)
  return mesh
}

export function bindVolume(group, cover, pages) {
  const board = new RoundedBoxGeometry(.48,.009,.35,1,.004)
  for (const y of [-.024,.024]) place(group,board,cover,0,y,0)
  place(group, new RoundedBoxGeometry(.036,.057,.35,1,.014),cover,-.224,0,0)
  return place(group, new T.BoxGeometry(.436,.04,.327), pages,.009,0,0)
}

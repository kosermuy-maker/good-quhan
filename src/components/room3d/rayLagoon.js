import * as T from 'three'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { batchPaint } from './craft.js'
import { addPaperShadows } from './paperLight.js'

const rayUrl = new URL('../../assets/ray-lagoon.glb', import.meta.url).href
const { sin, cos } = Math
const { clamp, lerp, smoothstep } = T.MathUtils
export const berth = new T.Vector2(5.66, -1.73)
const focus = new T.Vector3(8.95, -.80, -.16)
const eye = new T.Vector3(12.2, 4.7, 2.88)
const depth = .69
const shoal = new T.Vector2(9.77, .06)

export function lagoonPaths(beaconPath) {
  const fork = [beaconPath.points.at(-2), new T.Vector2(6.05, .26),
    new T.Vector2(5.82, -.61), new T.Vector2(5.52, berth.y)]
  return {
    branch: new T.SplineCurve(fork),
    walk: new T.SplineCurve([...beaconPath.points.slice(0, -2), ...fork, new T.Vector2(7.54, berth.y)]),
  }
}

// Depress only the sand inside the pool. Its perimeter, the foam and the
// contact plane stay at high water for every camera, including the overview.
export function carveLagoon({ water, coast, tide }) {
  const { position, color } = water.geometry.attributes
  const tint = new T.Color()
  const jade = new T.Color(0x90ead2), pool = new T.Color(0x43c9c9), blue = new T.Color(0x248dad)
  for (let i = 0; i < position.count; i++) {
    const x = position.getX(i), z = position.getZ(i), d = x - coast(z)
    const weight = smoothstep(d, 0, .56) * (1 - smoothstep(x, 11.78, 12.4))
      * (1 - smoothstep(Math.abs(z), 2.28, 3.66))
    if (weight <= 0) continue
    position.setY(i, tide - depth * weight)
    const glint = sin(7 * z + 2 * sin(4 * x)) * cos(6 * x + 3 * z)
    tint.copy(jade).lerp(pool, smoothstep(d, .08, 2.26)).lerp(blue, smoothstep(d, 2.2, 4.6))
      .multiplyScalar(.98 + .13 * glint + .25 * glint ** 6)
    color.setXYZ(i, lerp(color.getX(i), tint.r, weight),
      lerp(color.getY(i), tint.g, weight), lerp(color.getZ(i), tint.b, weight))
  }
  water.geometry.computeBoundingSphere()
}

function bottomDetails(group, tide, beacon) {
  const y = tide - depth
  const sand = new T.Group()
  const pebble = new T.IcosahedronGeometry(1, 0)
  const palette = [0x77aea9, 0x617f91, 0xa9bfab, 0xf0deb7, 0xfb9966]
    .map(color => new T.MeshStandardMaterial({ color, roughness: .92 }))
  const contacts = [[7.39, y + .008, -1.74, 2.02, .62, .51], [7.98, y + .008, .32, 1.22, .85, .46]]
  for (let i = 0; i < 9; i++) {
    const base = new T.Mesh(pebble, palette[i % 2])
    const a = .69*i
    base.position.set(beacon.x + .46*cos(a), y + .20, beacon.y + .41*sin(a))
    base.scale.set(.40, .61, .36)
    base.rotation.y = i
    sand.add(base)
  }
  for (const [x, z, size] of [[8.68, 1.54, .22], [8.15, 1.04, .17], [10.34, -1.67, .16],
    [9.08, -2.14, .12], [10.82, .44, .105], [9.38, 1.82, .14]]) {
    contacts.push([x, y + .008, z, size*2.7, size*1.9, .38])
    for (let i = 0; i < 9; i++) {
      const stone = new T.Mesh(pebble, palette[i % 4])
      const r = size / (1 + .39*i)
      stone.position.set(x + .34 * i * size * Math.cos(5*i), y + .18*r, z + .24*i*size*Math.sin(5*i))
      stone.scale.set(r*1.15, r*.52, r*.89)
      stone.rotation.y = i
      sand.add(stone)
    }
    if (size < .15) continue
    for (let i = 0; i < 5; i++) {
      const arm = new T.Mesh(pebble, palette[4])
      const theta = i * Math.PI * .4 + x
      arm.position.set(x + size*(.3*sin(theta) - 1.4), y + .036, z + size*(.3*cos(theta) + .84))
      arm.scale.set(.16*size, .027, .41*size)
      arm.rotation.y = theta
      sand.add(arm)
    }
  }
  batchPaint(sand)
  group.add(sand)
  addPaperShadows(group, contacts)
}

function lampHalo(x, z) {
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = 64
  const ctx = canvas.getContext('2d')
  const light = ctx.createRadialGradient(32,32,0,32,32,32)
  light.addColorStop(0, '#fff4ae')
  light.addColorStop(.33, '#ffb45388')
  light.addColorStop(1, '#ff942000')
  ctx.fillStyle = light
  ctx.fillRect(0,0,64,64)
  const halo = new T.Sprite(new T.SpriteMaterial({
    map: new T.CanvasTexture(canvas), transparent: true, depthWrite: false,
    blending: T.AdditiveBlending, toneMapped: false,
  }))
  halo.position.set(x + .19, .86, z + .17)
  halo.scale.setScalar(1.44)
  return halo
}

// A single flat wash avoids drawing a second copy of all the eyes and spots
// onto the sand. It follows the body, with softer edges than the fins.
function rayShadow() {
  const outline = new T.Shape()
  outline.moveTo(0, -.51)
  outline.bezierCurveTo(.09, -.51, .07, -.37, .22, -.23)
  outline.lineTo(.71, .21)
  outline.quadraticCurveTo(.35, .09, .18, .23)
  outline.quadraticCurveTo(0, .56, -.18, .23)
  outline.quadraticCurveTo(-.35, .09, -.71, .21)
  outline.lineTo(-.22, -.23)
  outline.bezierCurveTo(-.07, -.37, -.09, -.51, 0, -.51)
  return new T.ShapeGeometry(outline, 6).rotateX(-Math.PI/2)
}

// The glimmer is pinned to the deformed tail tip. One small point batch per
// animal, with no particle simulation, bloom pass, or additional scene light.
function tailLights(mesh) {
  const vertices = mesh.geometry.attributes.position
  let tip = 0
  for (let i = 1; i < vertices.count; i++) {
    if (vertices.getZ(i) < vertices.getZ(tip)) tip = i
  }
  const dots = new T.BufferGeometry()
  const coords = []
  for (let i = 0; i < 12; i++) coords.push(.043*cos(8*i), .028*sin(3*i), .37-.046*i)
  dots.setAttribute('position', new T.Float32BufferAttribute(coords, 3))
  const points = new T.Points(dots, new T.PointsMaterial({
    color: 0x87ffed, size: .032, transparent: true, depthWrite: false, toneMapped: false,
    blending: T.AdditiveBlending,
  }))
  mesh.add(points)
  return (daylight, phase) => {
    points.visible = daylight < .35
    if (!points.visible) return
    mesh.getVertexPosition(tip, points.position)
    points.material.opacity = (.52 + .1*sin(phase)) * (1 - daylight/.35)
  }
}

import { hat, lanterns } from './winter'
function swimmer(group, mesh, silhouette, young, tide, beacon) {
  const cap=hat()
  cap.name='WinterCap'
  cap.position.set(0,.14,.18)
  cap.visible=false
  mesh.add(cap)
  const size = young ? .73 : 1.08
  mesh.scale.setScalar(size)
  const shadow = new T.Mesh(silhouette, new T.MeshBasicMaterial({
    color: 0x103f58, transparent: true, opacity: .32, depthWrite: false, toneMapped: false,
  }))
  shadow.scale.setScalar(size)
  mesh.material = mesh.material.clone()
  mesh.material.side = T.FrontSide
  mesh.material.emissive.setHex(0x1d6481)
  const glow = tailLights(mesh)
  group.add(mesh, shadow)

  // The two quadrature keys deform the full disc (including spots) and tail.
  const pos = mesh.position
  let yaw = 0, started = false
  return (t, dt, centre, pull, daylight, still, close, festive) => {
    cap.visible=festive
    const phase = (young ? 3.24 : 2.48)*t + (young ? 2.3 : 0)
    // Swim on opposite sides of the same moving centre, including on repeat taps.
    const angle = .46*t + (young ? 4.61 : 1.33)
    const across = (.72 - .13*pull) * cos(angle)
    const along = (.64 - .08*pull) * sin(angle)
    // Bend the inner arc around the submerged granite, allowing for wing span.
    const bx = centre.x + across*.69 + along*.73 - beacon.x
    const bz = centre.y - across*.73 + along*.69 - beacon.y
    const clearance = Math.max(1, (young ? 1.34 : 1.58) / Math.hypot(bx, bz))
    const x = beacon.x + bx*clearance, z = beacon.y + bz*clearance
    const dx = x - pos.x, dz = z - pos.z
    if (still || !started) {
      yaw = young ? -.31 : -.32
      started = true
    } else if (dx*dx + dz*dz > 1e-9) {
      const turn = Math.atan2(dx, dz) - yaw
      yaw += Math.atan2(sin(turn), cos(turn)) * (1 - Math.exp(-4*dt))
    }
    pos.set(x, tide - (young ? .25 : .309) + .034*sin(phase), z)
    mesh.rotation.set(.046*cos(phase), yaw, .077*sin(angle), 'YXZ')
    mesh.morphTargetInfluences[0] = sin(phase)
    mesh.morphTargetInfluences[1] = cos(phase)
    mesh.material.emissiveIntensity = .042 + .26 * (1-daylight)
    glow(close ? daylight : 1, phase)
    shadow.position.set(pos.x+.05, tide-depth+.023, pos.z+.034)
    shadow.rotation.y = yaw
  }
}

export function createRayLagoon(exterior, compact) {
  const { shore, beacon, lagoonWalk } = exterior
  const { foam, tide, coast } = shore
  carveLagoon(shore)
  const group = new T.Group()
  group.name = '鳐鱼浅湾'
  group.visible = true
  exterior.group.add(group)
  const plane = new T.Plane(new T.Vector3(0, 1, 0), -tide)
  const hit = new T.Vector3()
  const centre = shoal.clone(), target = shoal.clone()
  const pathPoint = new T.Vector2()
  let time = 0, passage = 0, age = Infinity
  let disposed = false, loading = false, jetty
  let swimmers, rings, skipApproach = false
  const halo = lampHalo(beacon.x, beacon.y)
  const details = new T.Group()
  group.add(halo, details)
  const candles=lanterns()
  candles.visible=false
  group.add(candles)

  function prepare() {
    if (loading || jetty) return
    loading = true
    new GLTFLoader().loadAsync(rayUrl).then(({ scene }) => {
      if (disposed) {
        scene.traverse(node => {
          node.geometry?.dispose()
          node.material?.dispose()
        })
        return
      }
      jetty = scene.getObjectByName('Jetty')
      jetty.position.set(berth.x, tide, berth.y)
      exterior.group.add(jetty)
      const silhouette = rayShadow()
      swimmers = ['Adult', 'Calf'].map((name, i) => swimmer(group, scene.getObjectByName(name), silhouette, i === 1, tide, beacon))
    }).catch(error => {
      loading = false
      if (!disposed) console.warn('Could not load the ray lagoon', error)
    })
  }

  function prepareDetails() {
    bottomDetails(details, tide, beacon)
    rings = Array.from({ length: compact ? 3 : 4 }, (_, i) => {
      const ring = new T.Mesh(new T.RingGeometry(.964, 1, 56, 1, i*1.8, 6.05),
        new T.MeshBasicMaterial({ color: 0xfffee0, transparent: true, depthWrite: false, toneMapped: false }))
      ring.rotation.x = -Math.PI / 2
      ring.renderOrder = 3
      details.add(ring)
      return ring
    })
  }

  function atBridge(raycaster) {
    return Boolean(jetty && raycaster.intersectObject(jetty).length)
  }

  function pick(raycaster) {
    if (!raycaster.ray.intersectPlane(plane, hit)) return false
    if (hit.x <= coast(hit.z) || hit.x > 12.45 || hit.z < -5.7 || hit.z > 8) return false
    if (Math.hypot(hit.x-beacon.x, hit.z-beacon.y) < .71) return false
    return !jetty || !raycaster.intersectObject(jetty).length
  }

  function ripple(point) {
    if (!rings || passage !== 1) return
    age = 0
    const x = point?.x ?? 9.22, z = point?.z ?? .24
    for (const ring of rings) ring.position.set(x, tide+.048, z)
    // Stay clear of the beacon's rocks, even for a tap right on the waterline.
    target.set(clamp(x, 9.27, 9.93), clamp(z, -.44, .70))
  }

  function update(elapsed, daylight, reduced, stage, festive=false) {
    candles.visible=festive
    candles.position.y=tide+(reduced?0:.025*sin(time*1.3))
    // Keep the crossing on real time even if rendering stalls. Only the
    // swimming simulation needs a bounded step.
    const dt = Math.min(elapsed, .25)
    const approaching = stage === 'lagoon'
    const returning = stage === 'from-jetty'
    passage = reduced || skipApproach ? Number(approaching)
      : approaching ? Math.min(1, passage + elapsed / 3.45)
        : returning ? Math.max(0, passage - elapsed / 2.9) : 0
    skipApproach = false
    const close = passage > 0 || stage === 'bench'
    if (!rings) prepareDetails()
    if (!approaching) age = Infinity
    foam.material.opacity = .39 + .4 * daylight
    if (!reduced) time += dt
    halo.material.opacity = .76 - daylight * .64
    const still = reduced
    // In reduced motion show two still poses and a stationary ripple.
    age += dt
    const pull = reduced ? Number(age < 2.45) : smoothstep(age, 0, 1.3) * (1 - smoothstep(age, 2.45, 4.85))
    const goal = age < 2.45 ? target : shoal
    centre.lerp(goal, still ? 1 : 1 - Math.exp(-dt * (age < 2.45 ? 2.2 : 1.34)))
    for (const swim of swimmers ?? []) swim(still ? 0 : time, dt, centre, pull, daylight, still, close, festive)
    rings.forEach((ring, i) => {
      const u = reduced ? .22 + i*.20 : (age - i*.29)/2.37
      ring.visible = age < (reduced ? 2.45 : 4) && u >= 0 && u < 1
      if (!ring.visible) return
      ring.scale.setScalar(.08 + .75*u)
      ring.material.color.setHex(daylight < .25 ? 0x9ae9e6 : 0xfffee0)
      ring.material.opacity = (1-u*u)*(.58 + .34*daylight)
    })
  }

  function frame(position, aim, aspect) {
    const u = smoothstep(passage, 0, 1)
    lagoonWalk.getPointAt(u, pathPoint)
    const track = smoothstep(u, 0, .36)
    const arrive = smoothstep(u, .54, 1)
    position.set(pathPoint.x + 3.95, 4.55, pathPoint.y + 4.9)
      .lerp(exterior.benchView, 1-track).lerp(eye, arrive)
    aim.set(pathPoint.x+.57, -.18, pathPoint.y-.44)
      .lerp(exterior.benchFocus, 1-track).lerp(focus, arrive)
    const vfov = Math.max(41, T.MathUtils.radToDeg(2*Math.atan(.29/aspect)))
    return lerp(Math.max(49, T.MathUtils.radToDeg(2*Math.atan(.411/aspect))), vfov, arrive)
  }

  return { prepare, pick, ripple, update, frame, atBridge,
    atBench() { return passage === 0 },
    progress() { return passage },
    skip() { skipApproach = true },
    arrived() { return passage === 1 },
    tapWater() { ripple(hit) },
    dispose() { disposed = true },
  }
}

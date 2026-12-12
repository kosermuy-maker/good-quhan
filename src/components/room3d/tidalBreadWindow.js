import * as T from 'three'
import { turned, surface, batchPaint } from './craft.js'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'

function toastShape(width, height) {
  const shape = new T.Shape()
  shape.moveTo(-width * .36, -height * .5)
  shape.lineTo(width * .36, -height * .5)
  shape.quadraticCurveTo(width * .44, -height * .5, width * .44, -height * .37)
  shape.lineTo(width * .44, height * .07)
  shape.bezierCurveTo(width * .72, height * .36, width * .42, height * .51, 0, height * .5)
  shape.bezierCurveTo(-width * .42, height * .51, -width * .72, height * .36, -width * .44, height * .07)
  shape.lineTo(-width * .44, -height * .37)
  shape.quadraticCurveTo(-width * .44, -height * .5, -width * .36, -height * .5)
  return shape
}

export function createTidalBreadWindow(x, y, z) {
  const group = new T.Group()
  group.name = 'Tidal bread window'
  group.position.set(x, y, z)
  group.rotation.y = .88

  const shell = new T.Group()
  group.add(shell)
  const cream = 0xf6e0bf, timber = 0xa16a45, endgrain = 0x714839
  const blue = 0x588997, edge = 0x3e6570, clay = 0xb56851
  const materials = new Map()
  const matte = (color) => {
    if (!materials.has(color)) materials.set(color, new T.MeshStandardMaterial({ color, roughness: .83 }))
    return materials.get(color)
  }

  function mesh(geometry, material, position, parent = shell) {
    const part = new T.Mesh(geometry, material)
    part.position.set(...position)
    parent.add(part)
    return part
  }

  function block(position, size, color, parent, radius = .018) {
    return mesh(new RoundedBoxGeometry(...size, 1, radius), matte(color), position, parent)
  }

  function lathe(profile, color, position) {
    return mesh(new T.LatheGeometry(profile.map(([r, h]) => new T.Vector2(r, h)), 24), matte(color), position)
  }

  block([0, .045, .025], [1.48, .14, 1.15], 0xcbb09d)
  block([0, .123, .065], [1.35, .055, 1.06], 0xe1c4a1)
  block([0, .79, -.47], [1.40, 1.36, .1], cream)
  for (const a of [-.65, .65]) {
    block([a, .37, -.02], [.12, .48, .97], cream)
    block([a, 1.03, -.28], [.12, .86, .44], cream)
    block([a, .92, .46], [.09, 1.48, .10], timber)
  }
  block([0, .39, .46], [1.29, .53, .13], cream)
  for (const a of [-.49, -.244, 0, .244, .49]) block([a, .40, .538], [.015, .47, .016], 0xdcc1a0)
  block([0, .688, .40], [1.46, .085, .48], timber, shell, .03)
  block([0, .699, .628], [1.42, .027, .027], 0xca9566)
  block([0, 1.45, .47], [1.43, .10, .11], endgrain)

  const roof = new T.Group()
  roof.position.set(0, 1.53, -.01)
  roof.rotation.x = -.18
  shell.add(roof)
  block([0, 0, 0], [1.65, .11, 1.27], blue, roof, .026)
  for (const a of [-.77, -.51, -.25, 0, .25, .51, .77]) {
    block([a, .057, 0], [.024, .03, 1.23], 0x72a2aa, roof)
  }
  block([0, -.004, .63], [1.69, .088, .047], edge, roof)
  // Soft canvas valance, buttoned down where it meets each roof rib.
  for (let i = 0; i < 9; i++) {
    const x = (i - 4) * .179
    const valance = surface(8, 3, (u, v) => [
      (u - .5) * .179, -v * (.079 + .048 * Math.sin(Math.PI * u)), .043 * Math.sin(v * 2),
    ])
    // Face +Z towards the counter.
    mesh(valance, matte(i % 2 ? cream : 0xc97651), [x, -.026, .645], roof)
    mesh(new T.SphereGeometry(.012, 7, 4), matte(0xf4bc6e), [x, -.009, .659], roof)
  }
  const snow = block([0, .055, .574], [1.64, .049, .14], 0xf1f6fa, roof)
  snow.visible = false

  const hatch = new T.Group()
  hatch.position.set(0, 1.414, .47)
  hatch.rotation.x = -.15
  shell.add(hatch)
  block([0, .005, .24], [1.27, .064, .51], timber, hatch)
  for (const a of [-.425, 0, .425]) {
    block([a, -.035, .244], [.035, .025, .47], endgrain, hatch)
  }
  block([0, -.047, .444], [.20, .035, .035], endgrain, hatch)
  for (const a of [-.53, .53]) {
    const brace = block([a, 1.24, .695], [.03, .55, .03], endgrain)
    brace.rotation.x = .73
  }

  block([-.32, .68, -.226], [.53, 1.09, .29], clay)
  block([-.32, .99, -.055], [.49, .07, .25], 0xc38061)
  for (let i = 0; i < 9; i++) {
    const a = (i + .5) * Math.PI / 9
    block([-.32 + .196 * Math.cos(a), .794 + .172 * Math.sin(a), -.066],
      [.064, .058, .047], i % 2 ? 0xd9956c : 0xd4805e, shell, .007).rotation.z = a - Math.PI / 2
  }
  for (let i = 0; i < 4; i++) for (let j = 0; j < 5; j++) {
    block([.013 + j * .129, .773 + i * .128, -.418], [.124, .122, .019],
      (i + j) % 2 ? 0xd3d6ba : 0xb6cbb9, shell, .005)
  }
  const hearth = toastShape(.35, .31)
  mesh(new T.ShapeGeometry(hearth), matte(0x4a3636), [-.32, .79, -.076])
  const embers = new T.MeshStandardMaterial({ color: 0x9f5b35, emissive: 0xff9b44, emissiveIntensity: .05 })
  mesh(new T.CircleGeometry(.1, 16), embers, [-.32, .74, -.069]).scale.y = .52
  block([-.39, 1.56, -.33], [.24, .42, .24], clay)
  block([-.39, 1.78, -.33], [.30, .09, .30], 0xcf8970)
  block([.33, 1.03, -.28], [.37, .042, .29], timber)
  block([.33, .82, -.27], [.37, .042, .29], timber)
  for (const [a, height, color] of [[.21, .11, 0x739aa3], [.32, .14, 0xdfc49d], [.44, .085, 0xbe8267]]) {
    lathe([[.034,0],[.047,.01],[.046,height*.8],[.03,height*.9],[.031,height]], color, [a,1.051,-.24])
    lathe([[.035,0],[.039,.008],[.037,.016],[0,.018]], endgrain, [a,1.05+height,-.24])
    block([a, 1.051 + height * .45, -.194], [.041,.031,.005], cream, shell, .002)
    const bun = mesh(new T.SphereGeometry(.056, 12, 8), matte(0xd6914e), [a,.879,-.23])
    bun.scale.set(.94,.71,1.28)
    block([a, .907, -.201], [.046,.006,.015], 0xffdf99, shell, .002).rotation.y = -.41
  }

  const sign = new T.Group()
  sign.position.set(-.58, 1.17, .51)
  sign.rotation.y = -.08
  shell.add(sign)
  block([0, .21, .064], [.03, .035, .13], endgrain, sign)
  for (const a of [-.09, .09]) block([a, .153, .13], [.012, .11, .012], endgrain, sign)
  const signBoard = mesh(new T.ExtrudeGeometry(toastShape(.32, .29), {
    depth: .033, bevelThickness: .014, bevelSize: .014, bevelSegments: 2,
  }), matte(timber), [0, 0, .114], sign)
  mesh(new T.ShapeGeometry(toastShape(.272, .24)), matte(0xe9bd7e), [0, 0, .165], sign)
  for (const [a, h] of [[-.063, -.025], [-.002, .002], [.058, .027]]) {
    const mark = block([a, h, .169], [.085, .012, .005], endgrain, sign)
    mark.rotation.z = .30
  }

  const bowl = [.67, .08, .65]
  lathe([[0, 0], [.074, 0], [.112, .025], [.15, .10], [.15, .109], [.137, .109], [.109, .044], [0, .024]], clay, bowl)
  const bowlWater = mesh(new T.CircleGeometry(.116, 24), matte(0x719ba7), [.67, .14, .65])
  bowlWater.rotation.x = -Math.PI / 2
  const drop = mesh(new T.SphereGeometry(.013, 6, 5), new T.MeshBasicMaterial({ color: 0xcce8ee }), [.67, 1.42, .65])
  drop.scale.y = 2.4
  const ripple = mesh(new T.RingGeometry(.80, 1, 20), new T.MeshBasicMaterial({
    color: 0xd8edf1, side: T.DoubleSide, transparent: true, depthWrite: false,
  }), [.67, .142, .65])
  ripple.rotation.x = -Math.PI / 2

  lathe([[0, 0], [.20, 0], [.255, .015], [.27, .039], [.26, .043], [.22, .025], [0, .025]],
    0xd6e4dd, [.09, .731, .418])
  const cover = new T.Group()
  cover.position.set(.09, .755, .417)
  group.add(cover)
  mesh(new T.SphereGeometry(.238, 22, 12, 0, Math.PI * 2, 0, Math.PI / 2),
    matte(0xa76a46), [0, .012, 0], cover).scale.y = .64
  mesh(turned([[.023,.15],[.023,.17],[.052,.185],[.047,.202],[.029,.208],[0,.208]], 18),
    matte(endgrain), [0,0,0], cover)
  for (const y of [.052, .066, .133]) {
    const r = Math.sqrt(.238 ** 2 - ((y - .012) / .64) ** 2)
    mesh(new T.TorusGeometry(r, .004, 5, 32), matte(0xdeb177), [0,y,0], cover).rotation.x = Math.PI / 2
  }
  mesh(new T.TorusGeometry(.238, .012, 6, 28), matte(0xcd9864), [0, .018, 0], cover).rotation.x = Math.PI / 2
  batchPaint(cover)
  const pieces = [[-.018, -.20, 0xc78744, 0xf2c679], [.195, .15, 0x8e4c28, 0xd28a47]].map(([a, angle, crust, crumb]) => {
    const slice = new T.Group()
    slice.position.set(a, .777, .414)
    slice.rotation.y = angle
    group.add(slice)
    const base = mesh(new T.ExtrudeGeometry(toastShape(.157, .234), {
      depth: .022, bevelSize: .009, bevelThickness: .008, bevelSegments: 2,
    }), matte(crust), [0, 0, 0], slice)
    base.rotation.x = -Math.PI / 2
    mesh(new T.ShapeGeometry(toastShape(.139, .207)), matte(crumb), [0, .031, 0], slice).rotation.x = -Math.PI / 2
    for (const [sx, sz, size] of [[-.031, -.047, .014], [.03, -.02, .009], [-.012, .013, .012], [.026, .053, .014]]) {
      const pore = mesh(new T.CircleGeometry(size, 7), matte(crust), [sx, .0315, sz], slice)
      pore.rotation.x = -Math.PI / 2
      pore.scale.y = .57
    }
    batchPaint(slice)
    return slice
  })

  const steam = pieces.map((piece) => {
    const curve = new T.CatmullRomCurve3([
      new T.Vector3(), new T.Vector3(.016, .06, 0), new T.Vector3(-.012, .13, 0), new T.Vector3(.012, .20, .012),
    ])
    return mesh(new T.TubeGeometry(curve, 12, .005, 5, false), new T.MeshBasicMaterial({
      color: 0xfff1cf, transparent: true, depthWrite: false,
    }), [piece.position.x, .82, .415], group)
  })
  const glow = new T.PointLight(0xffac59, 0, 2.0, 2)
  glow.position.set(-.29, .96, .24)
  group.add(glow)

  // Batch fixed walls, fittings and trim while leaving weather and hit targets separate.
  const batches = new Map()
  shell.updateMatrixWorld(true)
  const inverse = shell.matrixWorld.clone().invert()
  const moving = new Set([snow, signBoard, bowlWater, drop, ripple])
  shell.traverse((part) => {
    if (!part.isMesh || moving.has(part)) return
    const geometry = part.geometry
    const baked = geometry.index ? geometry.toNonIndexed() : geometry.clone()
    baked.applyMatrix4(new T.Matrix4().multiplyMatrices(inverse, part.matrixWorld))
    if (!batches.has(part.material)) batches.set(part.material, [])
    batches.get(part.material).push({ part, baked })
  })
  for (const [material, entries] of batches) {
    const joined = new T.Mesh(mergeGeometries(entries.map(({ baked }) => baked)), material)
    joined.receiveShadow = true
    shell.add(joined)
    for (const { part, baked } of entries) {
      part.removeFromParent()
      part.geometry.dispose()
      baked.dispose()
    }
  }

  const worldPoint = (a, b, c) => group.localToWorld(new T.Vector3(a, b, c))
  const focus = worldPoint(.02, .92, .45)
  const view = worldPoint(.66, 1.83, 2.61)
  const compactView = worldPoint(.47, 1.76, 2.73)

  function update({ weather, phase, daylight, time, now, delta, reduced, revealedAt, taken }) {
    const heat = weather === 'mist' || phase === 'night' ? 1 : 1 - daylight
    glow.intensity = .13 + heat * 2.7
    embers.emissiveIntensity = .12 + heat * 1.6
    snow.visible = weather === 'snow'
    bowlWater.visible = weather === 'rain' || weather === 'mist'
    const drip = (time * .83) % 1
    drop.visible = weather === 'rain' && !reduced && drip < .66
    drop.position.y = 1.57 - 1.43 * (drip / .66) ** 1.8
    ripple.visible = weather === 'rain' && (reduced || drip >= .66)
    ripple.scale.setScalar(reduced ? .064 : .023 + (drip - .66) * .237)
    ripple.material.opacity = reduced ? .45 : Math.max(0, (1 - drip) * 2.25)

    const open = revealedAt !== null
    // Move the wooden dome to the spare end of the sill, leaving both pieces visible.
    const settle = reduced ? 1 : 1 - Math.exp(-delta * 13)
    cover.position.x = T.MathUtils.lerp(cover.position.x, open ? -.435 : .09, settle)
    cover.position.z = T.MathUtils.lerp(cover.position.z, open ? .31 : .417, settle)
    const age = open ? (now - revealedAt) / 1000 : Infinity
    pieces.forEach((piece, index) => {
      piece.visible = open && taken !== index
      const wisp = steam[index]
      wisp.visible = piece.visible && !reduced && age < 10
      if (!wisp.visible) return
      const rise = (age * .52 + index * .38) % 1
      wisp.position.y = .81 + rise * .16
      wisp.rotation.y = .5 + rise
      wisp.material.opacity = .50 * (1 - age / 10) * Math.sin(rise * Math.PI)
    })
  }

  for (const part of [drop, ripple, ...pieces, ...steam]) part.visible = false
  return { group, signBoard, cover, pieces, focus, view, compactView, update }
}

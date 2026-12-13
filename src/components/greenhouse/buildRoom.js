import * as T from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import { STUDY_STAIR } from '../../data/studyStair'
import { createWindowTideBottle } from './windowTideBottle'
import { leafGeometry, weaveThrow } from './fabrics'
import { batchPaint } from '../room3d/craft'
import { loadBloom } from './bloomModels'

const planterSoilHeight = .448

const palette = {
  edge: 0x313353, stone: 0x555477, trim: 0xf0b999, rim: 0x8a7793,
  beam: 0x245765, metal: 0x418797, glass: 0x81cee0, cream: 0xf5d4aa,
  wood: 0x906171, paleWood: 0xc58a78, paper: 0xffe1bb,
  walnut: 0x6a4150, plaster: 0x716394, panel: 0x9a86a6,
  teal: 0x428782, mint: 0x8fc1a5, rose: 0xca8196, pink: 0xe2a4a1,
  amber: 0xffc477, leaf: 0x4d936f, leafBright: 0x81a773, darkLeaf: 0x326659,
}
const woodColors = [0xb17d72, 0xb98579, 0xa87772, 0xc48b7a]
const tiles = [0x9189a1, 0xa39ab2, 0x807d99, 0xa89aa2, 0x88849e]
const random = (index) => ((Math.sin(index * 78.233 + 4.53) * 43758.5453) % 1 + 1) % 1

export function buildRoom({ connected = false } = {}) {
  const group = new T.Group()
  const materials = new Map()
  const geometries = new Map()
  const tapestry = makeGrain()
  const shadowMap = makeShadow()
  const colors = { ...palette }
  function material(value, textured = false) {
    const color = colors[value] ?? value
    const key = `${color}:${textured}`
    if (!materials.has(key)) materials.set(key, new T.MeshStandardMaterial({
      color, roughness: .88, map: textured ? tapestry : null,
    }))
    return materials.get(key)
  }

  function shape(geometry, color, x, y, z, parent = group, textured = false) {
    const mesh = new T.Mesh(geometry, typeof color === 'object' ? color : material(color, textured))
    mesh.position.set(x, y, z)
    mesh.castShadow = true
    mesh.receiveShadow = true
    parent.add(mesh)
    return mesh
  }

  function box(x, y, z, w, h, d, color, radius = 0, parent, textured = false) {
    const key = [w, h, d, radius].join()
    if (!geometries.has(key)) geometries.set(key, radius
      ? new RoundedBoxGeometry(w, h, d, 2, radius) : new T.BoxGeometry(w, h, d))
    return shape(geometries.get(key), color, x, y, z, parent, textured)
  }

  function ball(x, y, z, w, h, d, color, parent, detail = 0) {
    const key = 'ball' + detail
    if (!geometries.has(key)) geometries.set(key, new T.IcosahedronGeometry(1, detail + 1))
    const mesh = shape(geometries.get(key), color, x, y, z, parent)
    mesh.scale.set(w, h, d)
    return mesh
  }

  function pot(x, y, z, radius, height, color, parent) {
    const body = shape(new T.CylinderGeometry(radius, radius * .68, height, 14), color, x, y + height / 2, z, parent)
    shape(new T.CylinderGeometry(radius * 1.045, radius * 1.045, height * .17, 16),
      color, x, y + height * .92, z, parent)
    shape(new T.CylinderGeometry(radius * .83, radius * .83, .026, 16),
      0x49323e, x, y + height * 1.012, z, parent)
    return body
  }

  // A turned clay blank, with broad pressed flutes rather than strips glued
  // on top. sin/cos repeat across the UV seam; one continuous side mesh.
  function thrownProfile(profile, segments = 48, ribs = 0) {
    const geom = new T.LatheGeometry(profile.map(([r, h]) => new T.Vector2(r, h)), segments)
    if (!ribs) return geom
    const positions = geom.attributes.position
    for (let i = 0; i <= segments; i++) {
      const a = 2 * Math.PI * i / segments
      const flute = (.5 - .5 * Math.cos(a * ribs)) ** 1.5
      for (let j = 0; j < profile.length; j++) {
        const [radius, height, depth = 0] = profile[j]
        const r = radius - depth * flute
        positions.setXYZ(i * profile.length + j, Math.sin(a) * r, height, Math.cos(a) * r)
      }
    }
    geom.computeVertexNormals()
    // Indexed lathe geometry has duplicated first/last columns for the UVs.
    const n = geom.attributes.normal
    for (let j = 0; j < profile.length; j++) {
      const k = segments * profile.length + j
      const seam = new T.Vector3(n.getX(j) + n.getX(k), n.getY(j) + n.getY(k), n.getZ(j) + n.getZ(k)).normalize()
      n.setXYZ(j, seam.x, seam.y, seam.z)
      n.setXYZ(k, seam.x, seam.y, seam.z)
    }
    return geom
  }

  function bar(from, to, thickness, color, parent) {
    const a = new T.Vector3(...from), b = new T.Vector3(...to)
    const delta = b.clone().sub(a)
    const mid = a.addScaledVector(delta, .5)
    const beam = box(mid.x, mid.y, mid.z, thickness, delta.length(), thickness, color, 0, parent)
    beam.quaternion.setFromUnitVectors(new T.Vector3(0, 1, 0), delta.normalize())
    return beam
  }

  geometries.set('leaf', leafGeometry())
  function leaf(x, y, z, scale, angle, color, parent) {
    const blade = shape(geometries.get('leaf'), color, x, y, z, parent)
    blade.scale.setScalar(scale)
    blade.rotation.z = angle
    blade.rotation.x = .45 * Math.sin(angle + 1)
    return blade
  }

  function foliage(x, y, z, scale, seed, parent = group) {
    for (let i = 0; i < 7; i++) {
      const angle = i / 7 * Math.PI * 2 + seed
      const spread = scale * (.34 + random(i + seed) * .4)
      const tip = [x + Math.cos(angle) * spread, y + scale * (.56 + random(i + 3) * .65), z + Math.sin(angle) * spread]
      bar([x, y, z], tip, .018, 'darkLeaf', parent)
      const blade = leaf(...tip, scale * .34, angle - Math.PI / 2, ['leaf', 'leafBright', 'darkLeaf', 'mint'][i % 4], parent)
      blade.rotation.y = angle
    }
  }

  function books(x, y, z, colors, parent = group) {
    colors.forEach((color, i) => {
      const size = [.36, .31, .30][i % 3]
      const volume = new T.Group()
      volume.position.set(x + (i % 2) * .028, y + i * .071, z)
      volume.rotation.y = (i % 2 - .5) * .22
      parent.add(volume)
      box(0, 0, 0, size, .062, .24, color, .012, volume)
      box(0, .001, .073, size * .88, .040, .108, 'paper', .005, volume, true)
    })
  }

  const luminous = new T.MeshStandardMaterial({
    color: 0xffda9e, emissive: 0xffa163, emissiveIntensity: 1.7, roughness: .5,
  })
  const glass = new T.MeshPhysicalMaterial({
    color: 0x65dfdc, transparent: true, opacity: .42, metalness: .22,
    roughness: .24, side: T.DoubleSide, depthWrite: false,
  })
  // Each roof pane is a single flat sheet. Back/front sorting would just
  // submit each of those planes twice without changing its appearance.
  glass.forceSinglePass = true
  const windowGlass = new T.MeshBasicMaterial({
    color: 0x79dcea, transparent: true, opacity: .30, side: T.DoubleSide, depthWrite: false,
  })

  if (!connected) {
    // Layered plinth and a cast shadow anchor the cutaway like a tabletop model.
    box(0, -.49, 0, 9.44, .57, 6.92, 'edge', .15)
    box(0, -.228, 0, 9.51, .13, 6.98, 'rim', .042)
    box(0, -.151, 0, 9.37, .07, 6.84, 'trim', .024)
    box(0, -.08, 0, 9.28, .13, 6.76, 'stone', .035)
    const shadow = new T.Mesh(new T.PlaneGeometry(16.4, 12), new T.MeshBasicMaterial({
      map: shadowMap, transparent: true, depthWrite: false, color: 0x16172f, opacity: .78,
    }))
    shadow.position.set(.32, -.82, .48)
    shadow.rotation.x = -Math.PI / 2
    group.add(shadow)

  }

  // A cool stone potting bay and warm oak dais split the two halves of the room.
  const flooring = new T.Group()
  group.add(flooring)
  for (let row = 0; row < 8; row++) {
    for (let column = 0; column < 5; column++) {
      const patina = row * 5 + column
      box(-4.09 + column * .9, -.008, -2.86 + row * .80, .877, .065, .774,
        tiles[Math.floor(random(patina) * tiles.length)], .008, flooring, true)
    }
  }
  for (let row = 0; row < 13; row++) {
    const z = -3.01 + row * .485
    const offset = (row % 3 - 1) * .29
    box(1.26 + offset / 2, .029, z, 2.71 + offset, .108, .454, woodColors[row % 4], .012, flooring, true)
    box(3.53 + offset / 2, .029, z, 1.79 - offset, .109, .453, woodColors[(row + 2) % 4], .012, flooring, true)
  }
  box(-.06, .016, .02, .13, .13, 6.55, 'paleWood', .027)
  box(2.24, .013, 3.15, 4.56, .13, .14, 'paleWood', .02)
  box(-2.39, .007, 3.16, 3.56, .094, .13, 'metal', .012)

  // The left roof stays glass; the near edge is cut away to expose the shared pot.
  for (let i = 0; i < 6; i++) {
    const x = -4.51 + i * .86
    const y = 3.19 + Math.min(i, 5 - i) * .44
    bar([x, .19, -3.21], [x, y, -3.21], .106, 'beam')
    if (i < 5) {
      const pane = box(x + .43, 1.90, -3.22, .79, 2.61, .024, windowGlass)
      pane.castShadow = false
      bar([x + .025, 1.95, -3.178], [x + .825, 1.95, -3.178], .047, 'metal')
      bar([x + .425, .54, -3.179], [x + .425, 3.17, -3.179], .038, 'metal')
    }
  }
  // Timber liners catch the light independently of the darker iron structure.
  box(-2.36, .44, -3.12, 4.40, .12, .26, 'paleWood', .024, group, true)
  for (const x of [-4.51, -2.79, -1.07, -.21]) {
    box(x, 1.80, -3.13, .103, 2.74, .10, 'wood', .016, group, true)
  }
  for (const z of [-3.2, -2.14, -1.08, -.02, 1.04, 2.10, 2.55]) {
    if (!connected || z !== 1.04) bar([-4.52, .03, z], [-4.52, 3.12, z], .105, 'beam')
    bar([-4.54, 3.20, z], [-2.39, 4.52, z], .103, 'beam')
    bar([-2.39, 4.52, z], [-.15, 3.20, z], .098, 'metal')
    bar([-2.89, 4.19, z], [-1.86, 4.19, z], .048, 'beam')
    bar([-2.39, 4.51, z], [-2.39, 4.16, z], .049, 'paleWood')
    box(-2.39, 4.186, z, .084, .084, .084, 'amber', .016)
  }
  if (connected) {
    for (const z of [.28, 1.47]) bar([-4.52,.035,z],[-4.52,3.19,z],.082,'beam')
    bar([-4.52,2.55,.28],[-4.52,2.55,1.47],.082,'metal')
  }
  for (const height of [.38, 1.11, 2.13, 3.19]) {
    if (connected && height < 3) {
      bar([-4.52, height, -3.23], [-4.52, height, .28], .10, 'beam')
      bar([-4.52, height, 1.47], [-4.52, height, 2.55], .10, 'beam')
    } else {
      bar([-4.52, height, -3.23], [-4.52, height, 2.55], .10, 'beam')
    }
    bar([-4.52, height, -3.22], [-.16, height, -3.22], .095, 'beam')
  }
  bar([-2.39, 4.51, -3.25], [-2.39, 4.51, 2.6], .122, 'beam')
  bar([-.15, 3.2, -3.24], [-.15, 3.2, 2.57], .105, 'beam')
  bar([-3.46, 3.85, -3.22], [-3.46, 3.85, 2.54], .065, 'metal')
  bar([-1.28, 3.87, -3.22], [-1.28, 3.87, 2.54], .062, 'metal')
  for (let i = 0; i < 5; i++) {
    const z = -2.68 + i * 1.065
    const pane = shape(new T.PlaneGeometry(2.50, 1.0), glass, -3.45, 3.86, z)
    pane.rotation.set(-Math.PI / 2, 0, .55, 'ZYX')
    pane.castShadow = false
    const skylight = shape(new T.PlaneGeometry(2.60, 1.01), glass, -1.27, 3.86, z)
    skylight.rotation.set(-Math.PI / 2, 0, -.533, 'ZYX')
    skylight.castShadow = false
    const reflection = box(-3.92, 3.63, z + .19, .57, .015, .045, windowGlass)
    reflection.rotation.z = .55
    reflection.castShadow = false
    if (i < 4 && (!connected || i !== 3)) {
      const side = box(-4.53, 2.24, z, .018, 1.95, 1.02, windowGlass)
      side.castShadow = false
    }
  }

  // Tall plaster wall, wood casings, and a circular Art Nouveau window in the lounge.
  box(2.14, 1.70, -3.18, 4.62, 3.39, .26, 'plaster', .05, group, true)
  box(2.15, 3.34, -3.10, 4.75, .155, .39, 'beam', .035)
  // The little canvas sunblind borrows the coral sail from the harbour.
  // Build both colours before batching; the round window and chime stay clear.
  if (connected) {
    const strip = 4.7 / 13
    for (let i = 0; i < 13; i++) {
      const x = -.21 + strip * (i + .5)
      const fabric = i % 2 ? 'paper' : 0xd55c4a
      box(x, 3.31, -2.8, strip, .065, .88, fabric, .015, group, true).rotation.x = .28
      box(x, 3.145, -2.38, strip, .14, .055, fabric, .024, group, true)
      ball(x, 3.09, -2.38, strip / 2, .105, .033, fabric)
    }
  }
  box(2.16, .19, -3.01, 4.7, .24, .11, 'walnut', .027)
  box(2.17, .74, -3.014, 4.70, .105, .09, 'rim', .015)
  for (let i = 0; i < 8; i++) {
    box(-.03 + .59 * i, .42, -2.98, .50, .47, .055, i % 2 ? 'panel' : 'rim', .024, group, true)
  }
  const roundWindow = shape(new T.CircleGeometry(.82, 40), new T.MeshBasicMaterial({ color: 0x657da3 }),
    2.77, 2.05, -3.009)
  roundWindow.castShadow = false
  // Turned walnut casing: a shadowed back plate, broad convex shoulder,
  // then a thin inner bead against the glass. Keep the animated pane separate.
  const casing = thrownProfile([
    [.79, .018], [.96, .018], [.98, .032], [.98, .064], [.94, .079],
    [.915, .102], [.878, .135], [.84, .145], [.803, .135], [.777, .109], [.777, .018],
  ])
  casing.rotateX(Math.PI / 2)
  shape(casing, 'wood', 2.77, 2.05, -3.035, group, true)
  shape(new T.TorusGeometry(.793, .031, 8, 48), 'trim', 2.77, 2.05, -2.913)
  shape(new T.TorusGeometry(.953, .018, 6, 48), 'paleWood', 2.77, 2.05, -2.960)
  // Two curved tracery pieces cradle a bud rather than bisecting the view
  // with straight spokes. These are wood, not extra layers of tinted glass.
  for (const side of [-1, 1]) {
    const pts = [[0,-.77], [.07,-.35], [.27,-.04], [.39,.29], [.48,.60]]
    const arch = new T.CatmullRomCurve3(pts.map(([x, y]) => new T.Vector3(side * x, y, 0)))
    shape(new T.TubeGeometry(arch, 16, .037, 6, false), 'beam', 2.77, 2.05, -2.95)
  }
  const fan = new T.TorusGeometry(.57, .020, 6, 24, Math.PI)
  shape(fan, 'paleWood', 2.77, 2.05, -2.962)
  box(2.77, 2.05, -2.963, 1.56, .043, .047, 'beam', .006)
  box(2.77, 1.04, -2.98, 1.98, .12, .20, 'walnut', .023, group, true)
  box(2.77, 1.105, -2.91, 2.10, .085, .39, 'paleWood', .030, group, true)
  for (const x of [2.05, 3.49]) {
    box(x, .958, -2.943, .115, .17, .16, 'wood', .024)
  }
  if (connected) {
    pot(2.36, 1.148, -2.873, .128, .18, 'rose')
    foliage(2.36, 1.328, -2.873, .235, 1.72)
  }

  // Table, garden supplies, narrow shelf, and pendant lamps.
  box(-2.51, .79, -.36, 2.83, .14, 1.67, 'paleWood', .065, group, true)
  box(-2.51, .66, -.36, 2.68, .18, 1.51, 'teal', .04)
  for (const x of [-3.72, -1.30]) for (const z of [-1.01, .27]) box(x, .34, z, .155, .69, .156, 'beam', .03)
  box(-2.51, .25, -.36, 2.67, .076, 1.53, 'wood', .028, group, true)
  for (const x of [-3.33, -2.80, -2.27, -1.74]) box(x, .68, .43, .37, .10, .046, 'mint', .012)
  box(-2.48, .59, .35, 1.3, .095, .21, 'walnut', .02)
  const label = makeSeedLabel()
  const labelMesh = box(-2.48, .61, .467, .86, .19, .045, label, .015)
  labelMesh.castShadow = false
  box(-2.45, .882, -.32, 1.58, .045, 1.10, 'teal', .034)
  const mainPlanter = new T.Group()
  mainPlanter.position.set(-2.36, .90, -.28)
  group.add(mainPlanter)
  // The hero planter keeps the original soil plane at .448 and the same
  // clearance around the flower, but has a real hollow lip and a turned foot.
  const glaze = new T.MeshStandardMaterial({ color: 0x6eb5a3, roughness: .37 })
  const slip = new T.MeshStandardMaterial({ color: 0xf0cfa4, roughness: .46 })
  shape(thrownProfile([
    [.08,.014], [.44,.014], [.51,.033], [.535,.055], [.535,.073],
    [.515,.088], [.492,.09], [.483,.065], [.34,.056],
  ]), 'paleWood', 0, 0, 0, mainPlanter)
  shape(thrownProfile([
    [.30,.052], [.343,.058], [.35,.10], [.32,.12],
  ]), 0xb67860, 0, 0, 0, mainPlanter)
  shape(thrownProfile([
    [.32,.093], [.36,.107,.008], [.424,.142,.021], [.491,.215,.041],
    [.514,.277,.050], [.525,.339,.046], [.518,.378,.026], [.515,.399,.005],
    [.512,.417], [.478,.428], [.469,.415],
  ], 72, 12), glaze, 0, 0, 0, mainPlanter)
  shape(thrownProfile([
    [.505,.383], [.528,.392], [.55,.411], [.552,.437], [.541,.454],
    [.511,.462], [.487,.456], [.478,.440], [.472,.415],
  ]), slip, 0, 0, 0, mainPlanter)
  shape(new T.CylinderGeometry(.479, .475, .024, 40), 0x49323e,
    0, planterSoilHeight - .012, 0, mainPlanter)
  box(-3.43, .88, .11, .34, .063, .43, 'paper', .017).rotation.y = -.34
  box(-3.42, .915, .065, .235, .017, .036, 'teal', .005).rotation.y = -.34
  const waterCan = new T.Group()
  waterCan.position.set(-1.43, .86, -.48)
  group.add(waterCan)
  shape(thrownProfile([[0,.012],[.207,.012],[.228,.027],[.228,.053],[.189,.253],
    [.174,.273],[.138,.28],[.126,.279],[.124,.247]],28), 'mint', 0, 0, 0, waterCan)
  shape(new T.TorusGeometry(.144, .024, 8, 18), 'metal', .188, .16, 0, waterCan)
  const spout = new T.CatmullRomCurve3([[-.149,.081,0],[-.28,.123,0],[-.34,.222,0],[-.425,.31,0]]
    .map(point => new T.Vector3(...point)))
  shape(new T.TubeGeometry(spout,12,.034,8),'mint',0,0,0,waterCan)
  const nozzle = shape(thrownProfile([[.03,0],[.044,.018],[.077,.046],[.078,.061],[0,.061]],18),
    'metal',-.425,.31,0,waterCan)
  nozzle.rotation.z = .82
  shape(new T.CylinderGeometry(.14, .14, .023, 16), 'teal', 0, .28, 0, waterCan)
  books(-1.58, .338, -.01, ['teal', 'rose', 'cream'])
  box(-3.24, .33, -.44, .69, .12, .66, 'rim', .034)
  for (let i = 0; i < 4; i++) box(-3.52 + .19 * i, .39, -.45, .15, .06, .56, 'wood', .01)
  for (const [x, y, z] of [[-3.78, 1.03, -2.75], [-3.78, 1.82, -2.75], [-3.14, 2.56, -2.85]]) {
    box(x, y, z, 1.15, .09, .58, 'paleWood', .025)
    bar([x + .36, y, z + .15], [x + .36, y - .31, z - .235], .048, 'beam')
    for (let i = 0; i < 3; i++) {
      const dx = x - .39 + i * .38
      pot(dx, y + .05, z, .119 + i * .018, .18, ['rose', 'cream', 'teal'][i])
      foliage(dx, y + .2, z, .24 + .08 * i, i + y)
    }
  }
  for (const [x, y, z, scale] of [[-4.01, .04, 1.59, .78], [-3.85, .04, -2.17, .63], [.36, .08, -2.4, .59], [.39, .08, 2.49, .52]]) {
    pot(x, y, z, scale * .38, scale * .51, x > 0 ? 'rose' : 'teal')
    foliage(x, y + scale * .52, z, scale * 1.08, x + 8)
  }
  for (const [x, y, z] of [[-3.14, 3.04, -1.54], [-1.36, 2.84, -2.39], [1.31, 2.74, -1.57]]) {
    const anchorY = x < 0 ? 4.52 - Math.abs(x + 2.39) * .602 : 3.35
    if (x > 0) bar([x, anchorY, -3.19], [x, anchorY, z], .053, 'beam')
    bar([x, y, z], [x, anchorY, z], .027, 'walnut')
    box(x, y + .08, z, .255, .055, .255, 'beam', .02)
    box(x, y - .21, z, .253, .065, .253, 'beam', .02)
    box(x, y - .063, z, .185, .243, .184, luminous, .024)
    for (const dx of [-.108, .108]) for (const dz of [-.105, .105]) bar([x + dx, y + .05, z + dz], [x + dx, y - .19, z + dz], .025, 'walnut')
  }
  for (let i = 0; i < 10; i++) {
    const x = -.04 - i * .44
    const y = 3.22 - .21 * Math.sin(i / 9 * Math.PI)
    if (i > 0) bar([x + .44, 3.22 - .21 * Math.sin((i - 1) / 9 * Math.PI), -3.00], [x, y, -3.00], .016, 'walnut')
    ball(x, y - .05, -3.00, .045, .06, .044, luminous)
  }

  if (!connected) {
    // The greenhouse uses the same left-front landing as the first floor.
    const stair = STUDY_STAIR
    for (let i = 0; i < stair.steps; i++) {
      const y = -.065 - stair.rise * i
      const z = stair.landingZ + stair.run * i
      box(stair.centerX, y, z, stair.width, .13, .275, i % 2 ? stair.tread : stair.wood, .023, group, true)
      box(stair.centerX, y + .043, z + .13, stair.width + .04, .039, .058, stair.trim, .012)
    }
    for (const x of [stair.centerX - .64, stair.centerX + .63]) {
      bar([x, .73, stair.landingZ - .10], [x, .18, stair.landingZ + 1.43], .082, stair.rail)
      for (const i of [0, 2, 4, 6]) {
        const z = stair.landingZ - .09 + i * .252
        bar([x, -.05 - .095 * i, z], [x, .70 - .092 * i, z], .061, stair.rail)
      }
    }

  }

  // Upholstery, woven throw, rounded cat bed, and a tea table.
  const sofa = new T.Group()
  sofa.position.set(2.24, .089, -1.54)
  sofa.rotation.y = -.065
  group.add(sofa)
  for (const x of [-1.02, 1.02]) for (const z of [-.38, .38]) box(x, .13, z, .16, .26, .17, 'walnut', .022, sofa)
  box(0, .32, 0, 2.70, .38, 1.27, 'teal', .13, sofa, true)
  box(0, .84, -.47, 2.65, .91, .40, 'teal', .16, sofa, true)
  for (const x of [-.60, .60]) {
    box(x, .54, .075, 1.15, .24, .99, 'mint', .10, sofa, true)
    const back = box(x, .925, -.32, 1.12, .64, .24, 'mint', .10, sofa, true)
    back.rotation.x = -.11
  }
  for (const x of [-1.22, 1.22]) box(x, .64, .04, .34, .64, 1.20, 'teal', .14, sofa, true)
  for (const [x, y, z, c, angle] of [[-.73, .92, -.16, 'pink', -.21], [.70, .89, -.12, 'cream', .26], [1.04, .79, .22, 'rose', -.39]]) {
    const pillow = box(x, y, z, .52, .43, .22, c, .092, sofa, true)
    pillow.rotation.z = angle
    pillow.rotation.x = -.25
  }
  const throwCloth = weaveThrow()
  shape(throwCloth.geometry, new T.MeshStandardMaterial({
    map: throwCloth.map, roughness: .98, side: T.DoubleSide,
  }), 0, 0, 0, sofa)
  for (let i = 0; i <= 12; i++) {
    const [x, y, z] = throwCloth.hem(i / 12)
    bar([x, y, z], [x + .01 * Math.sin(i), y - .058, z + .007], .013, 'cream', sofa)
  }

  const rug = new T.Group()
  rug.position.set(2.16, .105, .84)
  rug.rotation.y = .095
  flooring.add(rug)
  box(0, .007, 0, 3.49, .039, 2.66, 'rose', .02, rug, true)
  box(0, .032, 0, 3.25, .019, 2.42, 'pink', .015, rug, true)
  box(0, .044, 0, 3.03, .012, 2.22, 0x987494, .01, rug, true)
  for (let i = 0; i < 17; i++) {
    const x = -1.61 + i * .201
    for (const z of [-1.36, 1.36]) box(x, .013, z, .032, .028, .23, 'cream', .01, rug, true)
  }
  for (let i = 0; i < 7; i++) for (const z of [-.73, .68]) {
    box(-1.15 + i * .38, .053, z, .19, .01, .19, i % 2 ? 'cream' : 'pink', 0, rug).rotation.y = Math.PI / 4
  }

  const teaTable = new T.Group()
  teaTable.position.set(1.69, .14, .85)
  group.add(teaTable)
  shape(new T.CylinderGeometry(.65, .61, .11, 32), 'paleWood', 0, .49, 0, teaTable, true)
  shape(new T.CylinderGeometry(.16, .28, .42, 12), 'walnut', 0, .24, 0, teaTable)
  shape(new T.CylinderGeometry(.34, .33, .065, 20), 'walnut', 0, .038, 0, teaTable)
  for (const [x, z, color] of [[-.22, -.09, 'cream'], [.32, .16, 'mint']]) {
    shape(new T.CylinderGeometry(.138, .11, .025, 20), color, x, .562, z, teaTable)
    shape(thrownProfile([[.048,0],[.062,.004],[.076,.025],[.09,.102],[.092,.117],
      [.081,.118],[.078,.102],[.059,.029],[0,.022]], 24), color, x, .571, z, teaTable)
    shape(new T.CylinderGeometry(.08, .08, .005, 24), 0x8d584c, x, .673, z, teaTable)
    shape(new T.TorusGeometry(.042, .011, 7, 14), color, x + .092, .625, z, teaTable)
  }
  const journal = box(.06, .563, -.32, .38, .046, .28, 'teal', .016, teaTable)
  journal.rotation.y = -.37
  box(.06, .587, -.32, .33, .014, .242, 'paper', .008, teaTable).rotation.y = -.37

  const catBed = new T.Group()
  catBed.position.set(3.5, .12, 1.53)
  group.add(catBed)
  shape(new T.CylinderGeometry(.65, .52, .23, 20), 'paleWood', 0, .12, 0, catBed)
  const wicker = shape(new T.TorusGeometry(.61, .074, 8, 32), 'cream', 0, .235, 0, catBed)
  wicker.rotation.x = Math.PI / 2
  ball(0, .245, 0, .547, .11, .541, 'rose', catBed)
  for (let i = 0; i < 26; i++) {
    const angle = i / 26 * Math.PI * 2
    box(Math.cos(angle) * .592, .134, Math.sin(angle) * .592, .042, .12, .032,
      i % 2 ? 'paper' : 'trim', .007, catBed).rotation.y = -angle
  }
  const cat = makeCat()
  cat.position.set(0, .31, 0)
  cat.rotation.y = .40
  catBed.add(cat)

  function makeCat() {
    const cat = new T.Group()
    ball(.015, .10, -.035, .365, .174, .257, 'cream', cat)
    ball(-.188, .166, .123, .192, .156, .155, 0xf9d9b0, cat)
    ball(.153, .073, .156, .122, .083, .124, 0xe6a580, cat)
    for (const x of [-.294, -.090]) {
      const ear = shape(new T.ConeGeometry(.072, .185, 5), 0xd89a7c, x, .307, .093, cat)
      ear.rotation.z = (x > -.18 ? -1 : 1) * .18
      shape(new T.ConeGeometry(.040, .101, 5), 'pink', x, .284, .138, cat).rotation.z = ear.rotation.z
    }
    for (const x of [-.252, -.126]) {
      const eye = new T.CatmullRomCurve3([
        new T.Vector3(x - .035, .172, .254), new T.Vector3(x, .155, .267), new T.Vector3(x + .032, .172, .257),
      ])
      shape(new T.TubeGeometry(eye, 5, .008, 5), 'walnut', 0, 0, 0, cat)
    }
    ball(-.187, .13, .269, .024, .013, .015, 'rose', cat)
    ball(-.039, .079, .183, .116, .063, .104, 'cream', cat)
    const tail = new T.CatmullRomCurve3([
      [.22,.105,-.16],[.385,.128,-.015],[.355,.097,.196],[.235,.09,.25],[.129,.105,.21],
    ].map((point) => new T.Vector3(...point)))
    shape(new T.TubeGeometry(tail, 16, .060, 8), 0xda967b, 0, 0, 0, cat)
    return cat
  }

  // Botanical drawings, a side stool and a woven basket fill the quieter edges.
  for (const [x, y, color] of [[.58, 2.17, 'teal'], [1.32, 1.94, 'rose']]) {
    box(x, y, -2.985, .54, .70, .064, 'paleWood', .028)
    box(x, y, -2.942, .438, .588, .026, 'paper', .012)
    bar([x - .07, y - .19, -2.91], [x + .09, y + .18, -2.91], .021, color)
    for (let i = 0; i < 4; i++) leaf(x + (i % 2 ? .08 : -.045), y - .12 + i * .087, -2.898, .088,
      i % 2 ? -.71 : .73, color, group)
  }
  for (const [x,z] of [[3.85,-.60],[-.68,1.25]]) {
    shape(new T.CylinderGeometry(.36, .33, .085, 18), 'paleWood', x, .57, z)
    for (let i = 0; i < 3; i++) {
      const a = i / 3 * Math.PI * 2
      bar([x + Math.cos(a) * .28, .11, z + Math.sin(a) * .28], [x + Math.cos(a) * .20, .56, z + Math.sin(a) * .20], .064, 'walnut')
    }
    if (x > 0) books(x, .634, z, ['cream','teal','rose'])
  }
  for (let i = 0; i < 10; i++) {
    const z = -2.67 + .45 * i
    const x = -4.34 + Math.cos(i) * .08
    const y = 3.04 - .112 * (i % 3)
    bar([-4.51, 3.18, z], [x, y, z], .024, 'darkLeaf')
    leaf(x, y, z, .183, .68, i % 2 ? 'leafBright' : 'leaf', group).rotation.y = Math.PI * .45
    leaf(x, y + .055, z, .154, -.86, 'leaf', group).rotation.y = Math.PI * .52
  }

  // Small mineral flecks stay just above the darker watered patch.
  for (let i = 1; i <= 41; i++) {
    const r = .442 * Math.sqrt(i / 41)
    ball(r * Math.cos(i * 2.4), planterSoilHeight, r * Math.sin(i * 2.4),
      .012 + random(i) * .012, .009, .014, [0x785748, 0x352839, 0xa97e61][i % 3], mainPlanter)
  }
  const plant = new T.Group()
  mainPlanter.add(plant)
  let disposed = false
  let activePlant
  const blooms = new Map()
  if (connected) {
    const sofaHitbox = new T.Mesh(new T.BoxGeometry(2.68, 1.24, 1.27), new T.MeshBasicMaterial({ visible: false }))
    sofaHitbox.position.y = .66
    sofa.add(sofaHitbox)
    bakeGreenhouseFloor(flooring, tapestry)
    mergeStaticFurnishings(group, geometries)
  }

  const planterTarget = shape(new T.CylinderGeometry(.61, .52, .78, 20),
    new T.MeshBasicMaterial({ visible: false }), 0, .39, 0, mainPlanter)
  planterTarget.castShadow = planterTarget.receiveShadow = false
  const patch = new T.CircleGeometry(.312, 48)
  const points = patch.attributes.position
  for (let i = 1; i < points.count; i++) {
    const radius = 1 + .087 * Math.sin(i * Math.PI / 6) + .04 * Math.sin(i * Math.PI / 3)
    points.setXY(i, radius * points.getX(i), radius * points.getY(i))
  }
  patch.rotateX(-Math.PI / 2)
  const damp = shape(patch, new T.MeshStandardMaterial({ color: 0x221623, roughness: .94 }),
    0, planterSoilHeight + .002, 0, mainPlanter)
  damp.scale.z = .89
  damp.castShadow = false
  const tag = new T.Group()
  tag.position.set(.252, planterSoilHeight, -.258)
  tag.rotation.set(-.19, .42, -.105)
  mainPlanter.add(tag)
  box(0, .108, 0, .045, .276, .026, 'paleWood', .006, tag)
  box(0, .239, 0, .26, .161, .033, 'cream', .016, tag)
  box(0, .239, .018, .239, .14, .011, 'beam', .005, tag)
  batchPaint(tag)
  const petals = new T.MeshStandardMaterial({ color: 0xffffff })
  const rosette = new T.Group()
  tag.add(rosette)
  for (let i = 0; i < 6; i++) {
    const a = i * Math.PI / 3
    ball(.033 * Math.cos(a), .239 + .033 * Math.sin(a), .029,
      .025, .014, .009, petals, rosette).rotation.z = a
  }
  const disk = ball(0, .239, .036, .021, .021, .011, 'amber', tag)
  batchPaint(rosette)
  const blossom = rosette.children[0].material
  // The flower has one colour per species, independent of the other trim.
  blossom.vertexColors = false
  disk.castShadow = false
  tag.visible = damp.visible = false

  // The glass and its night tints stay out of the static geometry batches.
  const tideBottle = connected ? createWindowTideBottle(group) : null

  // Attach after static mesh batching so the moving pipes stay separate.
  const windChime = new T.Group()
  windChime.position.set(.62, 3.27, -2.83)
  windChime.visible = false
  group.add(windChime)
  const chimePivot = new T.Group()
  windChime.add(chimePivot)
  box(0, .025, 0, .32, .05, .15, 'paleWood', .017, windChime)
  for (const [index, length] of [.29, .36, .25].entries()) {
    const x = (index - 1) * .107
    bar([x, 0, 0], [x, -.16, 0], .012, 'paper', chimePivot)
    shape(new T.CylinderGeometry(.026, .026, length, 10), index === 1 ? 'cream' : 'amber',
      x, -.145 - length / 2, 0, chimePivot)
  }
  bar([0, 0, -.035], [0, -.60, -.035], .011, 'cream', chimePivot)
  shape(new T.OctahedronGeometry(.092), 'pink', 0, -.61, -.035, chimePivot)
  const starShape = new T.Shape()
  starShape.moveTo(0, .145)
  starShape.lineTo(.042, .043)
  starShape.lineTo(.137, 0)
  starShape.lineTo(.042, -.043)
  starShape.lineTo(0, -.145)
  starShape.lineTo(-.042, -.043)
  starShape.lineTo(-.137, 0)
  starShape.lineTo(-.042, .043)
  starShape.closePath()
  const chimeStar = shape(new T.ShapeGeometry(starShape),
    new T.MeshBasicMaterial({ color: 0xffd58e, side: T.DoubleSide }), .24, -.25, .08, windChime)
  chimeStar.castShadow = chimeStar.receiveShadow = false
  chimeStar.visible = false
  const chimeHitbox = shape(new T.BoxGeometry(.69, .83, .33),
    new T.MeshBasicMaterial({ visible: false }), .08, -.30, 0, windChime)
  chimeHitbox.castShadow = chimeHitbox.receiveShadow = false

  function setPlant(species, level, wet = false) {
    tag.visible = Boolean(species)
    damp.visible = Boolean(species && wet)
    blossom.color.setHex(species === 'hyacinth' ? 0xc7aef0 : 0xfff0ce)
    if (activePlant?.species === species && activePlant?.level === level) return
    activePlant = { species, level }
    plant.clear()
    if (!species || !level) return
    if (level === 4) {
      const selection = activePlant
      if (!blooms.has(species)) {
        blooms.set(species, loadBloom(species)
          .then((scene) => {
            if (!scene) return null
            scene.name = `greenhouse-bloom-${species}`
            scene.position.y = planterSoilHeight
            scene.traverse((node) => {
              if (!node.isMesh) return
              node.castShadow = true
              node.receiveShadow = true
            })
            return scene
          }).catch((error) => {
            blooms.delete(species)
            if (!disposed) console.warn('Could not load greenhouse flower', error)
            return null
          }))
      }
      void blooms.get(species).then((scene) => {
        if (disposed || activePlant !== selection || !scene) return
        plant.clear()
        plant.add(scene)
      })
    }

    // Keep a bud visible while the bloom asset downloads.
    level = Math.min(level, 3)
    const stems = [0, 2, 4, 6][level]
    for (let i = 0; i < stems; i++) {
      const angle = i * 2.399
      const spread = .075 + i * .031
      const x = Math.cos(angle) * spread
      const z = Math.sin(angle) * spread
      const h = .23 + level * .125 + random(i + 25) * .28
      const tip = [x * 1.45, .44 + h, z * 1.45]
      const base = [x * .66, .42, z * .66]
      bar(base, tip, .019, 'darkLeaf', plant)
      for (const side of [-1,1]) {
        const t = side < 0 ? .26 : .47
        const origin = base.map((v,j) => T.MathUtils.lerp(v,tip[j],t))
        const length = .128 + level * .021
        const blade = leaf(...origin, length, -side * .72, side < 0 ? 'leafBright' : 'leaf', plant)
        blade.rotation.y = (i % 3 - 1) * .63
        // Seat the cupped blade's base on the stalk.
        blade.position.sub(new T.Vector3(0,-length,.19 * length).applyEuler(blade.rotation))
      }
      if (level < 3) {
        const shoot = leaf(...tip, .098, .12, 'mint', plant)
        shoot.position.y += .073
      }
      if (level === 3) {
        ball(...tip, .078, .106, .08, species === 'daisy' ? 'cream' : 0xa38acb, plant)
      }
    }
  }

  function dispose() {
    disposed = true
    plant.clear()
    for (const bloom of blooms.values()) void bloom.then((scene) => {
      scene?.traverse((node) => {
        if (!node.isMesh) return
        node.geometry.dispose()
        node.material.dispose()
      })
    })
    const usedGeometry = new Set(geometries.values())
    const usedMaterials = new Set(materials.values())
    group.traverse((node) => {
      if (!node.isMesh) return
      usedGeometry.add(node.geometry)
      usedMaterials.add(node.material)
    })
    for (const geometry of usedGeometry) geometry.dispose()
    for (const mat of usedMaterials) mat.dispose()
    throwCloth.map.dispose()
    tapestry.dispose()
    shadowMap.dispose()
    label.map.dispose()
  }

  return { group, sofa, planterTarget, setPlant, dispose, roundWindow, luminous, windChime, chimePivot, chimeStar, chimeHitbox, tideBottle }
}

// Keep the grain, bevels and real light, but mix the four ink washes into
// the opaque floor itself. Separate transparent sheets just above the tiles
// can flicker on mobile, especially at the joints and raised rug pattern.
function bakeGreenhouseFloor(flooring, tapestry) {
  const pieces = []
  flooring.updateMatrixWorld(true)
  flooring.traverse(part => {
    if (!part.isMesh) return
    const { geometry, material } = part
    const piece = geometry.index ? geometry.toNonIndexed() : geometry.clone()
    piece.applyMatrix4(part.matrixWorld)
    const colors = new Float32Array(piece.attributes.position.count * 3)
    for (let i = 0; i < colors.length; i += 3) material.color.toArray(colors, i)
    piece.setAttribute('color', new T.BufferAttribute(colors, 3))
    pieces.push(piece)
  })
  const material = new T.MeshStandardMaterial({ map: tapestry, roughness: .88, vertexColors: true })
  material.onBeforeCompile = shader => {
    // Positions are now in unscaled greenhouse coordinates. Use the original
    // ink tone after output conversion, just like the unlit paper elsewhere.
    shader.vertexShader = 'varying vec2 vFloor;\n' + shader.vertexShader.replace(
      '#include <begin_vertex>', '#include <begin_vertex>\n vFloor = position.xz;')
    shader.fragmentShader = `varying vec2 vFloor;
      float wash(vec2 center, vec2 radius) {
        float r = length((vFloor - center) / radius);
        return max(0., 1. - min(r, .48) * (.25 / .48)
          - clamp(r - .48, 0., .30) * (.51 / .30) - max(r - .78, 0.) * (.24 / .22));
      }
    ` + shader.fragmentShader.replace('#include <colorspace_fragment>', `#include <colorspace_fragment>
      float ink = .47 * wash(vec2(-2.52, -.36), vec2(2.03, 1.36))
                + .56 * wash(vec2(2.24, -1.54), vec2(1.95, 1.13))
                + .51 * wash(vec2(1.69, .85), vec2(.72, .63))
                + .52 * wash(vec2(3.5, 1.53), vec2(.87, .82));
      gl_FragColor.rgb = mix(gl_FragColor.rgb, vec3(52., 37., 73.) / 255., ink);`)
  }
  const floor = new T.Mesh(mergeGeometries(pieces), material)
  floor.name = 'Painted greenhouse floor'
  floor.castShadow = floor.receiveShadow = true
  flooring.clear().add(floor)
  for (const piece of pieces) piece.dispose()
}

// Consolidate opaque upper-floor scenery while preserving window sorting,
// the little sofa hit box and the live flower group.
function mergeStaticFurnishings(group, sharedGeometries) {
  const batches = new Map()
  const shared = new Set(sharedGeometries.values())
  const retired = new Set()
  group.updateMatrixWorld(true)
  group.traverse((node) => {
    if (!node.isMesh || node.material.transparent || !node.material.visible) return
    const key = `${node.material.id}:${node.castShadow}:${node.receiveShadow}`
    if (!batches.has(key)) batches.set(key, [])
    batches.get(key).push(node)
  })
  for (const meshes of batches.values()) {
    if (meshes.length < 3) continue
    const pieces = meshes.map(({ geometry, matrixWorld }) =>
      (geometry.index ? geometry.toNonIndexed() : geometry.clone()).applyMatrix4(matrixWorld))
    const merged = mergeGeometries(pieces)
    for (const piece of pieces) piece.dispose()
    if (!merged) continue
    const sample = meshes[0]
    const mesh = new T.Mesh(merged, sample.material)
    mesh.castShadow = sample.castShadow
    mesh.receiveShadow = sample.receiveShadow
    group.add(mesh)
    for (const source of meshes) {
      source.removeFromParent()
      if (!shared.has(source.geometry)) retired.add(source.geometry)
    }
  }
  for (const geometry of retired) geometry.dispose()
}

function makeGrain() {
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = 96
  const ctx = canvas.getContext('2d')
  ctx.fillStyle = '#f8e9de'
  ctx.fillRect(0, 0, 96, 96)
  for (let i = 0; i < 1800; i++) {
    ctx.fillStyle = i % 2 ? 'rgba(91,60,75,.11)' : 'rgba(255,248,228,.25)'
    ctx.fillRect(random(i) * 96, random(i + 1800) * 96, .7 + random(i + 3600) * 2, .65)
  }
  const texture = new T.CanvasTexture(canvas)
  texture.colorSpace = T.SRGBColorSpace
  return texture
}

function makeShadow() {
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = 96
  const ctx = canvas.getContext('2d')
  const gradient = ctx.createRadialGradient(48, 48, 12, 48, 48, 48)
  gradient.addColorStop(0, 'rgba(20,16,49,.77)')
  gradient.addColorStop(.53, 'rgba(20,16,49,.52)')
  gradient.addColorStop(1, 'rgba(20,16,49,0)')
  ctx.fillStyle = gradient
  ctx.fillRect(0, 0, 96, 96)
  return new T.CanvasTexture(canvas)
}

function makeSeedLabel() {
  const canvas = document.createElement('canvas')
  canvas.width = 256
  canvas.height = 64
  const context = canvas.getContext('2d')
  context.fillStyle = '#e9cfa5'
  context.fillRect(0, 0, 256, 64)
  context.strokeStyle = '#987668'
  context.lineWidth = 2
  context.strokeRect(6, 6, 244, 52)
  context.fillStyle = '#59454e'
  context.textAlign = 'center'
  context.textBaseline = 'middle'
  context.font = '600 25px serif'
  context.fillText('月光花房', 128, 33)
  const map = new T.CanvasTexture(canvas)
  map.colorSpace = T.SRGBColorSpace
  return new T.MeshBasicMaterial({ map })
}

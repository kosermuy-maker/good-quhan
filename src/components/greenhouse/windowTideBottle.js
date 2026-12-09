import * as T from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import { BOTTLE_LEDGE } from '../../data/bottleTide'

// An inexpensive shelf ornament, not the full interactive seascape. In this
// scale strong shapes (heel, blue water, neck and stopper) should read first.
export function createWindowTideBottle(group) {
  const display = new T.Group()
  display.name = 'greenhouse tide bottle'
  display.position.set(...BOTTLE_LEDGE)
  display.rotation.y = -.19
  group.add(display)
  const paint = (color, roughness = .64) => new T.MeshStandardMaterial({ color, roughness })
  const wood = paint(0x93635a), lip = paint(0xc28a68), paper = paint(0xffe6bd, .78)
  const add = (geometry, material, x, y, z, parent = display) => {
    const mesh = new T.Mesh(geometry, material)
    mesh.position.set(x, y, z)
    parent.add(mesh)
    return mesh
  }
  const box = (w, h, d, r, m, x, y, z, parent) =>
    add(new RoundedBoxGeometry(w, h, d, 1, r), m, x, y, z, parent)

  box(.81, .045, .315, .019, wood, -.045, .024, 0)
  box(.77, .017, .296, .007, lip, -.045, .047, 0)
  for (const x of [-.29, .194]) box(.089, .095, .235, .026, lip, x, .095, 0)

  const body = new T.Group()
  body.position.y = .243
  display.add(body)
  const outline = [
    [-.474, 0], [-.474, .105], [-.463, .145], [-.428, .173], [-.384, .181],
    [.160, .181], [.245, .171], [.295, .131], [.334, .084], [.370, .062], [.438, .062],
  ]
  const turn = (points, phi = 0, full = Math.PI * 2, segments = 36) => {
    const geometry = new T.LatheGeometry(points.map(([x, r]) => new T.Vector2(r, x)), segments, phi, full)
    geometry.rotateZ(-Math.PI / 2)
    return geometry
  }
  const glass = new T.MeshPhysicalMaterial({ color: 0x98dba7, roughness: .19, metalness: .08,
    transparent: true, opacity: .32, depthWrite: false, emissive: 0x286063, emissiveIntensity: .063 })
  // No transmission pass on the original room canvas.
  add(turn(outline), glass, 0, 0, 0, body).renderOrder = 2
  const sea = new T.MeshStandardMaterial({ color: 0x359da2, roughness: .3,
    emissive: 0x439da1, emissiveIntensity: .29, side: T.DoubleSide })
  const waterline = -.012
  add(turn([[-.46, .01], [-.447, .128], [-.401, .159], [.16, .166], [.23, .155], [.271, .115], [.282, .04]],
    0, Math.PI, 28), sea, 0, waterline, 0, body)
  const fill = new T.Shape()
  fill.moveTo(-.46, 0); fill.quadraticCurveTo(-.442, .146, -.365, .160)
  fill.bezierCurveTo(-.15, .165, .16, .174, .22, .153)
  fill.quadraticCurveTo(.268, .128, .282, 0)
  fill.quadraticCurveTo(.268, -.128, .22, -.153)
  fill.bezierCurveTo(.16, -.174, -.15, -.165, -.365, -.160)
  fill.quadraticCurveTo(-.442, -.146, -.46, 0)
  const waterCap = add(new T.ShapeGeometry(fill, 14), sea, 0, waterline + .002, 0, body)
  waterCap.rotation.x = -Math.PI / 2

  const lipGlass = paint(0xacd6bf, .35)
  add(new T.TorusGeometry(.065, .007, 7, 28), lipGlass, .426, 0, 0, body).rotation.y = Math.PI / 2
  add(new T.TorusGeometry(.065, .005, 7, 28), lipGlass, .443, 0, 0, body).rotation.y = Math.PI / 2
  const cork = add(new T.CylinderGeometry(.057, .052, .079, 16), paint(0xb58258, .90), .45, 0, 0, body)
  cork.rotation.z = -Math.PI / 2
  const mark = new T.CatmullRomCurve3([
    new T.Vector3(-.439, .109, .118), new T.Vector3(-.384, .135, .120),
    new T.Vector3(-.197, .136, .120), new T.Vector3(.075, .133, .119),
  ])
  const highlight = new T.MeshBasicMaterial({ color: 0xe4f4de, transparent: true, opacity: .48, depthWrite: false })
  add(new T.TubeGeometry(mark, 20, .0028, 5), highlight, 0, 0, 0, body).renderOrder = 3

  const mound = paint(0xe3be82)
  const island = add(new T.SphereGeometry(.098, 14, 8), mound, -.212, waterline, -.021, body)
  island.scale.set(1.15, .15, .61)
  const towerRed = paint(0xa65d58)
  add(new T.CylinderGeometry(.017, .023, .083, 10), paper, -.215, .043, -.022, body)
  add(new T.CylinderGeometry(.018, .020, .022, 10), towerRed, -.215, .049, -.022, body)
  const lantern = new T.MeshStandardMaterial({ color: 0xffc486, emissive: 0xffb45c, emissiveIntensity: .48 })
  add(new T.CylinderGeometry(.015, .017, .018, 9), lantern, -.215, .093, -.022, body)
  add(new T.ConeGeometry(.023, .035, 9), towerRed, -.215, .119, -.022, body)
  const sail = new T.Shape()
  sail.moveTo(-.037, 0); sail.lineTo(.026, 0); sail.lineTo(.003, .064); sail.closePath()
  const sailMat = paint(0xffeac6); sailMat.side = T.DoubleSide
  add(new T.ShapeGeometry(sail), sailMat, .037, .002, .077, body)
  box(.086, .015, .029, .005, lip, .034, -.003, .077, body)

  // A small pool of reflected colour on the shelf; no extra room light/shadows.
  const glowGeometry = new T.CircleGeometry(.48, 32)
  const rgba = []
  for (let i = 0; i < glowGeometry.attributes.position.count; i++) rgba.push(.24, .76, .71, i ? 0 : .32)
  glowGeometry.setAttribute('color', new T.Float32BufferAttribute(rgba, 4))
  const glow = new T.MeshBasicMaterial({ color: 0xffffff, vertexColors: true, transparent: true, depthWrite: false })
  const spill = add(glowGeometry, glow, -.04, .005, .02)
  spill.rotation.x = -Math.PI / 2
  spill.scale.y = .38

  const hitbox = add(new T.BoxGeometry(1.02, .46, .39), new T.MeshBasicMaterial({ visible: false }), .01, .222, .016)
  return {
    hitbox,
    setLight(daylight) {
      const evening = 1 - daylight
      sea.emissiveIntensity = .105 + evening * .31
      glass.emissiveIntensity = .022 + evening * .084
      lantern.emissiveIntensity = .40 + evening * .83
      glow.opacity = .18 + evening * .70
    },
  }
}

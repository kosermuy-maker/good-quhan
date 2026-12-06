import * as T from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import { UPPER_FLOOR_Y } from '../../data/moonlightHouse'
import { STUDY_STAIR } from '../../data/studyStair'

export function createHouseStructure(width, depth, grain) {
  const structure = new T.Group()
  const materials = new Map()
  const basement = 0x444561
  const lilac = 0x81738e
  const trim = STUDY_STAIR.trim
  const wood = STUDY_STAIR.wood
  const rail = STUDY_STAIR.rail

  function block(x, y, z, w, h, d, color, bevel = 0) {
    if (!materials.has(color)) {
      materials.set(color, new T.MeshStandardMaterial({ color, roughness: .81, map: color === wood ? grain : null }))
    }
    const shape = bevel ? new RoundedBoxGeometry(w, h, d, 2, bevel) : new T.BoxGeometry(w, h, d)
    const mesh = new T.Mesh(shape, materials.get(color))
    mesh.position.set(x, y, z)
    mesh.receiveShadow = true
    structure.add(mesh)
    return mesh
  }

  function beam(a, b, thickness, color) {
    const origin = new T.Vector3(...a)
    const delta = new T.Vector3(...b).sub(origin)
    const mid = origin.addScaledVector(delta, .5)
    const mesh = block(...mid, thickness, delta.length(), thickness, color)
    mesh.quaternion.setFromUnitVectors(new T.Vector3(0, 1, 0), delta.normalize())
    return mesh
  }

  // The same full-width slab caps the study walls and carries the greenhouse.
  const cap = new T.Group()
  cap.add(
    block(0, UPPER_FLOOR_Y - .15, 0, width + .48, .30, depth + .48, basement, .047),
    block(0, UPPER_FLOOR_Y - .035, 0, width + .55, .060, depth + .54, lilac, .019),
    block(0, UPPER_FLOOR_Y - .20, 0, width + .51, .041, depth + .52, trim, .012),
  )
  structure.add(cap)
  for (const [x, z] of [[-width / 2 + .04, -depth / 2], [width / 2 - .06, -depth / 2], [width / 2 - .06, depth / 2 - .10]]) {
    block(x, UPPER_FLOOR_Y / 2, z, .22, UPPER_FLOOR_Y - .24, .23, rail, .029)
    block(x, .22, z, .29, .29, .29, lilac, .029)
    block(x, UPPER_FLOOR_Y - .37, z, .31, .20, .31, trim, .022)
  }

  // An exterior return stair leaves the interior sight line open. The turn
  // and top landing join the west greenhouse opening without intersecting its panes.
  const landing = { x: -width / 2 - .89, y: UPPER_FLOOR_Y / 2, z: depth / 2 + .23 }
  const rise = 10
  const bottom = .09
  const startX = -1.35
  const endZ = .84
  const firstRun = (startX - landing.x) / rise
  const secondRun = (landing.z - endZ) / rise
  const stepWidth = 1.04

  function flight(alongX, run, start, end) {
    for (let i = 0; i < rise; i++) {
      const f = (i + .5) / rise
      const x = T.MathUtils.lerp(start[0], end[0], f)
      const z = T.MathUtils.lerp(start[2], end[2], f)
      const y = T.MathUtils.lerp(start[1], end[1], (i + 1) / rise)
      block(x, y - .066, z, alongX ? run + .032 : stepWidth, .132, alongX ? stepWidth : run + .032,
        i % 2 ? STUDY_STAIR.tread : wood, .022)
      block(x + (alongX ? run / 2 - .016 : 0), y + .007, z + (alongX ? 0 : run / 2 - .016),
        alongX ? .036 : stepWidth + .04, .026, alongX ? stepWidth + .04 : .036, trim, .007)
    }
    for (const side of [-.52, .52]) {
      const offset = alongX ? [0, 0, side] : [side, 0, 0]
      const base = (point, height) => [point[0] + offset[0], point[1] + height, point[2] + offset[2]]
      beam(base(start, -.205), base(end, -.205), .12, rail)
      beam(base(start, .60), base(end, .60), .065, rail)
      for (const mark of [.06, .36, .68, .96]) {
        const joint = start.map((value, index) => T.MathUtils.lerp(value, end[index], mark))
        beam(base(joint, -.02), base(joint, .60), .058, rail)
      }
    }
  }

  flight(true, firstRun, [startX, bottom, landing.z], [landing.x, landing.y, landing.z])
  flight(false, secondRun, [landing.x, landing.y, landing.z], [landing.x, UPPER_FLOOR_Y, endZ])
  block(landing.x, landing.y - .10, landing.z, 1.18, .21, 1.20, wood, .028)
  block(landing.x + .37, UPPER_FLOOR_Y - .08, endZ - .05, 1.85, .17, 1.16, wood, .022)
  block(landing.x, landing.y / 2, landing.z, .23, landing.y, .25, rail, .023)
  block(landing.x, .035, landing.z, .81, .17, .76, basement, .055)
  beam([landing.x, .24, landing.z], [landing.x, landing.y - .16, landing.z - .84], .09, rail)
  beam([landing.x, landing.y - .2, endZ], [landing.x, UPPER_FLOOR_Y - .17, endZ], .15, rail)
  beam([landing.x, UPPER_FLOOR_Y + .56, endZ - .57],
    [landing.x + .85, UPPER_FLOOR_Y + .56, endZ - .57], .062, rail)

  const invisible = new T.MeshBasicMaterial({ visible: false })
  const hitArea = (x, y, z, w, h, d, id) => {
    const mesh = new T.Mesh(new T.BoxGeometry(w, h, d), invisible)
    mesh.position.set(x, y, z)
    mesh.userData.houseTarget = id
    structure.add(mesh)
    return mesh
  }
  const study = hitArea(.32, 1.92, .24, width - .25, 3.45, depth - .18, 'study')
  const greenhouse = hitArea(0, UPPER_FLOOR_Y + 1.78, .0, width - .25, 3.26, depth - .35, 'greenhouse')
  const stairs = [
    hitArea((startX + landing.x) / 2, 1.28, landing.z, startX - landing.x, 2.46, 1.19, 'stairs'),
    hitArea(landing.x, 3.33, (landing.z + endZ) / 2, 1.17, 2.6, landing.z - endZ, 'stairs'),
  ]
  return { structure, cap, study, greenhouse, stairs }
}

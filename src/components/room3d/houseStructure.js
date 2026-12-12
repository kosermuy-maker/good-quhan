import * as T from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { UPPER_FLOOR_Y } from '../../data/moonlightHouse'
import { STUDY_STAIR } from '../../data/studyStair'

export function createHouseStructure(width, depth, grain) {
  const structure = new T.Group()
  const materials = new Map()
  const basement = 0x444561
  const slate = 0x546d7e
  const lilac = 0x81738e
  const trim = STUDY_STAIR.trim
  const wood = STUDY_STAIR.wood
  const rail = STUDY_STAIR.rail
  const timber = 0xd09880
  const cream = 0xe9c4a2
  const seaPaint = 0x678987

  function part(geometry, x, y, z, color, parent = structure) {
    if (!materials.has(color)) {
      materials.set(color, new T.MeshStandardMaterial({ color, roughness: .81, map: color === wood ? grain : null }))
    }
    const mesh = new T.Mesh(geometry, materials.get(color))
    mesh.position.set(x, y, z)
    mesh.receiveShadow = true
    parent.add(mesh)
    return mesh
  }

  function block(x, y, z, w, h, d, color, bevel = 0, parent = structure) {
    const shape = bevel ? new RoundedBoxGeometry(w, h, d, 1, bevel) : new T.BoxGeometry(w, h, d)
    return part(shape, x, y, z, color, parent)
  }

  function beam(a, b, thickness, color, bevel = 0) {
    const origin = new T.Vector3(...a)
    const delta = new T.Vector3(...b).sub(origin)
    const mid = origin.addScaledVector(delta, .5)
    const mesh = block(...mid, thickness, delta.length(), thickness, color, bevel)
    mesh.quaternion.setFromUnitVectors(new T.Vector3(0, 1, 0), delta.normalize())
    return mesh
  }

  // Keep the slab and its contact plane, but give the cutaway a readable
  // furniture profile: rolled maple nose, recessed paint, then a slim bead.
  const cap = new T.Group()
  const band = (drop, height, overhang, color, bevel) =>
    block(0, UPPER_FLOOR_Y - drop, 0, width + overhang, height, depth + overhang, color, bevel, cap)
  band(.15, .30, .48, basement, .047)
  band(.048, .085, .67, cream, .03)
  band(.105, .051, .59, timber, .019)
  band(.185, .124, .52, slate, .024)
  band(.253, .036, .56, trim, .015)
  band(.29, .054, .46, lilac, .021)

  // Three long insets on the exposed edges read at room scale without
  // cluttering the open sides with ornamental bars in front of the floors.
  const fascia = UPPER_FLOOR_Y - .183
  for (const f of [-1, 0, 1]) {
    block(f * width / 3.1, fascia, depth / 2 + .266, width / 3.1 - .22, .070, .030, seaPaint, .013, cap)
    block(width / 2 + .266, fascia, f * depth / 3.1, .030, .070, depth / 3.1 - .22, seaPaint, .013, cap)
  }

  for (const [x, z] of [[-width / 2 + .04, -depth / 2], [width / 2 - .06, -depth / 2], [width / 2 - .06, depth / 2 - .10]]) {
    block(x, UPPER_FLOOR_Y / 2, z, .23, UPPER_FLOOR_Y - .24, .24, rail, .036)
    const faceHeight = UPPER_FLOOR_Y - .94
    block(x, UPPER_FLOOR_Y / 2, z + .113, .118, faceHeight, .033, seaPaint, .013)
    block(x + .11, UPPER_FLOOR_Y / 2, z, .033, faceHeight, .116, seaPaint, .013)
    // Recessed, brass-capped tenons at each end of the upright.
    for (const h of [.405, UPPER_FLOOR_Y - .53]) {
      block(x, h, z, .252, .047, .262, trim, .011)
      part(new T.SphereGeometry(.029, 8, 5), x, h, z + .136, cream)
    }
    block(x, .18, z, .32, .23, .32, lilac, .032)
    block(x, .313, z, .276, .065, .281, timber, .021)
    block(x, UPPER_FLOOR_Y - .38, z, .32, .185, .32, seaPaint, .032)
    block(x, UPPER_FLOOR_Y - .291, z, .376, .066, .375, cream, .024)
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

  function handrail(from, to) {
    beam(from, to, .085, rail, .016)
    const lift = ([x, y, z]) => [x, y + .039, z]
    beam(lift(from), lift(to), .063, timber, .018)
  }

  function post(x, y, z, newel = false) {
    const size = newel ? .121 : .070
    block(x, y + .294, z, size, .61, size, seaPaint, .014)
    block(x, y + .12, z, size * 1.24, .075, size * 1.24, rail, .013)
    block(x, y + .532, z, size * 1.14, .042, size * 1.14, trim, .009)
    if (!newel) return
    block(x, y + .606, z, .155, .064, .155, rail, .02)
    part(new T.SphereGeometry(.046, 10, 8), x, y + .716, z, trim)
    part(new T.CylinderGeometry(.031, .079, .058, 8), x, y + .655, z, cream)
  }

  function flight(alongX, run, start, end) {
    for (let i = 0; i < rise; i++) {
      const f = (i + .5) / rise
      const x = T.MathUtils.lerp(start[0], end[0], f)
      const z = T.MathUtils.lerp(start[2], end[2], f)
      const y = T.MathUtils.lerp(start[1], end[1], (i + 1) / rise)
      block(x, y - .066, z, alongX ? run + .032 : stepWidth, .132, alongX ? stepWidth : run + .032,
        i % 2 ? STUDY_STAIR.tread : wood, .022)
      block(x + (alongX ? run / 2 - .016 : 0), y + .007, z + (alongX ? 0 : run / 2 - .016),
        alongX ? .048 : stepWidth + .048, .033, alongX ? stepWidth + .048 : .048, trim, .012)
    }
    for (const side of [-.52, .52]) {
      const offset = alongX ? [0, 0, side] : [side, 0, 0]
      const base = (point, height) => [point[0] + offset[0], point[1] + height, point[2] + offset[2]]
      beam(base(start, -.205), base(end, -.205), .13, rail, .02)
      handrail(base(start, .60), base(end, .60))
      for (const mark of [.06, .24, .42, .60, .78, .96]) {
        const joint = start.map((value, index) => T.MathUtils.lerp(value, end[index], mark))
        post(...base(joint, 0), mark === .06 || mark === .96)
      }
    }
  }

  flight(true, firstRun, [startX, bottom, landing.z], [landing.x, landing.y, landing.z])
  flight(false, secondRun, [landing.x, landing.y, landing.z], [landing.x, UPPER_FLOOR_Y, endZ])
  block(landing.x, landing.y - .10, landing.z, 1.18, .21, 1.20, wood, .028)
  block(landing.x, landing.y - .036, landing.z, 1.21, .079, 1.23, timber, .024)
  const turn = [landing.x - .52, landing.y + .60, landing.z + .52]
  handrail([landing.x, turn[1], turn[2]], turn)
  handrail(turn, [turn[0], turn[1], landing.z])
  post(turn[0], landing.y, turn[2], true)

  block(landing.x + .37, UPPER_FLOOR_Y - .08, endZ - .05, 1.85, .17, 1.16, wood, .022)
  block(landing.x + .37, UPPER_FLOOR_Y - .128, endZ - .05, 1.89, .051, 1.20, trim, .019)
  block(landing.x, landing.y / 2, landing.z, .23, landing.y, .25, rail, .023)
  block(landing.x, landing.y - .22, landing.z, .34, .14, .36, seaPaint, .029)
  block(landing.x, .035, landing.z, .81, .17, .76, basement, .055)
  beam([landing.x, .24, landing.z], [landing.x, landing.y - .16, landing.z - .84], .09, rail)
  beam([landing.x, landing.y - .2, endZ], [landing.x, UPPER_FLOOR_Y - .17, endZ], .15, rail)
  handrail([landing.x, UPPER_FLOOR_Y + .56, endZ - .57],
    [landing.x + .85, UPPER_FLOOR_Y + .56, endZ - .57])
  post(landing.x + .78, UPPER_FLOOR_Y - .033, endZ - .57, true)

  // Bake static architectural pieces into one draw per material, per
  // visibility group. The interactive panes remain individual meshes below.
  function batch(parent) {
    const byMaterial = new Map()
    for (const mesh of [...parent.children]) {
      if (!byMaterial.has(mesh.material)) byMaterial.set(mesh.material, [])
      byMaterial.get(mesh.material).push(mesh)
    }
    for (const [material, meshes] of byMaterial) {
      if (meshes.length === 1) continue
      const geometries = meshes.map((mesh) => {
        mesh.updateMatrix()
        const geometry = mesh.geometry.index ? mesh.geometry.toNonIndexed() : mesh.geometry
        return geometry.applyMatrix4(mesh.matrix)
      })
      const merged = new T.Mesh(mergeGeometries(geometries), material)
      merged.receiveShadow = true
      parent.remove(...meshes)
      parent.add(merged)
      geometries.forEach((geometry, i) => {
        geometry.dispose()
        if (meshes[i].geometry !== geometry) meshes[i].geometry.dispose()
      })
    }
  }
  batch(cap)
  batch(structure)
  const supports = new T.Group()
  supports.add(...structure.children)
  structure.add(supports, cap)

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
  return { structure, cap, supports, study, greenhouse, stairs, stairExit: { x: startX, z: landing.z } }
}

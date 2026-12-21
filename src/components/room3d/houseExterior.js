import * as T from 'three'
import { batchPaint } from './craft.js'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import { berth, lagoonPaths } from './rayLagoon.js'
import { makeSailCove } from './sailCove'
import { createTidalBreadWindow } from './tidalBreadWindow'
import { createTidepoolObservatory } from './tidepoolObservatory'
import { createWindowsillFlowerPath } from './windowsillFlowerPath'

const TIDE = -1.15
const YARD = -.55
const TAU = Math.PI * 2
const smooth = (a, b, x) => T.MathUtils.smoothstep(x, a, b)
const noise = (x, z) => .50 * Math.sin(x * 2.67 + z * 4.31)
  + .30 * Math.cos(x * 6.64 - z * 3.82) + .20 * Math.sin(x * 12.89 + z * 8.63)

function sheet(positions, colors, triangles, colorSize = 3) {
  const geometry = new T.BufferGeometry()
  geometry.setAttribute('position', new T.Float32BufferAttribute(positions, 3))
  geometry.setAttribute('color', new T.Float32BufferAttribute(colors, colorSize))
  geometry.setIndex(triangles)
  geometry.computeVertexNormals()
  return geometry
}

export function createHouseExterior(width, depth, stairExit) {
  const group = new T.Group()
  group.name = 'Glasswater promenade'

  const front = depth / 2
  const left = -width / 2 - 3.23, right = width / 2 + 8.16
  const back = -front - 2.12, fore = front + 4.46
  const landColor = new T.Color(0xf2d5b5), wetColor = new T.Color(0xc88d78)
  const pinkSand = new T.Color(0xe5b197), sandLight = new T.Color(0xffeac9)
  const seaEdge = new T.Color(0xc1edc6), seaShallow = new T.Color(0x53dbbf)
  const seaLagoon = new T.Color(0x14bcca), seaDeep = new T.Color(0x2388a9)
  const tintedStone = 0xa99494
  const cream = 0xffdeae
  const terra = 0xcb6264
  const materials = new Map()

  // A sandy crescent wraps the front of the slab. For every cross-section
  // the sand and the sea share the same shoreline vertex and height.
  const coast = (z) => width / 2 + 2.63
    + .45 * Math.sin(z * 1.01 + .75) + .26 * Math.cos(z * 1.93 - .42)
    + .08 * Math.sin(z * 3.16) - 3.83 * smooth(front + .46, front + 2.88, z)
    // Preserve the existing path, beach heights, bench and observatory.
    - 2.64 * smooth(front + 2.86, fore + .06, z)
  const sandY = (x, z) => TIDE + (YARD - TIDE) * smooth(0, 2.02, coast(z) - x)
  const minX = (z) => left + corner(z)
  const maxX = (z) => right - corner(z)
  function corner(z) {
    const r = 1.43
    const d = Math.min(r, z - back, fore - z)
    return r - Math.sqrt(Math.max(0, r ** 2 - (r - d) ** 2))
  }

  const standard = (color) => {
    if (!materials.has(color)) materials.set(color, new T.MeshStandardMaterial({ color, roughness: .83 }))
    return materials.get(color)
  }
  function mesh(geometry, material, x = 0, y = 0, z = 0) {
    const object = new T.Mesh(geometry, material)
    object.position.set(x, y, z)
    group.add(object)
    return object
  }
  function block(x, y, z, w, h, d, color, bevel) {
    return mesh(new RoundedBoxGeometry(w, h, d, 1, bevel), standard(color), x, y, z)
  }
  function cylinder(x, y, z, top, bottom, h, color, sides = 12) {
    return mesh(new T.CylinderGeometry(top, bottom, h, sides), standard(color), x, y, z)
  }
  function pole(a, b, bottom, top, color) {
    const start = new T.Vector3(...a), axis = new T.Vector3(...b).sub(start)
    const object = cylinder(...start.addScaledVector(axis, .5), top, bottom, axis.length(), color, 8)
    object.quaternion.setFromUnitVectors(new T.Vector3(0, 1, 0), axis.normalize())
  }

  let water
  const terrainProfile = { land: [], sea: [] }
  for (const [side, columns] of [['land', 68], ['sea', 46]]) {
    const rows = 128
    const isSea = side === 'sea'
    const positions = [], colors = [], indices = []
    for (let j = 0; j <= rows; j++) {
      const z = T.MathUtils.lerp(back, fore, j / rows)
      const from = isSea ? coast(z) : minX(z), to = isSea ? maxX(z) : coast(z)
      const row = []
      for (let i = 0; i <= columns; i++) {
        // Denser sampling at the soft-gradient waterline.
        const t = i / columns
        const s = isSea ? t ** 1.45 : 1 - (1 - t) ** 1.42
        const x = T.MathUtils.lerp(from, to, s)
        const d = Math.abs(x - coast(z))
        const y = isSea ? TIDE : sandY(x, z)
        const fleck = noise(x, z)
        const color = isSea
          ? seaEdge.clone().lerp(seaShallow, smooth(0, .66, d))
            .lerp(seaLagoon, smooth(.45, 2.35, d + .19 * Math.sin(z * 1.73)))
            .lerp(seaDeep, smooth(1.78, 4.2, d + .32 * Math.cos(z * .61)))
            .lerp(seaEdge, (.5 + .5 * Math.sin(z * 7.5 + x * 1.9 + .7 * Math.sin(z * 2.1))) ** 7 * .095)
            .multiplyScalar(1 + fleck * .033)
          : wetColor.clone().lerp(pinkSand, smooth(0, .58, d))
            .lerp(landColor, smooth(.28, 1.45, d))
            .lerp(sandLight, .12 + .12 * Math.sin(z * .82 - x * 1.33))
            .multiplyScalar(1 + fleck * .047)
        positions.push(x, y, z)
        colors.push(color.r, color.g, color.b)
        row.push([x, y, z, isSea])
        if (i < columns && j < rows) {
          const a = j * (columns + 1) + i, c = a + columns + 1
          indices.push(a, c, a + 1, c, c + 1, a + 1)
        }
      }
      terrainProfile[side].push(row)
    }
    const material = isSea
      ? new T.MeshBasicMaterial({ vertexColors: true, toneMapped: false })
      : new T.MeshStandardMaterial({ vertexColors: true, roughness: .95, emissive: 0xa26643, emissiveIntensity: .12 })
    const surface = mesh(sheet(positions, colors, indices), material)
    surface.name = isSea ? 'Turquoise shallows' : 'Ochre sand'
    surface.receiveShadow = !isSea
    if (isSea) water = surface
  }

  const cove = makeSailCove(-5.24, YARD, 5.92, 10.33, TIDE, -3.01)
  group.add(cove.group)

  // Layered finish on the diorama edge: pale strata on land with a teal
  // resin casting at the open ocean edge, both using the same silhouette.
  const { land, sea } = terrainProfile
  const boundary = [
    ...land[0], ...sea[0].slice(1),
    ...sea.slice(1).map((r) => r.at(-1)),
    ...sea.at(-1).slice(0, -1).reverse(), ...land.at(-1).slice(0, -1).reverse(),
    ...land.slice(1, -1).reverse().map((r) => r[0]),
  ]
  const boardPositions = [], boardColors = [], boardIndices = []
  const layers = [
    [null, 1.00, 0xebbc85, 0x5db6b8],
    [-1.25, 1.00, 0xcb9a8a, 0x498da5],
    [-1.41, .997, 0xcca39c, 0x5690a7],
    [-1.46, .999, 0xf0be9c, 0x91bebc],
    [-1.51, 1.001, 0xd4a4a1, 0x588099],
    [-1.72, .997, 0x827989, 0x388997],
    [-1.82, .989, 0x527d87, 0x47768d],
  ]
  const centerX = (left + right) / 2, centerZ = (back + fore) / 2
  const count = boundary.length
  for (let l = 0; l < layers.length; l++) {
    const [height, scale, clay, resin] = layers[l]
    boundary.forEach(([x, top, z, waterSide], i) => {
      const color = new T.Color(waterSide ? resin : clay).multiplyScalar(1 + noise(x * .41, z * .41) * .05)
      boardPositions.push(T.MathUtils.lerp(centerX, x, scale), height ?? top, T.MathUtils.lerp(centerZ, z, scale))
      boardColors.push(color.r, color.g, color.b)
      if (!l) return
      const a = (l - 1) * count + i, b = (l - 1) * count + (i + 1) % count
      boardIndices.push(a, b, a + count, b, b + count, a + count)
    })
  }
  mesh(sheet(boardPositions, boardColors, boardIndices),
    new T.MeshStandardMaterial({ vertexColors: true, roughness: .9, side: T.DoubleSide }))

  // Tapered brush strokes: the first trace sits on wet sand, the following
  // shells curl independently in the shallows. No translucent water stack
  // or per-frame shader work on the mobile renderer.
  const foamPositions = [], foamColors = [], foamIndices = []
  function stroke(from, to, samples, path, thickness, color, opacity) {
    const tone = new T.Color(color), base = foamPositions.length / 3
    for (let i = 0; i <= samples; i++) {
      const t = i / samples, z = T.MathUtils.lerp(from, to, t), x = path(z, t)
      const fade = smooth(0, .095, t) * (1 - smooth(.90, 1, t))
      for (const side of [-1, 0, 1]) {
        const edgeX = x + side * thickness(z, t) * (.28 + .72 * fade)
        foamPositions.push(edgeX, sandY(edgeX, z) + .016, z)
        foamColors.push(tone.r, tone.g, tone.b, opacity * fade * (side ? 0 : .81 + .19 * Math.sin(z * 9 + x * 15)))
      }
      if (i < samples) for (let col = 0; col < 2; col++) {
        const a = base + 3 * i + col
        foamIndices.push(a, a + 3, a + 1, a + 3, a + 4, a + 1)
      }
    }
  }
  stroke(back + .16, fore - .22, 136, z => coast(z) + .015 + .018 * Math.sin(z * 8.5),
    z => .113 + .042 * Math.sin(z * 3.7 + .6) + .015 * Math.sin(z * 18.4), 0xfff7df, .98)
  const waves = [
    [-4.22,-1.34,.39,.085,.93], [-1.61,1.90,.49,.116,.88], [1.71,4.39,.46,.11,.94], [4.15,6.20,.40,.1,.90],
    [-4.36,-2.10,1.09,.082,.77], [-2.39,1.02,1.25,.085,.82], [.92,3.76,1.02,.10,.89], [3.60,6.07,1.28,.095,.83],
    [-3.76,-1.31,1.96,.062,.68], [-1.15,1.82,1.76,.075,.75], [1.79,5.40,2.02,.067,.70],
    [2.58,5.92,2.88,.052,.53],
  ]
  waves.push([-5.47,-3.81,.58,.108,.83], [5.76,7.89,.68,.09,.95], [6.29,7.88,1.58,.085,.78],
    [5.64,7.66,2.31,.12,.8], [5.29,7.67,3.59,.065,.67], [2.39,7.22,4.73,.065,.62])
  waves.forEach(([z0, z1, offset, w, alpha], i) => {
    // Preserve shape at the rounded board edge, tapering detached crests.
    stroke(front - 3.60 + z0, front - 3.60 + z1, 46,
      (z, t) => Math.min(maxX(z) - .12, coast(z) + offset
        + .17 * Math.sin(z * (1.6 + .09 * i) + i) + .06 * Math.sin(z * 5.2 + .9 * i) + .14 * Math.sin(t * Math.PI)),
      z => w * (.72 + .21 * Math.sin(z * 7.4 + i) + .09 * Math.cos(z * 16)), i < 4 ? 0xfaffec : 0xeafbef, alpha)
  })
  for (let i = 0; i < 19; i++) {
    const za = back + .42 + ((i * 2.613) % (fore - back - 1.38)), length = .17 + .51 * (i % 6) / 5
    const xa = coast(za) + .27 + ((i * 1.673) % 1.75)
    stroke(za, za + length, 10, (z, t) => xa + .15 * t ** 1.2 + .082 * Math.sin((z - za) * 4.9),
      (z, t) => .036 * Math.sin(Math.PI * t), 0xe6fff0, .35)
  }
  // Dashes of reflected sky are baked into the same foam draw, so the
  // miniature water echoes the painted bay without another animation loop.
  for (let i = 0; i < 62; i++) {
    const start = back + .32 + (i * 1.951) % (fore - back - .79)
    const len = .08 + (i * .271) % .33
    const f = .3 + (i * .1421) % .63
    const x = T.MathUtils.lerp(coast(start), maxX(start), f)
    stroke(start, start + len, 6, (z, t) => x - len * t * .47,
      (_, t) => (.025 + (i % 3) * .013) * Math.sin(Math.PI * t), 0xfffbe5, .68)
  }
  const foam = mesh(sheet(foamPositions, foamColors, foamIndices, 4),
    new T.MeshBasicMaterial({ vertexColors: true, toneMapped: false, transparent: true, depthWrite: false, side: T.DoubleSide }))
  foam.name = 'Broken sea-foam contours'
  foam.renderOrder = 1

  // Rounded limestone steps to the cottage, then cool shell pavers where
  // the path descends toward the beacon. It is a promenade, not a road.
  const doorX = 1.25
  block(doorX, -.14, front + .15, 1.13, .21, .42, cream, .042)
  block(doorX + .01, -.33, front + .43, 1.23, .20, .42, 0xd1b4a3, .043)
  block(doorX + .10, -.48, front + .68, 1.13, .13, .39, tintedStone, .042)
  const lightZ = front - 3.29, lightX = coast(lightZ) + .23
  const benchZ = front + .75, benchX = coast(benchZ) - .64
  const walk = new T.SplineCurve([
    [stairExit.x + .22, stairExit.z + .42], [-.48, front + 1.04], [.48, front + 1.15],
    [1.38, front + .89], [2.40, front + 1.18], [3.66, front + 1.16], [4.70, front + .86],
    [benchX - .49, benchZ + .24],
  ].map(([x, z]) => new T.Vector2(x, z)))
  const beaconPath = new T.SplineCurve([
    [benchX - .49, benchZ + .24], [5.46, front + .08], [5.63, front - .83],
    [lightX - 1.23, lightZ + .64], [lightX - .49, lightZ + .13],
  ].map(([x, z]) => new T.Vector2(x, z)))
  block(stairExit.x + .21, -.10, stairExit.z + .29, .63, .21, .50, cream, .044)
  block(stairExit.x + .27, -.32, stairExit.z + .57, .71, .22, .40, tintedStone, .044)
  const observatoryX = coast(front - .86) + 1.42, observatoryZ = front - .86
  const observatory = createTidepoolObservatory(observatoryX, TIDE, observatoryZ, coast)
  group.add(observatory.group)
  const observatoryPath = new T.SplineCurve([
    [5.46, front + .08], [5.77, front - .19],
    [observatoryX - 2.46, observatoryZ + .21], [observatoryX - 2.21, observatoryZ],
  ].map(([x, z]) => new T.Vector2(x, z)))
  const pose = new T.Object3D()
  const bakeryX = stairExit.x - 1.36, bakeryZ = front + 1.88
  const breadWindow = createTidalBreadWindow(bakeryX, sandY(bakeryX, bakeryZ), bakeryZ)
  group.add(breadWindow.group)
  const breadPath = new T.SplineCurve([
    [stairExit.x + .23, stairExit.z + .65],
    [stairExit.x - .04, front + 1.33],
    [bakeryX + .76, bakeryZ + .38],
  ].map(([x, z]) => new T.Vector2(x, z)))
  const { branch, walk: lagoonWalk } = lagoonPaths(beaconPath)
  // Turn up from the beach onto the shore end of the rope jetty.
  const deck = TIDE + .659
  for (let i = 0; i < 3; i++) {
    const top = deck - (2-i) * .135
    const z = berth.y + (2-i) * .317
    const x = berth.x - .30 + (2-i) * .08
    block(x, top - .08, z, .65, .16, .34, [0xcab19a, 0xe3c19f, 0xd99464][i], .028)
    block(x, (top + TIDE - .16)/2, z, .56, top - TIDE - .16, .28, 0x937366, .014)
  }
  block(berth.x - .32, deck - .08, berth.y - .32, .65, .16, .34, 0xe6a473, .025)
  const trailSections = [[walk, 23], [beaconPath, 11], [branch, 8], [breadPath, 3], [observatoryPath, 5]]
  const paverCount = trailSections.reduce((count, [, steps]) => count + steps * 2, 0)
  const pavers = new T.InstancedMesh(new RoundedBoxGeometry(.32, .096, .38, 1, .036), standard(0xffffff).clone(), paverCount)
  const shellTints = [0xc39987, 0xb6a49c, 0xf0d6b5, 0xd8a78b, 0xd6bba7, 0xae9796]
  let index = 0
  for (const [path, steps] of trailSections) {
    for (let i = 0; i < steps; i++) for (let side = 0; side < 2; side++) {
      const t = (i + .11 + side * .32) / steps
      if (path === branch && i >= steps - 2) continue
      const pos = path.getPointAt(t), tangent = path.getTangentAt(t)
      const shift = (side - .5) * .37 + Math.sin(i * 3.1) * .046
      const x = pos.x - tangent.y * shift, z = pos.y + tangent.x * shift
      pose.position.set(x, Math.max(sandY(x, z) + .036, TIDE + .14), z)
      pose.rotation.set(.032 * Math.sin(i * 3 + side), -Math.atan2(tangent.y, tangent.x) + .095 * Math.cos(i * 2.9 + side), .0)
      pose.scale.set(1.10 + .14 * Math.sin(i * 1.9 + side), 1, .99 + .07 * Math.cos(i * 2.2 + side))
      pose.updateMatrix()
      pavers.setMatrixAt(index, pose.matrix)
      pavers.setColorAt(index++, new T.Color(shellTints[(i + side * 2) % shellTints.length]))
    }
  }
  pavers.count = index
  pavers.receiveShadow = true
  group.add(pavers)

  const rocks = [
    [lightX, -.943, lightZ, .78, .32, .62, 0xc2a59b], [lightX - .54, -.935, lightZ + .20, .55, .27, .48, 0xad9293],
    [lightX + .61, -1.00, lightZ + .21, .32, .23, .29, 0xae9a9e], [lightX + .48, -1.055, lightZ - .44, .34, .16, .38, 0xc3abab],
  ]
  for (const [z, shift, size] of [[-3.01,-.31,.40], [-2.60,.07,.26], [1.55,-.54,.43], [1.93,-.21,.30],
    [2.09,.14,.24], [3.03,.35,.16], [3.86,-.07,.35], [4.12,.28,.20], [5.46,-.62,.34], [5.72,-.21,.24]]) {
    const x = coast(z) + shift
    rocks.push([x, sandY(x, z) + size * .18 - .065, z, size, size * .55, size * .81, shift > 0 ? 0xa2a2ad : 0xc8aa9e])
  }
  // A broken granite foot and tide-washed perches soften the plinth edge.
  for (let i = 0; i < 39; i++) {
    const x = left + 1.18 + i * .175
    const size = .13 + .16 * (1 + Math.sin(i * 2.62)) + .11 * Math.cos(i * .72)
    const z = fore - .09 + .17 * Math.cos(i * .62)
    const color = [0x927779, 0xc59e85, 0x716b79, 0xa97e6d, 0xbaa59a][i % 5]
    rocks.push([x, YARD - .085, z, size * 1.31, size * .92, size, color])
  }
  for (let i = 0; i < 18; i++) {
    const x = -4.39 + i * .29, z = 6.89 + .25 * Math.cos(i * .31)
    rocks.push([x, sandY(x, z), z, .18, .054, .225, i % 2 ? 0xf4d29d : 0xcd9985])
  }
  const boulders = new T.InstancedMesh(new T.IcosahedronGeometry(1, 0), standard(0xffffff), rocks.length)
  rocks.forEach(([x, y, z, sx, sy, sz, color], i) => {
    pose.position.set(x, y, z)
    pose.rotation.set(.17 * Math.sin(i * 1.3), .83 * i, .19 * Math.cos(i * 1.6))
    pose.scale.set(sx, sy, sz)
    pose.updateMatrix()
    boulders.setMatrixAt(i, pose.matrix)
    boulders.setColorAt(i, new T.Color(color))
  })
  group.add(boulders)

  // Enamel red and bone white at miniature scale; the warm lens is bright
  // without a point light shining into either floor.
  const b = -.706
  cylinder(lightX, b - .08, lightZ, .50, .55, .16, 0xc2acab, 10)
  cylinder(lightX, b + .04, lightZ, .41, .47, .14, cream, 12)
  cylinder(lightX, b + .27, lightZ, .365, .428, .34, terra)
  cylinder(lightX, b + .586, lightZ, .316, .365, .293, cream)
  cylinder(lightX, b + .855, lightZ, .279, .316, .246, terra)
  cylinder(lightX, b + 1.035, lightZ, .272, .28, .119, cream)
  cylinder(lightX, b + 1.105, lightZ, .389, .276, .062, 0xae615f)
  cylinder(lightX, b + 1.169, lightZ, .393, .393, .069, cream)
  cylinder(lightX, b + 1.233, lightZ, .284, .313, .060, 0xa85860, 8)
  mesh(new T.CylinderGeometry(.205, .211, .29, 8),
    new T.MeshStandardMaterial({ color: 0xffd696, emissive: 0xffae52, emissiveIntensity: 1.55 }),
    lightX, b + 1.411, lightZ)
  for (let i = 0; i < 8; i++) {
    const a = i / 8 * TAU
    const x = lightX + .225 * Math.cos(a), z = lightZ + .225 * Math.sin(a)
    pole([lightX + .327 * Math.cos(a), b + 1.605, lightZ + .327 * Math.sin(a)],
      [lightX + .074 * Math.cos(a), b + 1.81, lightZ + .074 * Math.sin(a)], .013, .009, 0x8e4758)
    cylinder(x, b + 1.41, z, .018, .018, .335, 0x875461, 5)
    const rx = lightX + .363 * Math.cos(a), rz = lightZ + .363 * Math.sin(a)
    cylinder(rx, b + 1.272, rz, .014, .018, .157, 0xb28269, 5)
  }
  const rail = mesh(new T.TorusGeometry(.363, .014, 6, 32), standard(0xbc9179), lightX, b + 1.348, lightZ)
  rail.rotation.x = Math.PI / 2
  cylinder(lightX, b + 1.576, lightZ, .336, .286, .064, 0xa85860, 8)
  cylinder(lightX, b + 1.699, lightZ, .074, .332, .212, 0xc96a69, 8)
  mesh(new T.SphereGeometry(.044, 8, 6), standard(0xe5a778), lightX, b + 1.831, lightZ)
  const arch = new T.Shape()
  arch.moveTo(-.076, 0); arch.lineTo(.076, 0); arch.lineTo(.076, .16); arch.absarc(0, .16, .076, 0, Math.PI); arch.closePath()
  const door = mesh(new T.ExtrudeGeometry(arch, {
    depth: .047, bevelThickness: .008, bevelSize: .007, bevelSegments: 2, curveSegments: 10,
  }), standard(0x465368), lightX + .214, b + .123, lightZ + .306)
  door.rotation.y = .61
  const towerFront = (dx, y, depth) => [
    lightX + .573 * depth + .82 * dx, b + y, lightZ + .82 * depth - .573 * dx,
  ]
  for (const dx of [-.09, .09]) {
    cylinder(...towerFront(dx, .204, .42), .017, .017, .165, cream, 8)
  }
  mesh(new T.TorusGeometry(.09, .017, 7, 18, Math.PI), standard(cream),
    ...towerFront(0, .284, .42)).rotation.y = .61
  mesh(new T.SphereGeometry(.015, 8, 5), standard(0xffbe62), ...towerFront(.047, .23, .44))
  block(...towerFront(0, .106, .452), .271, .06, .146, 0xe3ad83, .018).rotation.y = .61
  for (const [y, r] of [[.59, .34], [.852, .299]]) {
    mesh(new T.TorusGeometry(.058, .015, 7, 16), standard(0xffce92), ...towerFront(0, y, r)).rotation.y = .61
    mesh(new T.CircleGeometry(.058, 18), standard(0x28566a), ...towerFront(0, y, r + .006)).rotation.y = .61
  }

  const bench = new T.Group()
  bench.name = 'Coastal bench'
  bench.position.set(benchX, sandY(benchX, benchZ), benchZ)
  bench.rotation.y = Math.atan2(-benchX, -benchZ - .8)
  group.add(bench)
  const benchPart = (x, y, z, w, h, d, color) => {
    const part = new T.Mesh(new RoundedBoxGeometry(w, h, d, 1, .027), standard(color))
    part.position.set(x, y, z)
    part.castShadow = true
    part.receiveShadow = true
    bench.add(part)
  }
  for (const x of [-.51, .51]) {
    for (const z of [-.15, .15]) {
      const at = new T.Vector3(x, 0, z).applyEuler(bench.rotation).add(bench.position)
      const sole = sandY(at.x, at.z) - bench.position.y - .04
      benchPart(x, (.363 + sole) / 2, z, .106, .363 - sole, .099, 0x704839)
      benchPart(x, sole + .052, z, .119, .09, .113, 0x457271)
    }
    benchPart(x, .333, 0, .119, .085, .47, 0x795445)
    benchPart(x, .505, .15, .068, .184, .069, 0x84533d)
    benchPart(x, .599, .029, .107, .061, .457, 0xd7a272)
    for (const y of [.61, .75]) benchPart(x, y, -.236, .038, .038, .026, 0xffce8b)
    benchPart(x, .48, -.18, .083, .66, .10, 0x84533d)
  }
  for (const z of [-.14, 0, .14]) benchPart(0, .40, z, 1.30, .075, .13, 0xbb8056)
  for (const y of [.61, .75]) benchPart(0, y, -.19, 1.30, .11, .075, 0xc89161)

  batchPaint(bench)
  const seatedView = new T.Vector3(10.6, 5.6, 13.1)
  // Look back from seaward to separate the observation roof and the pool.
  const benchFocus = new T.Vector3(7.6, -.1, 2.3)
  const benchView = new T.Vector3(10.8, 6.1, 9.4)

  const flowerPath = createWindowsillFlowerPath(walk, sandY)
  group.add(flowerPath.group)

  palm(width / 2 + .48, front - 1.12, 1.47, -.23, -.31)
  palm(width / 2 + 1.32, front - 1.31, 1.09, .19, -.10)
  palm(left + 1.09, back + 1.39, 1.89, -.24, .14)
  palm(-6.51, 3.92, 2.55, -.26, -.35)
  palm(-6.93, 4.93, 1.53, -.19, .14)

  function palm(x, z, height, bendX, bendZ) {
    const y = sandY(x, z) - .025
    const path = (t) => [x + bendX * t ** 2, y + height * t, z + bendZ * t ** 2]
    const trunk = [0xb98577, 0xc89782, 0xaf7d72, 0xd6a486]
    for (let i = 0; i < 10; i++) {
      pole(path(i / 10), path((i + 1.04) / 10), .082 - i * .004, .076 - i * .004, trunk[i % trunk.length])
    }
    const [cx, cy, cz] = path(1)
    const positions = [], colors = [], indices = []
    const olive = new T.Color(0x638770), moss = new T.Color(0x679471), lime = new T.Color(0x99b983)
    const segments = 16
    for (let j = 0; j < 8; j++) {
      const a = j / 8 * TAU + x + .18 * Math.sin(j * 4.9), length = (.76 + .22 * Math.sin(j * 7.8 + z)) * height / 1.29
      const lift = .25 + .18 * Math.sin(j * 3.5), drop = .16 + .12 * Math.cos(j * 3.0)
      const tint = olive.clone().lerp(moss, .35 + .33 * Math.sin(j + x)), start = positions.length / 3
      for (let k = 0; k <= segments; k++) {
        const t = k / segments
        const reach = length * t
        const flutter = Math.sin(t * 3.4) * .10 * Math.sin(j * 9.3)
        const h = cy + Math.sin(t * Math.PI) * lift - drop * t ** 2
        const spread = length * .25 * Math.sin(Math.PI * t) ** .84 * (k % 2 ? .61 : 1)
        for (const s of [-1, 0, 1]) {
          positions.push(cx + Math.cos(a) * reach - Math.sin(a) * (spread * s + flutter),
            h - Math.abs(s) * spread * .44, cz + Math.sin(a) * reach + Math.cos(a) * (spread * s + flutter))
          const c = tint.clone().lerp(lime, (s ? .05 * (s + 1) : .58) + .22 * t)
          colors.push(c.r, c.g, c.b)
        }
        if (k < segments) for (let s = 0; s < 2; s++) {
          const p = start + k * 3 + s
          indices.push(p, p + 3, p + 1, p + 1, p + 3, p + 4)
        }
      }
    }
    mesh(sheet(positions, colors, indices),
      new T.MeshStandardMaterial({ vertexColors: true, roughness: .91, side: T.DoubleSide }))
  }

  // Low bunches of salt grass, tucked into the slope without obscuring
  // the chalet or tempting a tap target that doesn't exist.
  const grassPositions = [], grassColors = [], grassIndices = []
  const green = [0x7f9783, 0xa4a687, 0xbbad89, 0x8aab8c].map((c) => new T.Color(c))
  const grassSites = Array.from({ length: 14 }, (_, j) => {
    const z = back + .35 + ((j * 2.701) % (fore - back - .64))
    const x = coast(z) - .57 - (j % 4) * .27
    return [x, sandY(x, z), z]
  })
  for (let i = 0; i < 21; i++) {
    const x = left + 1.29 + i * .31
    grassSites.push([x, YARD, 7.68 + .13 * Math.cos(i)])
  }
  for (const [j, [x, y, z]] of [...grassSites, ...flowerPath.grassSites].entries()) {
    for (let i = 0; i < 5; i++) {
      const a = i * 2.399 + j, h = .14 + .20 * Math.sin(i * .63 + .35), bend = h * .65
      const vx = Math.cos(a), vz = Math.sin(a), s = grassPositions.length / 3
      grassPositions.push(x - vz * .055, y, z + vx * .055, x + vz * .055, y, z - vx * .055,
        x + vx * bend * .56, y + h * .73, z + vz * bend * .56, x + vx * bend, y + h, z + vz * bend)
      const c = green[(i + j * 2) % green.length]
      for (const l of [.72, .80, 1, 1.10]) grassColors.push(c.r * l, c.g * l, c.b * l)
      grassIndices.push(s, s + 1, s + 2, s + 1, s + 3, s + 2)
    }
  }
  mesh(sheet(grassPositions, grassColors, grassIndices),
    new T.MeshStandardMaterial({ vertexColors: true, side: T.DoubleSide, roughness: 1 }))

  // Bake the fixed shoreline before the separate, lazy-loaded jetty arrives.
  batchPaint(group, part => part.parent === group)
  group.visible = false
  return {
    group, cove, walk, lagoonWalk, beacon: new T.Vector2(lightX, lightZ), bench, seatedView,
    benchFocus, benchView, breadWindow, observatory, flowerPath,
    shore: { water, foam, pavers, sandY, coast, tide: TIDE },
  }
}

import * as T from 'three'
import { batchPaint, turned } from './craft.js'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'


export function createTidepoolObservatory(x, tide, z, shoreAt) {
  const group = new T.Group()
  group.name = 'Tidepool observatory'
  group.position.set(x, tide, z)
  const house = new T.Group()
  house.name = 'Glass observatory and footbridge'
  group.add(house)

  const spruce = 0x497f7b, enamel = 0x70bbb1, trim = 0xffebc0, cedar = 0x9a634f
  const materials = new Map()
  const standard = (color) => {
    if (!materials.has(color)) materials.set(color, new T.MeshStandardMaterial({ color, roughness: .82 }))
    return materials.get(color)
  }
  function mesh(parent, geometry, material, x, y, z) {
    const object = new T.Mesh(geometry, material)
    object.position.set(x, y, z)
    parent.add(object)
    return object
  }
  function box(parent, x, y, z, w, h, d, color) {
    return mesh(parent, new RoundedBoxGeometry(w, h, d, 1, Math.min(.026, w / 3, h / 3, d / 3)),
      standard(color), x, y, z)
  }
  const stone = new T.IcosahedronGeometry(1, 1)
  const oval = new T.SphereGeometry(1, 14, 9)
  function pebble(parent, x, y, z, w, h, d, color, geometry = stone) {
    const object = mesh(parent, geometry, standard(color), x, y, z)
    object.scale.set(w, h, d)
    return object
  }

  const decking = [0xd59e73, 0xe5b687, 0xc99169, 0xdeb384]
  for (let i = 0; i < 13; i++) {
    box(house, -.98 + i * .163, .69, .02, .157, .10, 1.79, decking[i % 4])
  }
  for (const pz of [-.67, .69]) {
    box(house, 0, .625, pz, 2.12, .1, .11, cedar)
    for (const px of [-.87, .86]) {
      mesh(house, new T.CylinderGeometry(.075, .102, .83, 9), standard(cedar), px, .31, pz)
      box(house, px, .43, pz, .18, .047, .18, 0xc7906e)
      for (const h of [.329, .369]) {
        mesh(house, new T.TorusGeometry(.091, .017, 5, 13),
          standard(0xf1c58e), px, h, pz).rotation.x = Math.PI / 2
      }
      box(house, px * .835, .496, pz, .061, .39, .061, spruce).rotation.z = Math.sign(px) * .79
    }
  }
  // A short footbridge meets the fork on dry land, west of the glasshouse.
  for (let i = 0; i < 9; i++) {
    const px = -1.07 - i * .134
    box(house, px, .686 - .014 * i, 0, .127, .075, .72, decking[i % 4])
  }
  for (const pz of [-.34, .34]) {
    for (const px of [-1.22, -1.92]) box(house, px, .83, pz, .065, .42, .065, spruce)
    box(house, -1.57, 1.018, pz, .81, .047, .047, trim)
    box(house, -1.57, .929, pz, .73, .026, .026, cedar)
  }

  const glass = new T.MeshPhysicalMaterial({
    color: 0xb9eee0, transparent: true, opacity: .22, roughness: .28, metalness: .04,
    side: T.DoubleSide, depthWrite: false,
  })
  const front = .58, back = -.63
  const sill = .94, eave = 1.69
  for (const pz of [front, back]) {
    box(house, .09, .83, pz, 1.45, .22, .075, enamel)
    box(house, .09, sill, pz, 1.51, .045, .097, trim)
    for (const px of [-.64, -.15, .33, .82]) box(house, px, 1.28, pz, .052, .82, .057, trim)
    mesh(house, new T.PlaneGeometry(1.43, .71), glass, .09, 1.315, pz)
    box(house, .09, 1.43, pz, 1.47, .026, .039, trim)
  }
  box(house, .82, .83, -.025, .075, .22, 1.21, enamel)
  box(house, .82, sill, -.025, .089, .045, 1.29, trim)
  box(house, .82, 1.43, -.025, .039, .026, 1.23, trim)
  box(house, .82, 1.28, -.025, .05, .81, .05, trim)
  mesh(house, new T.PlaneGeometry(1.18, .71), glass, .82, 1.315, -.025).rotation.y = Math.PI / 2
  // The west gable is open at deck level, facing the bridge.
  for (const px of [-.64, .82]) {
    const gable = new T.Shape()
    gable.moveTo(back, eave)
    gable.lineTo(front, eave)
    gable.lineTo(-.025, 2.01)
    gable.closePath()
    const geometry = new T.ShapeGeometry(gable)
    geometry.rotateY(-Math.PI / 2)
    mesh(house, geometry, glass, px, 0, 0)
  }
  for (const side of [-1, 1]) {
    const roof = box(house, .09, 1.833, -.025 + side * .351, 1.77, .071, .82, enamel)
    roof.rotation.x = side * .451
    const fascia = box(house, .09, 1.666, -.025 + side * .709, 1.81, .078, .07, trim)
    fascia.rotation.x = side * .451
    for (const px of [-.68, -.37, -.06, .25, .56, .87]) {
      const rib = box(house, px, 1.871, -.025 + side * .347, .032, .038, .81, spruce)
      rib.rotation.x = side * .451
    }
  }
  box(house, .09, 2.026, -.025, 1.84, .081, .105, spruce)
  for (const px of [-.64, .82]) for (const side of [-1, 1]) {
    const bar = box(house, px, 1.837, -.025 + side * .326, .063, .054, .75, trim)
    bar.rotation.x = side * .451
  }

  const lantern = new T.MeshStandardMaterial({ color: 0xffe4a8, emissive: 0xffc271, emissiveIntensity: .65 })
  box(house, -.515, 1.45, .66, .12, .049, .087, spruce)
  mesh(house, new T.CylinderGeometry(.064, .054, .14, 8), lantern, -.515, 1.356, .695)
  box(house, -.515, 1.273, .695, .085, .033, .082, cedar)
  box(house, .46, .99, -.31, .60, .063, .36, spruce)
  for (const px of [.23, .69]) box(house, px, .847, -.31, .048, .27, .23, cedar)
  box(house, .39, 1.03, -.31, .26, .022, .20, trim)
  box(house, .38, 1.038, -.31, .019, .025, .20, 0xd39a71)
  mesh(house, new T.CylinderGeometry(.078, .058, .095, 10), standard(0xe29569), .65, 1.06, -.31)
  for (const [dx, dy, tilt] of [[0, .12, 0], [-.045, .093, .65], [.048, .104, -.64]]) {
    pebble(house, .65 + dx, 1.06 + dy, -.31, .026, .072, .018, 0x77aa76, oval).rotation.z = tilt
  }

  // A small enamel sign with a painted wave at the front of the deck.
  box(house, .47, .838, .632, .48, .177, .03, spruce)
  const signWave = new T.CatmullRomCurve3(
    Array.from({ length: 19 }, (_, i) => new T.Vector3(.31 + i * .018, .838 + Math.sin(i * .69) * .024, .652)),
  )
  mesh(house, new T.TubeGeometry(signWave, 20, .01, 5, false), standard(trim), 0, 0, 0)

  // Painted canvas lifebuoy hung from the front mullion.
  for (let i = 0; i < 8; i++) {
    const band = new T.TorusGeometry(.146, .037, 9, 8, Math.PI / 4)
    mesh(house, band, standard(i % 2 ? trim : 0xcf5740), -.142, 1.154, .653).rotation.z = i * Math.PI / 4
  }
  box(house, -.142, 1.37, .649, .021, .131, .026, cedar)
  for (const x of [-.465, .031, .53]) {
    box(house, x, 1.529, front + .009, .015, .166, .006, 0xe6fcf7).rotation.z = -.58
  }
  for (let i = 0; i < 3; i++) {
    box(house, -.143 + i * .035, .799 + .035 * i, -.386, .31, .033, .204,
      [0xce825d, 0xf6deb5, spruce][i]).rotation.y = -.18 + .15 * i
  }
  batchPaint(house)
  const reef = new T.Group()
  reef.name = 'Rock pools and hermit crab'
  group.add(reef)
  const rockColors = [0x7b9396, 0x8b9ba1, 0x9c8e91, 0xb49788, 0x6c898e]
  const rocks = [
    [-.49, .16, .96, .38, .22, .32], [-.19, .12, 1.24, .36, .22, .29],
    [.13, .085, 1.44, .44, .19, .32], [.64, .11, 1.43, .39, .22, .26],
    [1.03, .11, 1.24, .36, .20, .30], [1.23, .09, .90, .30, .22, .35],
    [1.13, .095, .53, .25, .22, .32], [.85, .10, .54, .39, .22, .26],
    [.44, .075, .78, .32, .16, .29], [.30, .11, 1.01, .23, .18, .19],
    [1.13, .031, 1.65, .15, .11, .13], [-.52, .029, 1.41, .16, .11, .13],
  ]
  rocks.forEach(([px, py, pz, w, h, d], i) => {
    pebble(reef, px, py, pz, w, h, d, rockColors[i % rockColors.length]).rotation.y = .66 * i
  })
  for (const [px, pz, w, d, py] of [[.67, 1.12, .46, .34, .154], [-.08, 1.11, .28, .174, .194]]) {
    pebble(reef, px, py - .018, pz, w + .045, .06, d + .034, 0x657f82)
    const pool = mesh(reef, new T.CircleGeometry(1, 27), new T.MeshBasicMaterial({ color: 0x4baba8 }), px, py + .04, pz)
    pool.rotation.x = -Math.PI / 2
    pool.scale.set(w, d, 1)
    const shine = new T.EllipseCurve(px, -pz, w * .77, d * .73, .65, 2.75)
    const line = new T.Line(new T.BufferGeometry().setFromPoints(shine.getPoints(18)), new T.LineBasicMaterial({ color: 0xecffe7 }))
    line.rotation.x = -Math.PI / 2
    line.position.y = py + .043
    reef.add(line)
  }

  // Small tide marks and clusters of hollow barnacles on the exposed rock.
  const barnacle = turned([[.031,0],[.026,.035],[.021,.042],[.014,.039],[.011,.017],[0,.016]], 9)
  for (const [x, y, z] of [[-.488,.338,.969],[.673,.29,1.46],[1.185,.28,.903],[-.198,.301,1.253]]) {
    for (let i = 0; i < 5; i++) {
      const a = i * 2.4, r = Math.sqrt(i) * .059
      const limpet = mesh(reef, barnacle, standard(i % 2 ? 0xe3c5a7 : 0xfbf0d1),
        x + r * Math.cos(a), y - i * .005, z + r * Math.sin(a))
      limpet.scale.setScalar(.88 + .35 * Math.cos(i))
    }
  }
  batchPaint(reef)
  const crab = new T.Group()
  crab.position.set(.164, .29, 1.42)
  crab.rotation.y = .35
  reef.add(crab)
  const shell = pebble(crab, -.023, .145, -.032, .159, .144, .134, 0xe69c66, oval)
  shell.rotation.z = -.35
  const spiral = new T.CatmullRomCurve3(Array.from({ length: 34 }, (_, i) => {
    const angle = i * .25, radius = .008 + i * .003
    return new T.Vector3(-.037 + Math.cos(angle) * radius, .15 + Math.sin(angle) * radius, .108 - 2.6 * radius ** 2)
  }))
  mesh(crab, new T.TubeGeometry(spiral, 36, .011, 6, false), standard(0xaf624b), 0, 0, 0)
  const body = new T.Group()
  crab.add(body)
  const coral = 0xe6694e
  pebble(body, .052, .071, .102, .113, .057, .074, coral, oval)
  for (const side of [-1, 1]) {
    for (let i = 0; i < 3; i++) {
      pebble(body, .044 + side * (.092 + i * .014), .032, .095 - i * .051, .048, .022, .025, coral, oval).rotation.y = side * .55
    }
    pebble(body, .052 + side * .095, .066, .173, .052, .037, .043, coral, oval)
    pebble(body, .052 + side * .045, .127, .141, .017, .042, .017, coral, oval)
    pebble(body, .052 + side * .045, .156, .157, .019, .019, .019, 0x362d38, oval)
  }
  batchPaint(body)
  const crabTarget = mesh(crab, new T.SphereGeometry(.25, 10, 7), new T.MeshBasicMaterial({ visible: false }), 0, .11, .03)

  // Only this stretch of shore rises. The transparent edge blends into the
  // promenade water and leaves the cottage, beach and lighthouse paths alone.
  const water = new T.Group()
  water.name = 'High tide around the pilings'
  group.add(water)
  const positions = [], colors = [], indices = []
  const cols = 24, rows = 32
  const teal = new T.Color(0x68cfc6), pale = new T.Color(0xb8efd2)
  for (let i = 0; i <= rows; i++) {
    const v = i / rows, pz = T.MathUtils.lerp(-1.52, 2.5, v)
    const from = Math.max(-2.1, shoreAt(z + pz) - x - .9)
    for (let j = 0; j <= cols; j++) {
      const u = j / cols, px = T.MathUtils.lerp(from, 2.28, u)
      const edge = Math.min(T.MathUtils.smoothstep(v, 0, .18), 1 - T.MathUtils.smoothstep(v, .87, 1),
        T.MathUtils.smoothstep(u, 0, .28), 1 - T.MathUtils.smoothstep(u, .79, 1))
      const color = teal.clone().lerp(pale, .32 * (1 - u) + .10 * Math.sin(pz * 6.8 + px * 4.1))
      positions.push(px, .41 - (1 - edge) ** 2 * .40, pz)
      colors.push(color.r, color.g, color.b, edge)
      if (i < rows && j < cols) {
        const a = i * (cols + 1) + j, b = a + cols + 1
        indices.push(a, b, a + 1, b, b + 1, a + 1)
      }
    }
  }
  const sea = new T.BufferGeometry()
  sea.setAttribute('position', new T.Float32BufferAttribute(positions, 3))
  sea.setAttribute('color', new T.Float32BufferAttribute(colors, 4))
  sea.setIndex(indices)
  const waterMaterial = new T.MeshBasicMaterial({
    vertexColors: true, transparent: true, depthWrite: false, toneMapped: false,
  })
  mesh(water, sea, waterMaterial, 0, 0, 0).renderOrder = 2

  function foamStroke(points, width) {
    const curve = new T.CatmullRomCurve3(points.map(point => new T.Vector3(...point)))
    const vertices = [], faces = []
    for (let i = 0; i <= 25; i++) {
      const t = i / 25, p = curve.getPoint(t), tangent = curve.getTangent(t)
      const half = width * Math.sin(Math.PI * t) ** .65
      for (const side of [-1, 1]) vertices.push(p.x + side * tangent.z * half, p.y, p.z - side * tangent.x * half)
      if (i < 25) faces.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 2, i * 2 + 1, i * 2 + 3)
    }
    const geometry = new T.BufferGeometry()
    geometry.setAttribute('position', new T.Float32BufferAttribute(vertices, 3))
    geometry.setIndex(faces)
    const material = new T.MeshBasicMaterial({
      color: 0xf7ffe1, transparent: true, depthWrite: false, toneMapped: false, side: T.DoubleSide,
    })
    const stroke = mesh(water, geometry, material, 0, .418, 0)
    stroke.renderOrder = 3
    return stroke
  }
  const crests = [
    foamStroke([[.86, 0, .47], [.96, 0, .57], [.98, 0, .75], [.86, 0, .90], [.69, 0, .91]], .023),
    foamStroke([[.78, 0, -.90], [.96, 0, -.79], [.98, 0, -.59], [.87, 0, -.49]], .022),
    foamStroke([[1.45, 0, -.51], [1.58, 0, -.12], [1.44, 0, .26], [1.51, 0, .59]], .021),
    foamStroke([[1.20, 0, .71], [1.35, 0, .93], [1.20, 0, 1.16], [.93, 0, 1.32], [.52, 0, 1.42]], .027),
    foamStroke([[.35, 0, 1.02], [.18, 0, 1.1], [-.06, 0, 1.09], [-.25, 0, 1.18]], .022),
  ]

  let level = 0
  let tuck = 0
  water.visible = false
  return {
    group, house, crabTarget, reef,
    focus: new T.Vector3(x - .04, tide + .72, z + .38),
    view: new T.Vector3(x + 3.07, tide + 3.85, z + 4.28),
    update(high, hidden, elapsed, ease, reduced) {
      level = T.MathUtils.lerp(level, Number(high), ease)
      tuck = T.MathUtils.lerp(tuck, Number(hidden), ease)
      water.visible = level > .015
      water.position.y = (level - 1) * .42
      waterMaterial.opacity = Math.min(1, level * 1.25)
      reef.visible = level < .95
      body.position.set(-.068 * tuck, .06 * tuck, -.13 * tuck)
      body.scale.setScalar(1 - .97 * tuck)
      if (!water.visible) return
      crests.forEach((crest, index) => {
        const pulse = reduced ? .58 : .5 + .5 * Math.sin(elapsed * 2.7 - index * 1.25)
        crest.position.x = .13 * (1 - pulse)
        crest.position.z = -.045 * (1 - pulse)
        crest.material.opacity = level ** 3 * (.36 + .64 * pulse)
      })
    },
  }
}

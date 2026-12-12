import * as T from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import { surface } from './craft.js'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'

// The west parasol and east sail are made from the same two bolts of cloth.
// Keep the cutter independent of the parasol for its short trip.
export const DRIFT_MS = 3600
export function makeSailCove(x, y, z, boatX, tide, boatZ) {
  const parts = []
  const coral = 0xe95338, vanilla = 0xffebba, cedar = 0x874232, teal = 0x176b75
  function piece(source, tint, px, py, pz, ry = 0, rx = 0) {
    const geometry = source.index ? source.toNonIndexed() : source
    if (source !== geometry) source.dispose()
    geometry.deleteAttribute('uv')
    geometry.rotateX(rx).rotateY(ry).translate(px, py, pz)
    const color = new T.Color(tint)
    const paint = new T.Float32BufferAttribute(new Float32Array(geometry.attributes.position.count * 3), 3)
    for (let i = 0; i < paint.count; i++) paint.setXYZ(i, color.r, color.g, color.b)
    geometry.setAttribute('color', paint)
    parts.push(geometry)
  }
  function box(x, y, z, w, h, d, color, ry, rx) {
    piece(new T.BoxGeometry(w, h, d), color, x, y, z, ry, rx)
  }
  const rim = 1.32, panels = 12
  piece(new T.CylinderGeometry(.043, .055, 2.27, 10), cedar, x, y + 1.13, z)
  piece(new T.SphereGeometry(.09, 10, 6), coral, x, y + 2.28, z)
  for (let i = 0; i < panels; i++) {
    const start = i * Math.PI * 2 / panels, sweep = Math.PI * 2 / panels
    const tint = i % 2 ? coral : vanilla
    const polar = (u, r, h) => [r * Math.sin(start + u * sweep), h, r * Math.cos(start + u * sweep)]
    const hem = u => 1.606 - .10 * Math.sin(Math.PI * u)
    const canopy = (u, v) => polar(u, .024 + (rim - .024) * v,
      2.26 - .56 * v + .12 * Math.sin(Math.PI * v) - .042 * v * Math.sin(Math.PI * u))
    piece(surface(8, 6, canopy), tint, x, y, z)
    piece(surface(8, 2, (u, v) => polar(u, rim + .018 * v,
      T.MathUtils.lerp(canopy(u, 1)[1], hem(u), v))), tint, x, y, z)
    piece(surface(8, 1, (u, v) => polar(u, rim + .018, hem(u) - v * .024)), vanilla, x, y, z)
    const rib = new T.CatmullRomCurve3(Array.from({ length: 7 }, (_, j) => {
      const p = new T.Vector3(...canopy(0, j / 6))
      p.y -= .012
      return p
    }))
    piece(new T.TubeGeometry(rib, 8, .015, 5), cedar, x, y, z)
    piece(new T.SphereGeometry(.027, 8, 5), vanilla, ...rib.getPoint(1).add(new T.Vector3(x, y, z)))
  }
  for (const side of [-1, 1]) {
    const xx = x + side * .63
    const chair = (offset, height, depth, w, h, d, color, angle = 0) =>
      box(xx + offset, y + height, z + depth, w, h, d, color, 0, angle)
    for (const edge of [-.35,.35]) {
      chair(edge, .22, .74, .055, .1, 1.55, cedar)
      chair(edge, .51, .20, .055, .10, .91, cedar, .83)
      for (const foot of [.36, 1.31]) chair(edge, .10, foot, .082, .2, .10, cedar)
    }
    for (let i = -2; i <= 2; i++) {
      const tint = i % 2 ? vanilla : teal
      chair(i * .13, .29, .99, .13, .07, 1.08, tint)
      chair(i * .13, .56, .23, .13, .065, .83, tint, .83)
    }
    piece(new RoundedBoxGeometry(.53, .122, .209, 2, .053), vanilla, xx, y + .824, z + .077, 0, .83)
    for (const edge of [-.357, .357]) {
      piece(new T.SphereGeometry(.049, 8, 6), 0xe7b06f, xx + edge, y + .263, z + .474)
    }
  }
  function batch(name) {
    const mesh = new T.Mesh(mergeGeometries(parts), new T.MeshStandardMaterial({
      vertexColors: true, roughness: .86, side: T.DoubleSide,
    }))
    parts.forEach(part => part.dispose())
    parts.length = 0
    mesh.name = name
    mesh.receiveShadow = mesh.castShadow = true
    return mesh
  }
  const shade = batch('Parasol and chairs')
  // A cutter moored beyond the boardwalk.
  const yaw = -.48
  // A narrow stem, broad stern and swept gunwales. Adjacent bands share
  // the same boundary profile, including the concave planked deck.
  const station = (a, r, h) => {
    const along = Math.cos(a)
    const beam = Math.sin(a) * (1 - .38 * along)
    return [1.19 * r * along, h + r * (.095 * along ** 2 + .049 * along), .435 * r * beam]
  }
  const bands = [
    [0, -.05], [.73, -.042, teal], [.89, .092, teal], [.92, .14, coral],
    [1, .28, vanilla], [1.018, .317, cedar], [.93, .324, vanilla],
    [.916, .267, cedar], [0, .257, 0xc18b5c],
  ]
  for (let i = 1; i < bands.length; i++) {
    const [r0, h0] = bands[i - 1], [r, h, tint] = bands[i]
    piece(surface(40, 1, (u, v) => station(u * Math.PI * 2,
      T.MathUtils.lerp(r0, r, v), T.MathUtils.lerp(h0, h, v))), tint, boatX, tide, boatZ, yaw)
  }
  function stay(a, b, radius, tint) {
    const line = new T.LineCurve3(new T.Vector3(...a), new T.Vector3(...b))
    piece(new T.TubeGeometry(line, 1, radius, 6), tint, boatX, tide, boatZ, yaw)
  }
  piece(new T.CylinderGeometry(.022,.035,2.16,10), cedar, boatX, tide + 1.34, boatZ)
  stay([0, .536, 0], [-1, .502, 0], .025, cedar)
  for (const [side, peak, color] of [[1, 2.22, vanilla], [-1, 1.89, coral]]) {
    stay([0, peak + .036, 0], [side * 1.13, side > 0 ? .443 : .339, 0], .008, 0xf0d7a9)
    const sail = (u, v) => [
      side * (.053 + u * (.89 - .045 * v) * (1 - v)),
      .566 + v * (peak - .566) - u * .036 * (1 - v),
      .19 * Math.sin(u * Math.PI) * (1 - v ** 1.3) + .034 * (1 - v),
    ]
    piece(surface(11, 14, sail), color, boatX, tide, boatZ, yaw)
    piece(surface(11, 1, (u, v) => {
      const [a, b, c] = sail(u, .064 + v * .023)
      return [a, b, c + .007]
    }), side === 1 ? coral : vanilla, boatX, tide, boatZ, yaw)
  }
  piece(surface(8, 1, (u, v) => [-u * .39, 2.40 - .14 * v * (1 - u) - .055 * u,
    .042 * Math.sin(u * 5)]), coral, boatX, tide, boatZ, yaw)
  const boat = batch('Red sail')
  boat.geometry.translate(-boatX, -tide, -boatZ)
  const mooring = new T.Vector3(boatX, tide, boatZ)
  boat.position.copy(mooring)
  const group = new T.Group()
  const view = new T.Vector3(x, y + .92, z + .22)
  const focus = view.clone().add(new T.Vector3(0, .11, 1))
  // The seated view places the boat beyond the edge of the diorama.
  // Keep a waterline and painted reflections level even when the mast rolls.
  for (const [dx, dz, w, d, tint] of [
    [0, 0, 1.31, .50, 0x246377], [.25, .52, .97, .066, 0x9cd9d6],
    [-.32, .72, .96, .051, 0x6dacc3], [-.08, .91, .51, .049, 0xffc192],
    [.17, 1.12, .56, .041, 0x9fc8ce], [-.21, 1.39, .28, .034, 0x81b2c0],
    [1.22, .26, .48, .048, 0xe4f2da], [-1.14, .16, .38, .046, 0xe4f2da],
  ]) {
    piece(new T.CircleGeometry(1, 24).scale(w,d,1), tint, dx, 0, dz, 0, -Math.PI / 2)
  }
  const reflection = batch('Painted waterline')
  reflection.castShadow = reflection.receiveShadow = false
  reflection.material.transparent = true
  reflection.material.opacity = .80
  reflection.material.depthWrite = false
  reflection.position.copy(mooring)
  reflection.position.y = tide + .012
  const wake = new T.Group()
  const foam = new T.MeshBasicMaterial({
    color: 0xfffadd, transparent: true, depthWrite: false, toneMapped: false, side: T.DoubleSide,
  })
  for (let i = 0; i < 3; i++) {
    const wave = new T.Mesh(new T.RingGeometry(1, 1.065, 44, 1, .35 * i, Math.PI * 1.7), foam)
    wave.rotation.x = -Math.PI / 2
    wave.scale.set(1.39 + i * .32, .56 + i * .24, 1)
    wake.add(wave)
  }
  wake.visible = false
  group.add(shade, boat, reflection, wake)
  // The real chairs frame the painted bay. Return the same boat to its
  // original mooring when leaving, even in the middle of a gust.
  let resting = false
  function update(active, now, started, reduced) {
    if (!active) {
      if (resting) {
        boat.position.copy(mooring)
        boat.rotation.set(0, 0, 0)
        reflection.position.set(boatX, tide + .012, boatZ)
        reflection.rotation.y = 0
        reflection.scale.z = 1
        wake.visible = false
      }
      resting = false
      return
    }
    resting = true
    const p = started == null ? 1 : T.MathUtils.clamp((now - started) / DRIFT_MS, 0, 1)
    const drift = reduced || p === 1 ? 0 : Math.sin(p * Math.PI) ** 2
    boat.position.set(x + .42 - drift * 1.92, tide + drift * .014, z + 9.89 + drift * .53)
    boat.rotation.set(0, .24 + .19 * drift, Math.sin(p * Math.PI * 4) * drift * .09)
    reflection.position.set(boat.position.x, tide + .012, boat.position.z)
    // The parasol looks out along +Z, the landing looks back along -Z.
    reflection.rotation.y = Math.PI
    reflection.scale.z = 1.87
    wake.visible = p < 1
    if (!wake.visible) return
    wake.position.copy(boat.position)
    wake.position.y = tide + .055
    wake.scale.setScalar(1 + drift * .24)
    foam.opacity = reduced ? .92 : Math.sin(p * Math.PI) * .95
  }
  return { group, view, focus, shade, boat, update }
}

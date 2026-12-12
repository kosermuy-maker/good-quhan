import * as T from 'three'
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
    piece(new T.CylinderGeometry(.035, rim, .56, 3, 1, true, start, sweep), tint, x, y + 1.98, z)
    piece(new T.CylinderGeometry(rim, rim, .17, 3, 1, true, start, sweep), tint, x, y + 1.615, z)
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
    chair(0, .84, .08, .5, .086, .22, vanilla, .83)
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
  const hull = (length, breadth, rise, col) => {
    const shape = new T.SphereGeometry(1, 14, 7)
    shape.scale(length, .21, breadth)
    piece(shape, col, boatX, tide + rise, boatZ, yaw)
  }
  hull(1.15, .45, .07, teal)
  hull(1.18, .47, .17, vanilla)
  hull(1.03, .40, .21, cedar)
  piece(new T.CylinderGeometry(.026,.037,2.22,8), cedar, boatX, tide + 1.19, boatZ)
  for (const [side, peak, color] of [[1, 2.22, vanilla], [-1, 1.89, coral]]) {
    const shape = new T.Shape()
    shape.moveTo(side * .065, .56)
    shape.lineTo(side * .065, peak)
    shape.quadraticCurveTo(side * .38, 1.17, side * .94, .56)
    shape.closePath()
    piece(new T.ShapeGeometry(shape, 7), color, boatX, tide, boatZ, yaw)
  }
  const boat = batch('Red sail')
  boat.geometry.translate(-boatX, -tide, -boatZ)
  const mooring = new T.Vector3(boatX, tide, boatZ)
  boat.position.copy(mooring)
  const group = new T.Group()
  const view = new T.Vector3(x, y + .92, z + .22)
  const focus = view.clone().add(new T.Vector3(0, .11, 1))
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
  group.add(shade, boat, wake)
  // The real chairs frame the painted bay. Return the same boat to its
  // original mooring when leaving, even in the middle of a gust.
  let resting = false
  function update(active, now, started, reduced) {
    if (!active) {
      if (resting) {
        boat.position.copy(mooring)
        boat.rotation.set(0, 0, 0)
        wake.visible = false
      }
      resting = false
      return
    }
    resting = true
    const p = started == null ? 1 : T.MathUtils.clamp((now - started) / DRIFT_MS, 0, 1)
    const drift = reduced || p === 1 ? 0 : Math.sin(p * Math.PI) ** 2
    boat.position.set(x + .42 - drift * 1.92, tide + drift * .065, z + 9.89 + drift * .53)
    boat.rotation.set(0, .24 + .19 * drift, Math.sin(p * Math.PI * 4) * drift * .09)
    wake.visible = p < 1
    if (!wake.visible) return
    wake.position.copy(boat.position)
    wake.position.y = tide + .055
    wake.scale.setScalar(1 + drift * .24)
    foam.opacity = reduced ? .92 : Math.sin(p * Math.PI) * .95
  }
  return { group, view, focus, shade, boat, update }
}

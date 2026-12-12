import * as T from 'three'
import { surface } from '../room3d/craft'

export function weaveThrow() {
  const edge = new T.CatmullRomCurve3([
    [0, .687, -.085], [0, .687, .23], [0, .687, .52], [0, .64, .603],
    [0, .529, .664], [0, .29, .688],
  ].map(p => new T.Vector3(...p)))
  function fold(u, v) {
    const { y, z } = edge.getPointAt(v)
    const n = edge.getTangentAt(v)
    const ripple = Math.sin(8 * Math.PI * u + v) * .013 + .005 * Math.cos(19 * u + 4 * v)
    return [.216 + u * .643 + v * .036, y + n.z * ripple + v ** 6 * .014 * Math.sin(10 * u), z - n.y * ripple]
  }
  const canvas = document.createElement('canvas')
  canvas.width = 128
  canvas.height = 192
  const ctx = canvas.getContext('2d')
  ctx.fillStyle = '#df948b'
  ctx.fillRect(0, 0, 128, 192)
  for (const vertical of [false, true]) for (let i = 0; i < (vertical ? 128 : 192); i++) {
    ctx.fillStyle = i % 32 < 6 ? '#8c375950' : i % 16 < 2 ? '#fff0bf99' : i % 2 ? '#ffffff14' : '#5024410a'
    if (vertical) ctx.fillRect(i, 0, 1, 192)
    else ctx.fillRect(0, i, 128, 1)
  }
  ctx.fillStyle = '#ffecca'
  ctx.fillRect(0, 186, 128, 4)
  const map = new T.CanvasTexture(canvas)
  map.colorSpace = T.SRGBColorSpace
  return { map, geometry: surface(26, 22, fold), hem: u => fold(u, 1) }
}

// A closed lanceolate blade, cupped on either side of the midrib.
export function leafGeometry() {
  const g = new T.SphereGeometry(1, 10, 8)
  const p = g.attributes.position
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i)
    p.setXYZ(i, x * .44 * (1 - .28 * y) * (1 - .57 * y * y), y,
      z * .079 + .17 * Math.abs(x) + .19 * y * y)
  }
  g.computeVertexNormals()
  return g
}

import * as T from 'three'

// Elliptical ink washes painted onto the floor under furniture. Vertex alpha
// keeps even the smallest props grounded without an AO pass or extra textures.
export function addPaperShadows(parent, marks) {
  const positions = [], colors = [], indices = []
  const sides = 24
  for (const [x, y, z, rx, rz, strength] of marks) {
    const centre = positions.length / 3
    positions.push(x, y, z)
    colors.push(1, 1, 1, strength)
    for (const [r, alpha] of [[.48, .75], [.78, .24], [1, 0]]) {
      const ring = positions.length / 3
      for (let i = 0; i < sides; i++) {
        const theta = 2 * Math.PI * i / sides
        positions.push(x + rx * r * Math.sin(theta), y, z + rz * r * Math.cos(theta))
        colors.push(1, 1, 1, alpha * strength)
        const a = ring + i, b = ring + (i + 1) % sides
        if (ring === centre + 1) indices.push(centre, a, b)
        else indices.push(a - sides, a, b, b, b - sides, a - sides)
      }
    }
  }
  const geo = new T.BufferGeometry()
  geo.setAttribute('position', new T.Float32BufferAttribute(positions, 3))
  geo.setAttribute('color', new T.Float32BufferAttribute(colors, 4))
  geo.setIndex(indices)
  const wash = new T.Mesh(geo, new T.MeshBasicMaterial({
    color: 0x342549, vertexColors: true, transparent: true, depthWrite: false,
    toneMapped: false, fog: false,
  }))
  wash.name = 'Paper contact shadows'
  parent.add(wash)
}

export function makeWindowWash() {
  const canvas = document.createElement('canvas')
  canvas.width = 96
  canvas.height = 144
  const ctx = canvas.getContext('2d')
  const shine = ctx.createRadialGradient(58, 107, 4, 58, 107, 115)
  shine.addColorStop(0, '#fffac3')
  shine.addColorStop(.45, '#ffbd57de')
  shine.addColorStop(1, '#f8996700')
  ctx.fillStyle = shine
  ctx.fillRect(0, 0, canvas.width, canvas.height)
  const map = new T.CanvasTexture(canvas)
  map.colorSpace = T.SRGBColorSpace
  const glow = new T.Mesh(new T.PlaneGeometry(1.72, 2.62),
    new T.MeshBasicMaterial({ map, transparent: true, depthWrite: false, toneMapped: false }))
  glow.position.z = .01
  glow.renderOrder = 1
  return glow
}

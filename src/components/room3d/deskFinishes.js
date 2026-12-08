import * as THREE from 'three'

function deskTexture(width, height) {
  const canvas = document.createElement('canvas')
  canvas.width = width
  canvas.height = height
  return canvas
}

export function createDeskWoodMaterial() {
  const colorCanvas = deskTexture(512, 256)
  const reliefCanvas = deskTexture(512, 256)
  const colorContext = colorCanvas.getContext('2d')
  const reliefContext = reliefCanvas.getContext('2d')
  const albedo = colorContext.createImageData(512, 256)
  const relief = reliefContext.createImageData(512, 256)
  for (let y = 0; y < 256; y++) {
    for (let x = 0; x < 512; x++) {
      const knot = Math.exp(-(((x - 355) / 83) ** 2 + ((y - 176) / 23) ** 2))
      const row = y + 2.1 * Math.sin(x * .020 + y * .036) + 2.7 * Math.sin(x * .009 - y * .061) + knot * 9
      const ribbons = Math.sin(row * .34) * 5 + Math.sin(row * .83) * 3.2
      const pores = Math.max(0, Math.sin(row * 1.47 + Math.sin(x * .032) * .28)) ** 4
      const fleck = Math.sin(x * 127.1 + y * 311.7) * 1.35
      const tint = ribbons - pores * 8 + fleck
      const i = (y * 512 + x) * 4
      albedo.data[i] = 134 + tint
      albedo.data[i + 1] = 83 + tint * .70
      albedo.data[i + 2] = 70 + tint * .54
      albedo.data[i + 3] = 255
      const height = 144 + ribbons * 1.4 - pores * 15 + fleck * 1.1
      relief.data[i] = relief.data[i + 1] = relief.data[i + 2] = height
      relief.data[i + 3] = 255
    }
  }
  colorContext.putImageData(albedo, 0, 0)
  reliefContext.putImageData(relief, 0, 0)
  const map = new THREE.CanvasTexture(colorCanvas)
  map.colorSpace = THREE.SRGBColorSpace
  map.anisotropy = 4
  const bumpMap = new THREE.CanvasTexture(reliefCanvas)
  return new THREE.MeshPhysicalMaterial({
    map, bumpMap, bumpScale: .023, roughness: .52, clearcoat: .22, clearcoatRoughness: .39,
  })
}

export function createPleatedShade() {
  const geometry = new THREE.CylinderGeometry(.083, .275, .27, 96, 3, true)
  const p = geometry.attributes.position
  for (let i = 0; i < p.count; i++) {
    const angle = Math.atan2(p.getX(i), p.getZ(i))
    const ripple = 1 + Math.cos(angle * 24) * .046
    p.setX(i, p.getX(i) * ripple)
    p.setZ(i, p.getZ(i) * ripple)
  }
  // Compute periodic smooth normals analytically so the seam has no hard edge.
  const n = geometry.attributes.normal
  const v = new THREE.Vector3()
  for (let i = 0; i < p.count; i++) {
    const a = Math.atan2(p.getX(i), p.getZ(i))
    const s = Math.sin(a), c = Math.cos(a)
    const f = 1 + Math.cos(a * 24) * .046
    const df = -24 * .046 * Math.sin(a * 24)
    v.set(f * s - df * c, (.275 - .083) / .27 * f * f, f * c + df * s).normalize()
    n.setXYZ(i, v.x, v.y, v.z)
  }
  return geometry
}

export function createDeskContactShadows(desk) {
  // A tiny shared contact map keeps cup and book shadows on mobile without a second shadow pass.
  const canvas = deskTexture(64, 64)
  const ctx = canvas.getContext('2d')
  const fade = ctx.createRadialGradient(32, 32, 0, 32, 32, 31)
  fade.addColorStop(0, '#362027e8')
  fade.addColorStop(.35, '#362027a0')
  fade.addColorStop(1, '#36202700')
  ctx.fillStyle = fade
  ctx.fillRect(0, 0, 64, 64)
  const map = new THREE.CanvasTexture(canvas)
  map.colorSpace = THREE.SRGBColorSpace
  const plane = new THREE.PlaneGeometry()
  const mat = new THREE.MeshBasicMaterial({ map, transparent: true, opacity: .22, depthWrite: false })
  for (const [x, z, w, d] of [[-1.105, -.24, .52, .46], [-.78, .25, .66, .49],
    [.56, .23, .62, .43], [1.23, .31, .47, .34]]) {
    const shadow = new THREE.Mesh(plane, mat)
    shadow.position.set(x, 1.026, z)
    shadow.rotation.x = -Math.PI / 2
    shadow.scale.set(w, d, 1)
    desk.add(shadow)
  }
  return mat
}

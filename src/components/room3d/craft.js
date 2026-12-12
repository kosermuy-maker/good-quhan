import * as T from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'

export function turned(points, segments = 32) {
  return new T.LatheGeometry(points.map(([radius, y]) => new T.Vector2(radius, y)), segments)
}

// Only call on completed, static assemblies. Bake paint into vertices while
// leaving textured parts, lights, glass, animated parts and pick proxies alone.
export function batchPaint(group, select = () => true) {
  bake(group, select, true)
}

// Retain UVs and the original material reference for tiled wood and city
// walls whose colour changes with the sun. Only geometry is static here.
export function batchSurfaces(group, select = () => true) {
  bake(group, select, false)
}

function bake(group, select, paint) {
  const buckets = new Map()
  group.updateWorldMatrix(true, true)
  const inverse = group.matrixWorld.clone().invert()
  group.traverseVisible(part => {
    const m = part.material
    if (!part.isMesh || part.isInstancedMesh || !m?.isMeshStandardMaterial || m.isMeshPhysicalMaterial ||
        m.transparent || m.vertexColors || !m.visible || !select(part) ||
        (paint ? m.map || m.emissive.getHex() : !part.geometry.attributes.uv)) return
    const key = [paint ? [m.roughness, m.metalness, m.side] : m.id,
      part.castShadow, part.receiveShadow].join('/')
    if (!buckets.has(key)) buckets.set(key, [])
    buckets.get(key).push(part)
  })
  for (const parts of buckets.values()) {
    if (parts.length < 2) continue
    const pieces = parts.map(part => {
      const source = part.geometry
      const baked = source.index ? source.toNonIndexed() : source.clone()
      baked.applyMatrix4(new T.Matrix4().multiplyMatrices(inverse, part.matrixWorld))
      if (!paint) return baked
      baked.deleteAttribute('uv')
      const color = new Float32Array(baked.attributes.position.count * 3)
      for (let i = 0; i < color.length; i += 3) part.material.color.toArray(color, i)
      baked.setAttribute('color', new T.BufferAttribute(color, 3))
      return baked
    })
    const sample = parts[0]
    const mat = paint ? sample.material.clone() : sample.material
    if (paint) {
      mat.color.set(0xffffff)
      mat.vertexColors = true
    }
    const mesh = new T.Mesh(mergeGeometries(pieces), mat)
    mesh.castShadow = sample.castShadow
    mesh.receiveShadow = sample.receiveShadow
    group.add(mesh)
    for (const part of parts) {
      for (const child of [...part.children]) group.attach(child)
      part.removeFromParent()
    }
    for (const piece of pieces) piece.dispose()
  }
}

// Sample a cloth or shell once at construction. Preserve UVs and share normals
// across the grid so folds catch light continuously.
export function surface(cols, rows, point) {
  const geometry = new T.PlaneGeometry(1, 1, cols, rows)
  const p = geometry.attributes.position
  for (let j = 0; j <= rows; j++) for (let i = 0; i <= cols; i++) {
    p.setXYZ(j * (cols + 1) + i, ...point(i / cols, j / rows))
  }
  geometry.computeVertexNormals()
  return geometry
}

// At phone scale a refractive cup can trigger a second render of the whole
// island. Use a tinted, reflective shell instead. Shared materials are visited
// once because transmission is zero after the first conversion.
export function applyPaintedGlass(root) {
  root.traverse(({ material }) => {
    if (!material?.isMeshPhysicalMaterial || !material.transparent || !material.transmission) return
    material.opacity *= 1 - material.transmission * .78
    material.transmission = 0
    material.depthWrite = false
  })
}

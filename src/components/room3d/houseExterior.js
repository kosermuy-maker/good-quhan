import * as T from 'three'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import coastUrl from '../../assets/house-coast.glb?url'

export function createHouseExterior(width, depth) {
  const group = new T.Group()
  const street = new T.Group()
  street.visible = false
  group.add(street)
  const groundY = -.55
  const front = depth / 2
  const doorX = 1.25
  const treeX = width / 2 + 1.05
  const materials = new Map()
  const mat = (color) => {
    if (!materials.has(color)) materials.set(color, new T.MeshStandardMaterial({ color, roughness: .89 }))
    return materials.get(color)
  }
  function mesh(geometry, material, x, y, z) {
    const object = new T.Mesh(geometry, material)
    object.position.set(x, y, z)
    street.add(object)
    return object
  }
  function block(x, y, z, w, h, d, color, radius) {
    return mesh(new RoundedBoxGeometry(w, h, d, 1, radius), mat(color), x, y, z)
  }
  function branch(a, b, bottom, top, color) {
    const start = new T.Vector3(...a)
    const axis = new T.Vector3(...b).sub(start)
    const middle = start.addScaledVector(axis, .5)
    const object = mesh(new T.CylinderGeometry(top, bottom, axis.length(), 6), mat(color), ...middle)
    object.quaternion.setFromUnitVectors(new T.Vector3(0, 1, 0), axis.normalize())
  }

  block(doorX, -.14, front + .15, 1.13, .21, .42, 0x827f90, .042)
  block(doorX + .01, -.34, front + .43, 1.23, .20, .42, 0x74798d, .043)
  block(doorX + .10, -.49, front + .68, 1.13, .13, .39, 0x697185, .042)

  const lane = new T.SplineCurve([
    new T.Vector2(1.43, front + .72), new T.Vector2(1.92, front + 1.29),
    new T.Vector2(2.72, front + 1.71), new T.Vector2(3.66, front + 1.77),
    new T.Vector2(4.60, front + 1.49), new T.Vector2(5.48, front + .65),
  ])
  const stoneColors = [0x788397, 0x848b9d, 0x6c7990, 0x778395, 0x8c8794]
  const stones = new T.InstancedMesh(new RoundedBoxGeometry(.37, .095, .36, 1, .035), mat(0xffffff), 18)
  const pose = new T.Object3D()
  for (let i = 0; i < 9; i++) {
    for (let side = 0; side < 2; side++) {
      const t = (i * 2 + side * .38) / 17
      const position = lane.getPointAt(t)
      const tangent = lane.getTangentAt(t)
      const offset = (side - .5) * (.36 + .05 * Math.sin(i * 2.1))
      pose.position.set(position.x - tangent.y * offset, groundY + .015, position.y + tangent.x * offset)
      pose.rotation.y = -Math.atan2(tangent.y, tangent.x) + .13 * Math.sin(i * 3 + side)
      pose.scale.set(1.06 + .17 * Math.sin(i * 1.9 + side), 1, .96 + .16 * Math.cos(i * 2.2 + side))
      pose.updateMatrix()
      const index = i * 2 + side
      stones.setMatrixAt(index, pose.matrix)
      const color = new T.Color(stoneColors[(i + side * 2) % stoneColors.length])
      if (i >= 3 && i <= 6) color.lerp(new T.Color(0x9d8583), .32)
      stones.setColorAt(index, color)
    }
  }
  street.add(stones)

  const lampX = 3.65
  const lampZ = front + 1.04
  const metal = 0x404153
  // Bake a small pool of warmth into the exterior to avoid lighting the rooms.
  const pool = new T.CircleGeometry(.88, 16)
  const warm = new T.Color(0xf1ad71)
  const colors = Array.from({ length: pool.getAttribute('position').count }, (_, i) => [warm.r, warm.g, warm.b, i ? 0 : .22]).flat()
  pool.setAttribute('color', new T.Float32BufferAttribute(colors, 4))
  const glow = mesh(pool, new T.MeshBasicMaterial({ vertexColors: true, transparent: true, depthWrite: false }),
    lampX, groundY + .069, lampZ)
  glow.rotation.x = -Math.PI / 2
  glow.scale.x = 1.22
  mesh(new T.CylinderGeometry(.15, .21, .14, 8), mat(0x6b697c), lampX, groundY + .07, lampZ)
  mesh(new T.CylinderGeometry(.043, .06, 1.26, 8), mat(metal), lampX, groundY + .74, lampZ)
  const housingY = groundY + 1.53
  const glass = new T.MeshStandardMaterial({ color: 0xf5bb7f, roughness: .74, emissive: 0xf2ad65, emissiveIntensity: .95 })
  mesh(new T.CylinderGeometry(.13, .10, .22, 6), glass, lampX, housingY, lampZ)
  mesh(new T.CylinderGeometry(.15, .115, .06, 6), mat(metal), lampX, housingY - .135, lampZ)
  mesh(new T.CylinderGeometry(.071, .18, .115, 6), mat(metal), lampX, housingY + .15, lampZ)
  mesh(new T.SphereGeometry(.039, 7, 5), mat(0xaa8c74), lampX, housingY + .23, lampZ)

  const treeZ = 2.52
  const bark = 0x685665
  branch([treeX, groundY, treeZ], [treeX - .08, .71, treeZ - .08], .13, .061, bark)
  branch([treeX - .04, .28, treeZ - .05], [treeX - .48, .94, treeZ + .06], .066, .023, bark)
  branch([treeX - .06, .46, treeZ - .06], [treeX + .37, 1.04, treeZ - .27], .065, .025, bark)
  const crown = [
    [-.37, 1.00, .07, .48, .43, .41], [.24, 1.09, -.24, .54, .44, .46],
    [-.07, 1.43, -.08, .58, .55, .48], [-.34, 1.30, -.32, .47, .45, .40],
    [.29, 1.35, .10, .43, .46, .4], [-.12, 1.16, .32, .51, .36, .42],
  ]
  const leaves = new T.InstancedMesh(new T.IcosahedronGeometry(1, 1), mat(0xffffff), crown.length)
  const leafColors = [0x587875, 0x607b79, 0x6c8683, 0x5e7b73, 0x648080, 0x506f70]
  crown.forEach(([x, y, z, sx, sy, sz], i) => {
    pose.position.set(treeX + x, y, treeZ + z)
    pose.rotation.set(.12, i * .72, -.15)
    pose.scale.set(sx, sy, sz)
    pose.updateMatrix()
    leaves.setMatrixAt(i, pose.matrix)
    leaves.setColorAt(i, new T.Color(leafColors[i]))
  })
  street.add(leaves)

  let disposed = false
  new GLTFLoader().loadAsync(coastUrl).then(({ scene }) => {
    if (disposed) {
      scene.traverse((node) => {
        if (!node.isMesh) return
        node.geometry.dispose()
        node.material.dispose()
      })
      return
    }
    group.add(scene)
    street.visible = true
  }).catch((error) => {
    if (!disposed) console.warn('Could not load the house coastline', error)
  })
  group.visible = false
  return { group, dispose() { disposed = true } }
}

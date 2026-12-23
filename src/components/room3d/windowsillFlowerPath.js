import * as T from 'three'
import { loadBloom } from '../greenhouse/bloomModels'

export function createWindowsillFlowerPath(walk, sandY) {
  const group = new T.Group()
  group.name = 'Windowsill flower path'
  const metal = new T.MeshStandardMaterial({ color: 0x705550, roughness: .85 })
  const glass = new T.MeshStandardMaterial({ color: 0xffd9a4, emissive: 0xffac50, roughness: .67 })
  const plinth = new T.CylinderGeometry(.115, .135, .074, 6)
  const post = new T.CylinderGeometry(.032, .051, .22, 6)
  const panes = new T.CylinderGeometry(.078, .076, .116, 6)
  const roof = new T.CylinderGeometry(.039, .103, .079, 6)
  const lamps = []
  const bloomGroups = new Map()
  let currentSpecies
  let disposed = false

  // Use the seaside verge of the existing walk, beyond the fork at the stairs
  // and before the turn from the bench toward the lighthouse.
  const beds = [.24, .50, .76].map((progress, index) => {
    const point = walk.getPointAt(progress)
    const tangent = walk.getTangentAt(progress)
    const x = point.x - tangent.y * .76
    const z = point.y + tangent.x * .76
    const bed = new T.Group()
    bed.position.set(x, sandY(x, z), z)
    bed.rotation.y = .42 + index * 1.18
    group.add(bed)

    const lampX = x - .37, lampZ = z + .08
    const lampY = sandY(lampX, lampZ)
    const lamp = new T.Group()
    lamp.position.set(lampX, lampY, lampZ)
    for (const [geometry, material, height] of [
      [plinth, metal, .031], [post, metal, .15], [panes, glass, .31], [roof, metal, .405],
    ]) {
      const part = new T.Mesh(geometry, material)
      part.position.y = height
      lamp.add(part)
    }
    const light = new T.PointLight(0xffc98e, 0, 1.38)
    light.position.set(.07, .29, -.08)
    lamp.add(light)
    lamps.push(light)
    group.add(lamp)
    return bed
  })

  function setBloom(key, variant = 0) {
    const species = key && key + ':' + variant
    currentSpecies = species
    for (const [key, flowers] of bloomGroups) {
      if (flowers) flowers.forEach((flower) => { flower.visible = key === species })
    }
    if (!species || bloomGroups.has(species)) return

    bloomGroups.set(species, null)
    void loadBloom(key, variant).then((model) => {
      if (!model) return
      if (disposed) {
        model.traverse((node) => {
          if (!node.isMesh) return
          node.geometry.dispose()
          node.material.dispose()
        })
        return
      }
      const flowers = beds.map((bed, index) => {
        const flower = model.clone()
        flower.visible = species === currentSpecies
        flower.scale.setScalar([.63, .71, .66][index])
        bed.add(flower)
        return flower
      })
      bloomGroups.set(species, flowers)
    }).catch((error) => {
      bloomGroups.delete(species)
      if (!disposed) console.warn('Could not load the windowsill flowers', error)
    })
  }

  function setLight(daylight) {
    const darkness = 1 - T.MathUtils.smoothstep(daylight, .12, .77)
    glass.emissiveIntensity = .14 + darkness * 1.16
    for (const lamp of lamps) lamp.intensity = darkness * 1.5
  }

  return {
    group, setBloom, setLight,
    grassSites: beds.map(({ position: { x, y, z } }) => [x, y, z]),
    dispose() { disposed = true },
  }
}

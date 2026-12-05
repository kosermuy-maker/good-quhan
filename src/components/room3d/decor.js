import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import decorUrl from '../../assets/study-decor.glb?url'
import { DECOR_ITEMS } from '../../data/decor'

export async function loadRoomDecor(anchors) {
  const { scene } = await new GLTFLoader().loadAsync(decorUrl)
  const objects = DECOR_ITEMS.map((item) => {
    const model = scene.getObjectByName(item.model ?? item.id)
    const object = item.model ? model?.clone(true) : model
    if (!object) throw new Error(`Missing room decoration: ${item.id}`)
    const { parent, position, rotation = 0 } = anchors[item.slot]
    object.visible = false
    object.position.set(...position)
    object.rotation.y = rotation
    object.traverse((child) => {
      if (!child.isMesh) return
      if (item.model) {
        const recolor = (material) => {
          const copy = material.clone()
          copy.color?.set(item.color)
          return copy
        }
        child.material = Array.isArray(child.material) ? child.material.map(recolor) : recolor(child.material)
      }
      child.castShadow = item.slot !== 'rug'
      child.receiveShadow = true
    })
    return { ...item, object, parent }
  })
  return {
    attach() {
      for (const { object, parent } of objects) parent.add(object)
    },
    show(equipped) {
      for (const { id, slot, object } of objects) object.visible = equipped?.[slot] === id
    },
    dispose() {
      const resources = new Set()
      for (const { object } of objects) object.traverse((child) => {
        if (!child.isMesh) return
        resources.add(child.geometry)
        for (const material of [child.material].flat()) resources.add(material)
      })
      for (const resource of resources) resource.dispose()
    },
  }
}

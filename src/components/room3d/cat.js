import * as THREE from 'three'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import catUrl from '../../assets/study-cat.glb?url'

const easeTo = THREE.MathUtils.lerp

export function createWindowCat() {
  const group = new THREE.Group()
  let parts
  let disposed = false
  let curled = 0
  let looking = false
  let asleep = false
  let wakeTime = -Infinity

  new GLTFLoader().loadAsync(catUrl).then(({ scene }) => {
    if (disposed) {
      const resources = new Set()
      scene.traverse((object) => {
        if (!object.isMesh) return
        resources.add(object.geometry)
        for (const material of [object.material].flat()) resources.add(material)
      })
      for (const resource of resources) resource.dispose()
      return
    }
    parts = Object.fromEntries(['body', 'head', 'paw-near', 'paw-far', 'tail', 'eyes-open', 'eyes-closed']
      .map((name) => [name, scene.getObjectByName(`cat-${name}`)]))
    parts['eyes-closed'].visible = false
    scene.traverse((object) => {
      if (!object.isMesh) return
      object.castShadow = true
      object.receiveShadow = true
    })
    group.add(scene)
  }).catch((error) => {
    if (!disposed) console.warn('Could not load the study cat', error)
  })

  function update(focusing, time, reduced, ease) {
    if (!parts) return
    if (asleep && !focusing) wakeTime = time
    asleep = focusing
    const progress = (time - wakeTime) / 1.55
    const stretch = !focusing && !reduced && progress < 1 ? Math.sin(Math.PI * progress) : 0
    const breath = reduced ? 0 : Math.sin(time * (focusing ? 2.9 : 4.4)) * .022
    const blink = !reduced && time % 5.8 > 5.64
    curled = easeTo(curled, focusing ? 1 : 0, ease)
    const { body, head, tail } = parts
    body.scale.set(1 - .19 * curled + .25 * stretch, 1 + breath - .25 * stretch, 1 + .07 * curled)
    head.position.set(.169 - .097 * curled + .104 * stretch, .214 - .073 * curled - .052 * stretch, .028 + .035 * curled)
    head.rotation.y = easeTo(head.rotation.y, (looking ? .39 : -.19) + .36 * curled, ease)
    head.rotation.z = easeTo(head.rotation.z, (looking ? -.17 : .055) - .16 * curled, ease)
    parts['eyes-open'].visible = curled < .65 && !blink
    parts['eyes-closed'].visible = !parts['eyes-open'].visible
    parts['paw-near'].position.x = .225 - .11 * curled + .16 * stretch
    parts['paw-far'].position.x = .22 - .11 * curled + .12 * stretch
    tail.rotation.y = reduced ? 0 : Math.sin(time * 1.8) * .045 + curled * .13
  }

  return {
    group,
    update,
    changePose() { looking = !looking },
    dispose() { disposed = true },
  }
}

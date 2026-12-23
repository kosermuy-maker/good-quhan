import { scarf } from './winterRewards'
import { hat, present } from './winter'
import * as THREE from 'three'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import catUrl from '../../assets/study-cat.glb?url'

const easeTo = THREE.MathUtils.lerp

export function createWindowCat() {
  const group = new THREE.Group()
  let collar
  const cap=hat(),gift=present()
  cap.position.set(0,.144,0)
  gift.position.set(.211,-.184,0)
  gift.scale.setScalar(.68)
  cap.visible=gift.visible=false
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
    parts.head.add(cap,gift)
    // The original paws end at the wrist. Carry each one into the chest
    // through the whole stretch, retaining the existing animation anchors.
    const fur = new THREE.MeshStandardMaterial({ color: 0xe6aa7b, roughness: .94 })
    const ellipsoid = new THREE.SphereGeometry(1, 16, 10)
    for (const side of ['near', 'far']) {
      const paw = parts['paw-' + side]
      const leg = new THREE.Mesh(ellipsoid, fur)
      leg.scale.set(.134, .059, .049)
      leg.position.set(-.102, .049, side === 'near' ? -.019 : .014)
      leg.rotation.z = -.348
      paw.add(leg)
      parts[side] = leg
    }
    const chest = new THREE.Mesh(ellipsoid, new THREE.MeshStandardMaterial({ color: 0xffdbaf, roughness: .96 }))
    chest.scale.set(.126, .112, .105)
    chest.position.set(.125, -.038, .023)
    parts.body.add(chest)
    scene.traverse((object) => {
      if (!object.isMesh) return
      object.castShadow = true
      object.receiveShadow = true
    })
    group.add(scene)
  }).catch((error) => {
    if (!disposed) console.warn('Could not load the study cat', error)
  })

  function update(focusing, time, reduced, ease, stride = 0) {
    if (!parts) return
    cap.visible=!!group.userData.festive
    gift.visible=!!group.userData.delivery
    if (asleep && !focusing) wakeTime = time
    asleep = focusing
    const progress = (time - wakeTime) / 1.55
    const stretch = !focusing && !reduced && progress < 1 ? Math.sin(Math.PI * progress) : 0
    const breath = reduced ? 0 : Math.sin(time * (focusing ? 2.9 : 4.4)) * .022
    const blink = !reduced && time % 5.8 > 5.64
    curled = easeTo(curled, focusing ? 1 : 0, ease)
    const { body, head, tail } = parts
    if(group.userData.scarf&&!collar){
      collar=scarf()
      collar.scale.setScalar(.935)
      group.add(collar)
    }
    body.scale.set(1 - .19 * curled + .25 * stretch, 1 + breath - .25 * stretch, 1 + .07 * curled)
    head.position.set(.169 - .097 * curled + .104 * stretch, .214 - .073 * curled - .052 * stretch, .028 + .035 * curled)
    head.rotation.y = easeTo(head.rotation.y, (looking ? .39 : -.19) + .36 * curled, ease)
    head.rotation.z = easeTo(head.rotation.z, (looking ? -.17 : .055) - .16 * curled, ease)
    if(collar){
      collar.visible=!!group.userData.scarf
      collar.position.copy(head.position)
      collar.position.x-=.112-.06*curled
      collar.position.y-=.085-.033*curled
      collar.rotation.set(0,head.rotation.y*.65,-.73+head.rotation.z*.35)
    }
    parts['eyes-open'].visible = curled < .65 && !blink
    parts['eyes-closed'].visible = !parts['eyes-open'].visible
    parts['paw-near'].position.x = .225 - .11 * curled + .16 * stretch + .072 * stride
    parts['paw-far'].position.x = .22 - .11 * curled + .12 * stretch - .072 * stride
    parts.near.scale.x = parts.far.scale.x = .134 + .066 * stretch
    parts.near.position.x = parts.far.position.x = -.102 - .05 * stretch
    tail.rotation.y = reduced ? 0 : Math.sin(time * 1.8) * .045 + curled * .13
  }

  return {
    group,
    update,
    changePose() { looking = !looking },
    dispose() { disposed = true },
  }
}

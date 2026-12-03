import * as THREE from 'three'

const easeTo = THREE.MathUtils.lerp

export function createWindowCat() {
  const group = new THREE.Group()
  const fur = new THREE.MeshStandardMaterial({ color: 0xc7834e, roughness: 0.94 })
  const cream = new THREE.MeshStandardMaterial({ color: 0xffe6c7, roughness: 0.94 })
  const rose = new THREE.MeshStandardMaterial({ color: 0xac685e, roughness: 0.9 })
  const dark = new THREE.MeshStandardMaterial({ color: 0x3c2828, roughness: 0.8 })
  const ball = new THREE.SphereGeometry(1, 16, 12)

  function oval(parent, material, x, y, z, width, height, depth) {
    const mesh = new THREE.Mesh(ball, material)
    mesh.position.set(x, y, z)
    mesh.scale.set(width, height, depth)
    parent.add(mesh)
    return mesh
  }

  const body = oval(group, fur, -0.06, 0.155, -0.015, 0.31, 0.15, 0.135)
  body.castShadow = true
  const head = new THREE.Group()
  group.add(head)
  oval(head, fur, 0, 0, 0, 0.14, 0.131, 0.12)
  oval(head, cream, 0, -0.038, 0.098, 0.083, 0.048, 0.03)
  oval(head, rose, 0, -0.018, 0.125, 0.025, 0.015, 0.01)
  const eyes = []
  const earGeometry = new THREE.ConeGeometry(0.062, 0.135, 4)
  for (const side of [-1, 1]) {
    const ear = new THREE.Mesh(earGeometry, fur)
    ear.position.set(side * 0.091, 0.115, 0)
    ear.rotation.set(0, Math.PI / 4, -side * 0.24)
    head.add(ear)
    oval(head, rose, side * 0.098, 0.127, 0.027, 0.028, 0.047, 0.013)
    eyes.push(oval(head, dark, side * 0.058, 0.021, 0.107, 0.014, 0.016, 0.008))
  }
  const nearPaw = oval(group, cream, 0.25, 0.038, 0.081, 0.097, 0.037, 0.045)
  const farPaw = oval(group, cream, 0.25, 0.038, -0.048, 0.097, 0.037, 0.043)
  const tailCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, 0.08, -0.035),
    new THREE.Vector3(-0.13, 0.05, 0.04),
    new THREE.Vector3(-0.048, 0.045, 0.126),
    new THREE.Vector3(0.12, 0.044, 0.122),
  ])
  const tail = new THREE.Mesh(new THREE.TubeGeometry(tailCurve, 16, 0.035, 8), fur)
  tail.position.x = -0.32
  group.add(tail)
  oval(group, cream, -0.2, 0.044, 0.122, 0.038, 0.035, 0.035)

  let curled = 0
  let looking = false
  let asleep = false
  let wakeTime = -Infinity

  function update(focusing, time, reduced, ease) {
    if (asleep && !focusing) wakeTime = time
    asleep = focusing
    const progress = (time - wakeTime) / 1.55
    const stretch = !focusing && !reduced && progress < 1 ? Math.sin(Math.PI * progress) : 0

    curled = easeTo(curled, focusing ? 1 : 0, ease)
    body.scale.set(0.31 - 0.068 * curled + 0.09 * stretch, 0.15 - 0.044 * stretch, 0.135)
    head.position.set(0.213 - 0.13 * curled + 0.14 * stretch, 0.187 - 0.072 * curled - 0.04 * stretch, 0.022 + 0.038 * curled)
    head.rotation.y = easeTo(head.rotation.y, (looking ? 0.65 : 0.19) + 0.52 * curled, ease)
    head.rotation.z = easeTo(head.rotation.z, (looking ? -0.15 : 0.06) - 0.19 * curled, ease)
    for (const eye of eyes) eye.scale.y = 0.016 - 0.012 * curled
    nearPaw.position.x = 0.24 - 0.13 * curled + 0.2 * stretch
    farPaw.position.x = 0.24 - 0.13 * curled + 0.16 * stretch
  }

  return {
    group,
    update,
    changePose() { looking = !looking },
  }
}

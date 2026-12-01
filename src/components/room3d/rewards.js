import * as THREE from 'three'
import { createBajiArtTexture, createMilkTeaSleeveTexture } from './textures'

// 1. 精细 3D 珍珠奶茶模型（磨砂杯身 + 奶盖 + 珍珠 + 纸杯套 + 弯折黄铜吸管）
export function createMilkTeaModel() {
  const group = new THREE.Group()

  const cupMat = new THREE.MeshPhysicalMaterial({
    color: 0xffffff,
    transmission: 0.62,
    roughness: 0.14,
    thickness: 0.08,
    transparent: true,
    opacity: 0.9,
  })
  const cup = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.17, 0.58, 32, 1, false), cupMat)
  cup.position.y = 0.29
  cup.castShadow = true
  group.add(cup)

  // 焦糖奶茶液
  const tea = new THREE.Mesh(
    new THREE.CylinderGeometry(0.218, 0.155, 0.45, 28),
    new THREE.MeshStandardMaterial({ color: 0xc99366, roughness: 0.28, metalness: 0.04 })
  )
  tea.position.y = 0.255
  group.add(tea)

  // 质感牛皮纸杯套 + 烫金细边
  const sleeve = new THREE.Mesh(
    new THREE.CylinderGeometry(0.222, 0.198, 0.16, 28, 1, true),
    new THREE.MeshStandardMaterial({ map: createMilkTeaSleeveTexture(), roughness: 0.82, side: THREE.DoubleSide })
  )
  sleeve.position.y = 0.28
  group.add(sleeve)

  const sleeveBand = new THREE.Mesh(
    new THREE.TorusGeometry(0.212, 0.006, 8, 32),
    new THREE.MeshStandardMaterial({ color: 0xc69c6d, metalness: 0.85, roughness: 0.25 })
  )
  sleeveBand.rotation.x = Math.PI / 2
  sleeveBand.position.y = 0.28
  group.add(sleeveBand)

  // 厚芝士奶盖 + 顶部焦糖洒粉
  const foam = new THREE.Mesh(
    new THREE.CylinderGeometry(0.225, 0.218, 0.09, 28),
    new THREE.MeshStandardMaterial({ color: 0xfff8ef, roughness: 0.48 })
  )
  foam.position.y = 0.515
  group.add(foam)

  // 透明弧形杯盖
  const lid = new THREE.Mesh(
    new THREE.SphereGeometry(0.24, 28, 14, 0, Math.PI * 2, 0, Math.PI * 0.46),
    cupMat
  )
  lid.position.y = 0.55
  group.add(lid)

  // 底部黑糖珍珠
  const pearlGeo = new THREE.SphereGeometry(0.032, 12, 12)
  const pearlMat = new THREE.MeshStandardMaterial({ color: 0x24150f, roughness: 0.2, metalness: 0.1 })
  const pearls = new THREE.InstancedMesh(pearlGeo, pearlMat, 11)
  const pearlTransform = new THREE.Matrix4()
  for (let i = 0; i < pearls.count; i++) {
    const angle = (i / pearls.count) * Math.PI * 2
    pearlTransform.makeTranslation(Math.cos(angle) * 0.147, 0.072 + (i % 2) * 0.039, Math.sin(angle) * 0.147)
    pearls.setMatrixAt(i, pearlTransform)
  }
  group.add(pearls)

  // 香槟金弯折吸管
  const strawMat = new THREE.MeshStandardMaterial({ color: 0xd6b07b, metalness: 0.88, roughness: 0.18 })
  const strawMain = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.022, 0.72, 16), strawMat)
  strawMain.position.set(0.03, 0.44, 0)
  strawMain.rotation.z = -0.1
  strawMain.castShadow = true
  group.add(strawMain)

  const strawTip = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.022, 0.18, 16), strawMat)
  strawTip.position.set(0.11, 0.83, 0)
  strawTip.rotation.z = -0.65
  group.add(strawTip)

  return group
}

// 2. 精细 3D 法式草莓切片小蛋糕（金边骨瓷盘 + 甜品叉 + 多层奶油夹心 + 草莓蒂）
export function createCakeModel() {
  const group = new THREE.Group()

  // 骨瓷白圆盘 + 烫金边
  const plate = new THREE.Mesh(
    new THREE.CylinderGeometry(0.34, 0.26, 0.04, 32),
    new THREE.MeshStandardMaterial({ color: 0xfcf9f4, roughness: 0.18, metalness: 0.06 })
  )
  plate.position.y = 0.02
  plate.receiveShadow = true
  plate.castShadow = true
  group.add(plate)

  const plateRim = new THREE.Mesh(
    new THREE.TorusGeometry(0.335, 0.008, 8, 36),
    new THREE.MeshStandardMaterial({ color: 0xd6b07b, metalness: 0.88, roughness: 0.2 })
  )
  plateRim.rotation.x = Math.PI / 2
  plateRim.position.y = 0.038
  group.add(plateRim)

  // 迷你法式银叉
  const forkMat = new THREE.MeshStandardMaterial({ color: 0xd9d6d0, metalness: 0.9, roughness: 0.18 })
  const forkHandle = new THREE.Mesh(new THREE.BoxGeometry(0.018, 0.008, 0.26), forkMat)
  forkHandle.position.set(0.18, 0.048, 0.1)
  forkHandle.rotation.y = 0.55
  group.add(forkHandle)

  // 三角形蛋糕切片
  const shape = new THREE.Shape()
  shape.moveTo(-0.22, -0.145)
  shape.lineTo(0.24, 0)
  shape.lineTo(-0.22, 0.145)
  shape.closePath()

  const extrudeLayer = (depth, color, yPos, roughness = 0.55) => {
    const geo = new THREE.ExtrudeGeometry(shape, {
      depth,
      bevelEnabled: true,
      bevelSize: 0.01,
      bevelThickness: 0.01,
      bevelSegments: 2,
    })
    geo.rotateX(-Math.PI / 2)
    const mesh = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ color, roughness }))
    mesh.position.set(-0.02, yPos, -0.02)
    mesh.castShadow = true
    return mesh
  }

  group.add(extrudeLayer(0.08, 0xf2d4a4, 0.042, 0.65))
  group.add(extrudeLayer(0.055, 0xeb98a5, 0.132, 0.45))
  group.add(extrudeLayer(0.08, 0xf2d4a4, 0.197, 0.65))
  group.add(extrudeLayer(0.06, 0xfffaf3, 0.287, 0.38))

  // 奶油裱花球
  const creamMat = new THREE.MeshStandardMaterial({ color: 0xfffbf5, roughness: 0.4 })
  const creamMain = new THREE.Mesh(new THREE.SphereGeometry(0.062, 18, 18), creamMat)
  creamMain.position.set(-0.1, 0.37, -0.02)
  group.add(creamMain)
  const creamMini = new THREE.Mesh(new THREE.SphereGeometry(0.036, 14, 14), creamMat)
  creamMini.position.set(0.06, 0.365, -0.02)
  group.add(creamMini)

  // 鲜红釉面草莓 + 翠绿果蒂
  const berry = new THREE.Mesh(
    new THREE.ConeGeometry(0.058, 0.12, 18),
    new THREE.MeshStandardMaterial({ color: 0xc93548, roughness: 0.28, metalness: 0.05 })
  )
  berry.position.set(-0.09, 0.45, -0.02)
  berry.rotation.z = -0.18
  berry.castShadow = true
  group.add(berry)

  const calyx = new THREE.Mesh(
    new THREE.CylinderGeometry(0.042, 0.01, 0.018, 6),
    new THREE.MeshStandardMaterial({ color: 0x4b7a47, roughness: 0.6 })
  )
  calyx.position.set(-0.08, 0.505, -0.02)
  calyx.rotation.z = -0.18
  group.add(calyx)

  return group
}

// 3. 精细 3D 珍藏吧唧 / 谷子徽章（亚克力展示架 + 金属全息圆徽章 + 丝带蝴蝶结）
export function createBajiModel() {
  const group = new THREE.Group()

  // 透明水晶亚克力立架
  const acrylicMat = new THREE.MeshPhysicalMaterial({
    color: 0xf7fbff,
    transmission: 0.78,
    roughness: 0.06,
    thickness: 0.06,
    transparent: true,
    opacity: 0.72,
  })
  const standBase = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.035, 0.24), acrylicMat)
  standBase.position.y = 0.018
  standBase.castShadow = true
  group.add(standBase)

  const standBack = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.32, 0.028), acrylicMat)
  standBack.position.set(0, 0.18, -0.06)
  standBack.rotation.x = -0.25
  group.add(standBack)

  // 吧唧本体（带弧面金属包边与星芒图案）
  const bajiGroup = new THREE.Group()
  bajiGroup.position.set(0, 0.31, 0.01)
  bajiGroup.rotation.x = -0.22

  const rimMat = new THREE.MeshStandardMaterial({ color: 0xe2b887, metalness: 0.9, roughness: 0.18 })
  const backDisc = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.22, 0.036, 36), rimMat)
  backDisc.rotation.x = Math.PI / 2
  backDisc.castShadow = true
  bajiGroup.add(backDisc)

  const artTex = createBajiArtTexture()
  const frontArt = new THREE.Mesh(
    new THREE.CircleGeometry(0.205, 36),
    new THREE.MeshPhysicalMaterial({
      map: artTex,
      roughness: 0.16,
      metalness: 0.25,
      clearcoat: 1.0,
      clearcoatRoughness: 0.1,
    })
  )
  frontArt.position.z = 0.02
  bajiGroup.add(frontArt)

  // 外圈玫瑰金装饰丝带边
  const haloRing = new THREE.Mesh(new THREE.TorusGeometry(0.222, 0.01, 12, 42), rimMat)
  bajiGroup.add(haloRing)

  // 底部玫瑰金小蝴蝶结装饰
  const bowMat = new THREE.MeshStandardMaterial({ color: 0xc9828d, roughness: 0.45 })
  const bowL = new THREE.Mesh(new THREE.TorusGeometry(0.036, 0.012, 8, 16), bowMat)
  bowL.position.set(-0.04, -0.21, 0.02)
  bowL.rotation.z = 0.3
  const bowR = bowL.clone()
  bowR.position.x = 0.04
  bowR.rotation.z = -0.3
  bajiGroup.add(bowL, bowR)

  group.add(bajiGroup)
  return group
}

// 4. 精细 3D 黑金丝带盲盒礼盒（哑光黑曜石盒 + 香槟金丝带 + 火漆印章）
export function createMysteryBoxModel() {
  const group = new THREE.Group()

  const boxMat = new THREE.MeshStandardMaterial({ color: 0x1b1824, roughness: 0.36, metalness: 0.18 })
  const goldMat = new THREE.MeshStandardMaterial({ color: 0xd6b07b, metalness: 0.88, roughness: 0.2 })

  const base = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.34, 0.42), boxMat)
  base.position.y = 0.17
  base.castShadow = true
  group.add(base)

  const lid = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.085, 0.46), boxMat)
  lid.position.y = 0.365
  lid.castShadow = true
  group.add(lid)

  // 香槟金十字丝带
  const r1 = new THREE.Mesh(new THREE.BoxGeometry(0.47, 0.42, 0.065), goldMat)
  r1.position.y = 0.21
  group.add(r1)
  const r2 = new THREE.Mesh(new THREE.BoxGeometry(0.065, 0.42, 0.47), goldMat)
  r2.position.y = 0.21
  group.add(r2)

  // 正面暗红香槟火漆印章
  const seal = new THREE.Mesh(
    new THREE.CylinderGeometry(0.042, 0.045, 0.015, 20),
    new THREE.MeshStandardMaterial({ color: 0x9b3a4a, roughness: 0.32, metalness: 0.15 })
  )
  seal.rotation.x = Math.PI / 2
  seal.position.set(0, 0.22, 0.238)
  group.add(seal)

  // 四瓣立体金丝带蝴蝶结
  const bowGeo = new THREE.TorusGeometry(0.068, 0.018, 12, 24)
  ;[
    [-0.06, 0.44, 0, 0.25, 0.2, 0.45],
    [0.06, 0.44, 0, 0.25, -0.2, -0.45],
    [0, 0.435, -0.055, -0.45, 0.15, 0.2],
    [0, 0.435, 0.055, 0.45, -0.15, -0.2],
  ].forEach(([x, y, z, rx, ry, rz]) => {
    const b = new THREE.Mesh(bowGeo, goldMat)
    b.position.set(x, y, z)
    b.rotation.set(rx, ry, rz)
    group.add(b)
  })

  return group
}

// 5. 晶莹物理玻璃钟罩 + 旋转黄铜封印环 + 迷你锁徽
export function createGlassCloche() {
  const cloche = new THREE.Group()

  const glassMat = new THREE.MeshPhysicalMaterial({
    color: 0xf2f7ff,
    transmission: 0.76,
    opacity: 0.36,
    transparent: true,
    roughness: 0.06,
    metalness: 0.04,
    ior: 1.48,
    thickness: 0.08,
  })

  const cyl = new THREE.Mesh(new THREE.CylinderGeometry(0.37, 0.37, 0.58, 36, 1, true), glassMat)
  cyl.position.y = 0.29
  cloche.add(cyl)

  const dome = new THREE.Mesh(
    new THREE.SphereGeometry(0.37, 36, 18, 0, Math.PI * 2, 0, Math.PI / 2),
    glassMat
  )
  dome.position.y = 0.58
  cloche.add(dome)

  const brassMat = new THREE.MeshStandardMaterial({ color: 0xd6b07b, metalness: 0.9, roughness: 0.2 })
  const knob = new THREE.Mesh(new THREE.SphereGeometry(0.046, 18, 18), brassMat)
  knob.position.y = 0.97
  cloche.add(knob)
  const knobNeck = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.036, 0.035, 16), brassMat)
  knobNeck.position.y = 0.935
  cloche.add(knobNeck)

  // 底部旋转发光黄铜封印环
  const lockRing = new THREE.Mesh(
    new THREE.TorusGeometry(0.4, 0.014, 12, 52),
    new THREE.MeshStandardMaterial({
      color: 0xd6b07b,
      emissive: 0x9b7038,
      emissiveIntensity: 0.7,
      metalness: 0.88,
      roughness: 0.2,
    })
  )
  lockRing.rotation.x = Math.PI / 2
  lockRing.position.y = 0.03
  lockRing.name = 'lockRing'
  cloche.add(lockRing)

  // 钟罩正前迷你黄铜锁扣徽章
  const lockGroup = new THREE.Group()
  lockGroup.position.set(0, 0.08, 0.39)
  const lockBody = new THREE.Mesh(new THREE.BoxGeometry(0.075, 0.07, 0.024), brassMat)
  const lockArch = new THREE.Mesh(new THREE.TorusGeometry(0.025, 0.008, 8, 16, Math.PI), brassMat)
  lockArch.position.y = 0.035
  lockGroup.add(lockBody, lockArch)
  cloche.add(lockGroup)

  return cloche
}

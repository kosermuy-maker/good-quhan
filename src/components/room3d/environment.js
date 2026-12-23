import { addPaperShadows } from './paperLight'
import { batchPaint, batchSurfaces, turned } from './craft.js'
import * as THREE from 'three'
import { createTerraceStoneTexture } from './textures'

// 打造无虚空沉浸式室外世界：360° 渐变天空穹顶 + 繁星 + 月亮/晨曦太阳 + 云朵 + 法式石栏露台 + 巴黎屋顶天际线 + 远山湖面
export function createOutdoorWorld(scene, roomWidth, roomDepth) {
  const world = new THREE.Group()
  scene.add(world)
  const halfW = roomWidth / 2
  const halfD = roomDepth / 2

  // 1. 360° 物理渐层天空穹顶（彻底消除任何角度的虚空感）
  const skyUniforms = {
    uTopColor: { value: new THREE.Color(0x0d1229) },
    uMidColor: { value: new THREE.Color(0x1f2244) },
    uHorizonColor: { value: new THREE.Color(0x3a2e4c) },
    uGlowColor: { value: new THREE.Color(0xd9a77e) },
    uSunDir: { value: new THREE.Vector3(-0.78, 0.28, -0.32).normalize() },
  }

  const skyDome = new THREE.Mesh(
    new THREE.SphereGeometry(78, 40, 28),
    new THREE.ShaderMaterial({
      uniforms: skyUniforms,
      side: THREE.BackSide,
      depthWrite: false,
      vertexShader: `
        varying vec3 vWorldPos;
        void main() {
          vec4 wp = modelMatrix * vec4(position, 1.0);
          vWorldPos = wp.xyz;
          gl_Position = projectionMatrix * viewMatrix * wp;
        }
      `,
      fragmentShader: `
        uniform vec3 uTopColor;
        uniform vec3 uMidColor;
        uniform vec3 uHorizonColor;
        uniform vec3 uGlowColor;
        uniform vec3 uSunDir;
        varying vec3 vWorldPos;
        void main() {
          vec3 dir = normalize(vWorldPos);
          float h = clamp(dir.y, -0.25, 1.0);
          vec3 col = mix(uHorizonColor, uMidColor, smoothstep(-0.08, 0.26, h));
          col = mix(col, uTopColor, smoothstep(0.22, 0.85, h));
          float sunAmt = max(dot(dir, normalize(uSunDir)), 0.0);
          col += uGlowColor * pow(sunAmt, 10.0) * 0.42;
          col += uGlowColor * pow(sunAmt, 2.5) * 0.12 * (1.0 - smoothstep(0.0, 0.45, abs(h)));
          gl_FragColor = vec4(col, 1.0);
        }
      `,
    })
  )
  world.add(skyDome)

  // 2. 3D 星空穹顶（夜晚闪烁，晨曦渐隐）
  const starCount = 420
  const starPositions = new Float32Array(starCount * 3)
  for (let i = 0; i < starCount; i++) {
    const theta = Math.random() * Math.PI * 2
    const phi = Math.random() * Math.PI * 0.44
    const r = 64 + Math.random() * 6
    starPositions[i * 3] = r * Math.sin(phi) * Math.cos(theta)
    starPositions[i * 3 + 1] = r * Math.cos(phi) + 2
    starPositions[i * 3 + 2] = r * Math.sin(phi) * Math.sin(theta)
  }
  const starGeo = new THREE.BufferGeometry()
  starGeo.setAttribute('position', new THREE.BufferAttribute(starPositions, 3))
  const starMat = new THREE.PointsMaterial({
    color: 0xfff3dd,
    size: 0.42,
    transparent: true,
    opacity: 0.85,
    depthWrite: false,
  })
  const stars = new THREE.Points(starGeo, starMat)
  world.add(stars)

  // 3. 窗外天际发光明月 / 晨曦旭日（在左窗视野黄金位置）
  const celestialGroup = new THREE.Group()
  const moonCoreMat = new THREE.MeshBasicMaterial({ color: 0xfff1d4 })
  const moonCore = new THREE.Mesh(new THREE.SphereGeometry(2.3, 28, 28), moonCoreMat)
  celestialGroup.add(moonCore)

  const moonHaloMat = new THREE.MeshBasicMaterial({
    color: 0xe6c39c,
    transparent: true,
    opacity: 0.22,
    depthWrite: false,
  })
  const moonHalo = new THREE.Mesh(new THREE.SphereGeometry(4.2, 24, 24), moonHaloMat)
  celestialGroup.add(moonHalo)
  celestialGroup.position.set(-38, 12.5, -14)
  world.add(celestialGroup)

  // 4. 漂浮在远空的柔雾云朵群
  const cloudsGroup = new THREE.Group()
  const cloudMat = new THREE.MeshStandardMaterial({
    color: 0x3b3855,
    emissive: 0x221d33,
    emissiveIntensity: 0.25,
    roughness: 0.95,
    transparent: true,
    opacity: 0.72,
  })
  const cloudCenters = [
    [-26, 8.5, -18, 1.3],
    [-32, 10.5, 4, 1.15],
    [-18, 9.2, -30, 1.4],
    [8, 11.0, -34, 1.5],
    [28, 9.5, -22, 1.2],
    [-24, 7.2, 20, 1.1],
    [24, 8.8, 18, 1.25],
  ]
  cloudCenters.forEach(([cx, cy, cz, scale]) => {
    const cg = new THREE.Group()
    cg.position.set(cx, cy, cz)
    const puffs = [
      [0, 0, 0, 2.2],
      [-1.9, -0.35, 0.3, 1.5],
      [1.8, -0.25, -0.2, 1.65],
      [0.6, 0.65, 0.2, 1.4],
      [-0.8, 0.45, -0.3, 1.35],
    ]
    puffs.forEach(([px, py, pz, pr]) => {
      const m = new THREE.Mesh(new THREE.SphereGeometry(pr * scale, 14, 12), cloudMat)
      m.position.set(px * scale, py * scale, pz * scale)
      m.scale.set(1.25, 0.58, 0.9)
      cg.add(m)
    })
    cloudsGroup.add(cg)
  })
  world.add(cloudsGroup)

  // 5. 广阔城市雾霭大地 & 远景波光河面（向下看也完全没有虚空）
  const groundMat = new THREE.MeshStandardMaterial({
    color: 0x1a1a28,
    roughness: 0.85,
    metalness: 0.12,
  })
  const groundPlane = new THREE.Mesh(new THREE.CircleGeometry(76, 48), groundMat)
  groundPlane.rotation.x = -Math.PI / 2
  groundPlane.position.y = -6.2
  world.add(groundPlane)

  // 远景柔和起伏山丘轮廓圈
  const hillMat = new THREE.MeshStandardMaterial({ color: 0x1c1d30, roughness: 0.95 })
  for (let i = 0; i < 16; i++) {
    const angle = (i / 16) * Math.PI * 2
    const dist = 46 + (i % 3) * 6
    const hill = new THREE.Mesh(new THREE.ConeGeometry(16 + (i % 4) * 4, 10 + (i % 3) * 4, 7), hillMat)
    hill.position.set(Math.cos(angle) * dist, -2.5, Math.sin(angle) * dist)
    hill.scale.set(1.5, 0.7, 1.1)
    world.add(hill)
  }

  // 6. 环绕四周的法式巴黎阁楼建筑群与点点暖光万家灯火
  const cityGroup = new THREE.Group()
  const bldgWallMat = new THREE.MeshStandardMaterial({ color: 0x2a2838, roughness: 0.85 })
  const bldgRoofMat = new THREE.MeshStandardMaterial({ color: 0x1e2130, roughness: 0.72, metalness: 0.15 })
  const litWinMat = new THREE.MeshStandardMaterial({
    color: 0xffe4b8,
    emissive: 0xffb866,
    emissiveIntensity: 1.5,
    roughness: 0.3,
  })
  const dimWinMat = new THREE.MeshStandardMaterial({
    color: 0x3f435a,
    emissive: 0x25283d,
    emissiveIntensity: 0.3,
    roughness: 0.5,
  })

  const windowTransforms = { lit: [], dim: [] }
  const windowPosition = new THREE.Vector3()
  const windowScale = new THREE.Vector3(1, 1, 1)
  const windowQuaternion = new THREE.Quaternion()
  const verticalAxis = new THREE.Vector3(0, 1, 0)

  for (let i = 0; i < 42; i++) {
    const angle = (i / 42) * Math.PI * 2 + 0.08
    const ring = i % 2 === 0 ? 19.5 + (i % 5) * 2.2 : 29.0 + (i % 4) * 3.0
    const bx = Math.cos(angle) * ring
    const bz = Math.sin(angle) * ring

    const bw = 2.6 + (i % 4) * 0.95
    const bd = 2.6 + ((i * 3) % 4) * 0.85
    const bh = 4.43 + ((i * 7) % 6) * .69

    const bGroup = new THREE.Group()
    bGroup.position.set(bx, -6.2 + bh / 2, bz)
    // The window grid is on local +Z. Turn that face towards the deck.
    bGroup.rotation.y = -angle - Math.PI / 2

    const body = new THREE.Mesh(new THREE.BoxGeometry(bw, bh, bd), bldgWallMat)
    bGroup.add(body)

    // 巴黎斜坡孟莎屋顶
    const roof = new THREE.Mesh(new THREE.CylinderGeometry(bw * 0.42, bw * 0.68, 1.35, 4), bldgRoofMat)
    roof.geometry.rotateY(Math.PI / 4)
    roof.scale.z = bd / bw
    roof.position.y = bh / 2 + 0.65
    bGroup.add(roof)

    // 小烟囱
    if (i % 2 === 0) {
      const chimney = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.75, 0.28), bldgWallMat)
      chimney.position.set(bw * 0.2, bh / 2 + 1.05, 0)
      bGroup.add(chimney)
    }

    // 朝向书房方向的暖黄小窗网格
    windowQuaternion.setFromAxisAngle(verticalAxis, bGroup.rotation.y)
    const cols = Math.max(2, Math.floor(bw / 0.95))
    const rows = Math.max(3, Math.floor(bh / 1.4))
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        const isLit = ((i * 13 + r * 7 + c * 5) % 10) < 5
        windowPosition.set(
          (c - (cols - 1) / 2) * 0.78,
          bh / 2 - 0.9 - r * 1.15,
          bd / 2 + 0.02,
        ).applyQuaternion(windowQuaternion).add(bGroup.position)
        windowTransforms[isLit ? 'lit' : 'dim'].push(
          new THREE.Matrix4().compose(windowPosition, windowQuaternion, windowScale),
        )
      }
    }

    cityGroup.add(bGroup)
  }
  const windowGeometry = new THREE.PlaneGeometry(0.32, 0.52)
  const litWindows = new THREE.InstancedMesh(windowGeometry, litWinMat, windowTransforms.lit.length)
  const dimWindows = new THREE.InstancedMesh(windowGeometry, dimWinMat, windowTransforms.dim.length)
  windowTransforms.lit.forEach((matrix, index) => litWindows.setMatrixAt(index, matrix))
  windowTransforms.dim.forEach((matrix, index) => dimWindows.setMatrixAt(index, matrix))
  cityGroup.add(litWindows, dimWindows)
  batchSurfaces(cityGroup)
  world.add(cityGroup)

  // 7. 书房正下方真实法式石材楼体基座（不再悬浮！）
  const stoneFacadeMat = new THREE.MeshStandardMaterial({ color: 0xd8cfc2, roughness: 0.78 })
  const stoneTrimMat = new THREE.MeshStandardMaterial({ color: 0xe6dfd4, roughness: 0.68 })
  const brassMat = new THREE.MeshStandardMaterial({ color: 0xd6b07b, metalness: 0.86, roughness: 0.24 })
  const wroughtIronMat = new THREE.MeshStandardMaterial({ color: 0x26242c, metalness: 0.7, roughness: 0.35 })

  // 扩大楼体与室外 L 型转角大露台（包住左侧与后侧！）
  const terraceLeftExt = 3.2
  const terraceBackExt = 2.8
  const totalDeckW = roomWidth + terraceLeftExt + 0.8
  const totalDeckD = roomDepth + terraceBackExt + 0.8
  const deckCenterX = -terraceLeftExt / 2
  const deckCenterZ = -terraceBackExt / 2

  // 下方实心巴黎公寓楼体
  const buildingPod = new THREE.Mesh(new THREE.BoxGeometry(totalDeckW - 0.3, 6.2, totalDeckD - 0.3), stoneFacadeMat)
  buildingPod.position.set(deckCenterX, -3.28, deckCenterZ)
  buildingPod.receiveShadow = true
  world.add(buildingPod)

  // 楼体水平挑檐线脚
  const cornice = new THREE.Mesh(new THREE.BoxGeometry(totalDeckW + 0.22, 0.26, totalDeckD + 0.22), stoneTrimMat)
  cornice.position.set(deckCenterX, -0.15, deckCenterZ)
  cornice.receiveShadow = true
  world.add(cornice)

  // 8. 环绕书房的法式洞石观景露台地面
  const terraceFloor = new THREE.Mesh(
    new THREE.BoxGeometry(totalDeckW, 0.14, totalDeckD),
    new THREE.MeshStandardMaterial({ map: createTerraceStoneTexture(), roughness: 0.72 })
  )
  terraceFloor.position.set(deckCenterX, -0.05, deckCenterZ)
  terraceFloor.receiveShadow = true
  world.add(terraceFloor)

  // 9. 露台法式石柱 + 锻铁栏杆 + 黄铜扶手（沿左边缘、后边缘与前左边缘）
  const balustradeGroup = new THREE.Group()
  const leftEdgeX = -halfW - terraceLeftExt - 0.15
  const backEdgeZ = -halfD - terraceBackExt - 0.15
  const frontEdgeZ = halfD + 0.22
  const rightEdgeX = halfW + 0.22

  const barGeometry = new THREE.CylinderGeometry(0.014, 0.014, 0.86, 8)

  const addRailingSegment = (x1, z1, x2, z2) => {
    const len = Math.hypot(x2 - x1, z2 - z1)
    const angle = Math.atan2(x2 - x1, z2 - z1)
    const seg = new THREE.Group()
    seg.position.set((x1 + x2) / 2, 0.02, (z1 + z2) / 2)
    seg.rotation.y = angle

    // 底部石墩条
    const curb = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.18, len), stoneTrimMat)
    curb.position.y = 0.09
    curb.castShadow = true
    seg.add(curb)

    // 顶部黄铜圆扶手
    const topRail = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.06, len), brassMat)
    topRail.position.y = 1.02
    topRail.castShadow = true
    seg.add(topRail)

    // 中间细栏杆立柱
    const count = Math.max(2, Math.floor(len / 0.34))
    const bars = new THREE.InstancedMesh(barGeometry, wroughtIronMat, count + 1)
    const barTransform = new THREE.Matrix4()
    for (let i = 0; i <= count; i++) {
      barTransform.makeTranslation(0, 0.58, -len / 2 + (i / count) * len)
      bars.setMatrixAt(i, barTransform)
    }
    seg.add(bars)
    balustradeGroup.add(seg)
  }

  // 四角与转角石柱墩
  const pillarPositions = [
    [leftEdgeX, frontEdgeZ],
    [leftEdgeX, -halfD * 0.15],
    [leftEdgeX, backEdgeZ],
    [-halfW * 0.1, backEdgeZ],
    [rightEdgeX, backEdgeZ],
  ]
  pillarPositions.forEach(([px, pz]) => {
    const p = new THREE.Mesh(new THREE.BoxGeometry(0.28, 1.12, 0.28), stoneTrimMat)
    p.position.set(px, 0.56, pz)
    p.castShadow = true
    p.receiveShadow = true
    balustradeGroup.add(p)
    const cap = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.08, 0.34), stoneTrimMat)
    cap.position.set(px, 1.14, pz)
    balustradeGroup.add(cap)
  })

  addRailingSegment(leftEdgeX, frontEdgeZ, leftEdgeX, backEdgeZ)
  addRailingSegment(leftEdgeX, backEdgeZ, rightEdgeX, backEdgeZ)
  addRailingSegment(leftEdgeX, frontEdgeZ, -halfW - 0.12, frontEdgeZ)
  batchSurfaces(balustradeGroup)
  world.add(balustradeGroup)

  // 10. 露台浪漫小景：法式咖啡圆桌、铁艺双椅、发光风灯、两盆地中海丝柏/橄榄树、暖光串灯
  const terraceProps = new THREE.Group()

  // 露台咖啡小圆桌（左窗外黄金位置，透过拱窗正好看见！）
  const bistroX = -halfW - 1.65
  const bistroZ = 0.2
  const bistroTop = new THREE.Mesh(
    new THREE.CylinderGeometry(0.56, 0.56, 0.045, 28),
    new THREE.MeshStandardMaterial({ color: 0xf5f0e8, roughness: 0.35 })
  )
  bistroTop.position.set(bistroX, 0.78, bistroZ)
  bistroTop.castShadow = true
  bistroTop.receiveShadow = true
  terraceProps.add(bistroTop)

  const bistroRim = new THREE.Mesh(new THREE.TorusGeometry(0.56, 0.015, 10, 32), brassMat)
  bistroRim.rotation.x = Math.PI / 2
  bistroRim.position.set(bistroX, 0.78, bistroZ)
  terraceProps.add(bistroRim)

  const bistroStem = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.04, 0.76, 12), wroughtIronMat)
  bistroStem.position.set(bistroX, 0.38, bistroZ)
  terraceProps.add(bistroStem)
  const bistroFoot = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.28, 0.04, 18), wroughtIronMat)
  bistroFoot.position.set(bistroX, 0.04, bistroZ)
  terraceProps.add(bistroFoot)

  // 桌面暖黄玻璃风灯（散发柔和户外烛光）
  const lanternGlass = new THREE.Mesh(
    new THREE.CylinderGeometry(0.085, 0.075, 0.2, 16),
    new THREE.MeshStandardMaterial({
      color: 0xffe8c2,
      emissive: 0xffaa4c,
      emissiveIntensity: 1.8,
      transparent: true,
      opacity: 0.9,
    })
  )
  lanternGlass.position.set(bistroX, 0.92, bistroZ)
  terraceProps.add(lanternGlass)
  const lanternCap = new THREE.Mesh(new THREE.ConeGeometry(0.11, 0.08, 16), brassMat)
  lanternCap.position.set(bistroX, 1.06, bistroZ)
  terraceProps.add(lanternCap)

  const terraceLanternLight = new THREE.PointLight(0xffb56b, 2.4, 7.5, 1.6)
  terraceLanternLight.position.set(bistroX, 1.15, bistroZ)
  world.add(terraceLanternLight)

  // 两把法式细腿铁艺椅
  // Glazed cup and sandstone saucer beside the storm lantern.
  const china = new THREE.MeshStandardMaterial({color: 0xa7d0c0, roughness: .31})
  const cup = new THREE.Group()
  cup.position.set(bistroX - .249, .803, bistroZ + .122)
  cup.add(new THREE.Mesh(turned([[0,0],[.117,0],[.151,.022],[.15,.028],[.102,.019],[0,.019]]), china))
  cup.add(new THREE.Mesh(turned([[0,.019],[.055,.019],[.077,.05],[.094,.135],
    [.09,.146],[.08,.14],[.067,.075],[0,.048]]), china))
  const handle = new THREE.Mesh(new THREE.TorusGeometry(.047,.01,6,18), china)
  handle.position.set(.095,.085,0)
  const coffee = new THREE.Mesh(new THREE.CylinderGeometry(.079,.078,.008,24),
    new THREE.MeshStandardMaterial({color:0x5a3329,roughness:.25}))
  coffee.position.y = .129
  cup.add(handle,coffee)
  terraceProps.add(cup)
  const buildBistroChair = (cx, cz, rotY) => {
    const c = new THREE.Group()
    c.position.set(cx, 0.02, cz)
    c.rotation.y = rotY
    const seat = new THREE.Mesh(
      turned([[0,-.019],[.206,-.019],[.24,-.011],[.24,.013],[.221,.032],[.18,.04],[0,.043]]),
      new THREE.MeshStandardMaterial({ color: 0xe9dfd2, roughness: 0.75 })
    )
    seat.position.y = 0.46
    seat.castShadow = true
    c.add(seat)
    ;[
      [-0.16, -0.16],
      [0.16, -0.16],
      [-0.16, 0.16],
      [0.16, 0.16],
    ].forEach(([lx, lz]) => {
      const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.012, 0.46, 8), wroughtIronMat)
      leg.position.set(lx, 0.23, lz)
      c.add(leg)
    })
    const back = new THREE.Mesh(new THREE.TorusGeometry(0.22, 0.016, 8, 22, Math.PI), wroughtIronMat)
    back.position.set(0, 0.68, -0.2)
    c.add(back)
    // Continue the hoop into the two rear feet. A centred fan carries the load.
    for (const x of [-.22, -.131, 0, .131, .22]) {
      const point = new THREE.Vector3(x, .68 + Math.sqrt(.22 ** 2 - x ** 2), -.20)
      const foot = new THREE.Vector3(.72 * x, .46, -.16)
      const stem = new THREE.Mesh(new THREE.CylinderGeometry(.012,.014,point.distanceTo(foot),8), wroughtIronMat)
      stem.position.lerpVectors(point, foot, .5)
      stem.quaternion.setFromUnitVectors(new THREE.Vector3(0,1,0), point.clone().sub(foot).normalize())
      const cap = new THREE.Mesh(new THREE.SphereGeometry(.023,9,6), brassMat)
      cap.position.copy(point)
      c.add(stem, cap)
    }
    const ring = new THREE.Mesh(new THREE.TorusGeometry(.232, .012, 6, 32), wroughtIronMat)
    ring.rotation.x = Math.PI / 2
    ring.position.y = .443
    c.add(ring)
    batchPaint(c)
    return c
  }
  terraceProps.add(buildBistroChair(bistroX - 0.15, bistroZ + 0.85, Math.PI - 0.25))
  terraceProps.add(buildBistroChair(bistroX + 0.1, bistroZ - 0.85, 0.35))

  // 露台陶土花盆 + 雕塑性地中海橄榄树 & 灌木
  const buildOutdoorTree = (tx, tz, heightScale = 1.0) => {
    const tree = new THREE.Group()
    tree.position.set(tx, 0.02, tz)

    const pot = new THREE.Mesh(
      turned([[0,-.23],[.226,-.23],[.232,-.19],[.224,-.16],[.262,-.13],[.31,.155],
        [.34,.166],[.34,.23],[.324,.25],[.296,.25],[.285,.23],[.28,.146]]),
      new THREE.MeshStandardMaterial({ color: 0xc28567, roughness: 0.78 })
    )
    pot.position.y = 0.23
    pot.castShadow = true
    tree.add(pot)

    const soil = new THREE.Mesh(
      new THREE.CylinderGeometry(0.29, 0.29, 0.04, 16),
      new THREE.MeshStandardMaterial({ color: 0x3b2c22, roughness: 0.95 })
    )
    soil.position.y = 0.45
    tree.add(soil)

    const trunk = new THREE.Mesh(
      new THREE.CylinderGeometry(0.038, 0.06, 1.35 * heightScale, 10),
      new THREE.MeshStandardMaterial({ color: 0x5c4636, roughness: 0.85 })
    )
    trunk.position.y = 0.45 + 0.65 * heightScale
    trunk.rotation.z = 0.05
    trunk.castShadow = true
    tree.add(trunk)

    const leafMat1 = new THREE.MeshStandardMaterial({ color: 0x526b54, roughness: 0.72 })
    const leafMat2 = new THREE.MeshStandardMaterial({ color: 0x6c8468, roughness: 0.7 })
    const clusters = [
      [0, 1.72, 0, 0.46],
      [-0.28, 1.48, 0.22, 0.35],
      [0.3, 1.54, -0.18, 0.36],
      [0.14, 1.98, 0.14, 0.32],
      [-0.2, 1.85, -0.22, 0.3],
    ]
    clusters.forEach(([lx, ly, lz, r], idx) => {
      const puff = new THREE.Mesh(new THREE.DodecahedronGeometry(r * heightScale, 1), idx % 2 === 0 ? leafMat1 : leafMat2)
      puff.position.set(lx * heightScale, ly * heightScale, lz * heightScale)
      const from = new THREE.Vector3(0, 1.155 * heightScale, 0)
      const branch = new THREE.Mesh(new THREE.CylinderGeometry(.017,.028,puff.position.distanceTo(from),7), trunk.material)
      branch.position.lerpVectors(from, puff.position, .5)
      branch.quaternion.setFromUnitVectors(new THREE.Vector3(0,1,0),puff.position.clone().sub(from).normalize())
      tree.add(branch)
      puff.castShadow = true
      puff.scale.set(1, .82, .84)
      tree.add(puff)
      for (let i = 0; i < 9; i++) {
        const a = i * 2.4 + idx * .7
        const blade = new THREE.Mesh(new THREE.IcosahedronGeometry(1), i % 2 ? leafMat1 : leafMat2)
        blade.scale.set(.087,.179,.045).multiplyScalar(heightScale)
        blade.position.copy(puff.position).addScaledVector(new THREE.Vector3(Math.cos(a),
          .21 + .38 * Math.sin(i), Math.sin(a)), r * .88 * heightScale)
        blade.rotation.set(.2, -a, -.997, 'YXZ')
        tree.add(blade)
      }
    })
    batchPaint(tree)
    return tree
  }

  terraceProps.add(buildOutdoorTree(-halfW - 2.35, -halfD - 1.75, 1.2))
  terraceProps.add(buildOutdoorTree(-halfW - 2.35, halfD - 0.55, 0.95))
  terraceProps.add(buildOutdoorTree(halfW - 0.7, -halfD - 1.9, 1.15))
  terraceProps.add(buildOutdoorTree(-0.8, -halfD - 1.9, 0.9))

  // 露台栏杆暖光星点串灯
  const fairyBulbMat = new THREE.MeshStandardMaterial({
    color: 0xfff0d0,
    emissive: 0xffbe70,
    emissiveIntensity: 2.0,
  })
  const bulbGeo = new THREE.SphereGeometry(0.042, 10, 10)
  for (let i = 0; i < 14; i++) {
    const z = frontEdgeZ - 0.5 - (i / 13) * (frontEdgeZ - backEdgeZ - 1.0)
    const sag = Math.sin((i % 5) / 4 * Math.PI) * 0.14
    const bulb = new THREE.Mesh(bulbGeo, fairyBulbMat)
    bulb.position.set(leftEdgeX + 0.06, 0.96 - sag, z)
    terraceProps.add(bulb)
  }
  for (let i = 0; i < 12; i++) {
    const x = leftEdgeX + 0.5 + (i / 11) * (rightEdgeX - leftEdgeX - 1.0)
    const sag = Math.sin((i % 5) / 4 * Math.PI) * 0.14
    const bulb = new THREE.Mesh(bulbGeo, fairyBulbMat)
    bulb.position.set(x, 0.96 - sag, backEdgeZ + 0.06)
    terraceProps.add(bulb)
  }

  addPaperShadows(terraceProps, [
    [bistroX,.009,bistroZ,.78,.7,.48],
    [bistroX-.15,.009,bistroZ+.85,.395,.369,.37],
    [bistroX+.1,.009,bistroZ-.85,.395,.369,.37],
    [-halfW-2.35,.009,-halfD-1.75,.43,.4,.44],
    [-halfW-2.35,.009,halfD-.55,.43,.4,.44],
  ])
  batchSurfaces(terraceProps)
  world.add(terraceProps)
  // The terrace belongs to the cottage. Only its distant city panorama
  // and tall foundation are exclusive to the close-up.
  const deck = new THREE.Group()
  deck.add(cornice,terraceFloor,balustradeGroup,terraceProps,terraceLanternLight)
  const terraceHit = new THREE.Mesh(new THREE.BoxGeometry(3.1,2.2,6.2),new THREE.MeshBasicMaterial({visible:false}))
  terraceHit.position.set(-halfW-1.7,1,-1.9)
  terraceHit.userData.houseTarget='terrace'
  deck.add(terraceHit)
  scene.add(deck)

  // 昼夜过渡色彩调色板
  const nightTop = new THREE.Color(0x0b1026)
  const nightMid = new THREE.Color(0x1b1e3d)
  const nightHor = new THREE.Color(0x3a2d4b)
  const nightGlow = new THREE.Color(0xdba77a)

  const dawnTop = new THREE.Color(0x6c8cb8)
  const dawnMid = new THREE.Color(0xd7b6b2)
  const dawnHor = new THREE.Color(0xf7e1cc)
  const dawnGlow = new THREE.Color(0xffe7bd)

  const nightGround = new THREE.Color(0x161726)
  const dawnGround = new THREE.Color(0x9b8f8c)
  const nightCloud = new THREE.Color(0x35324e)
  const dawnCloud = new THREE.Color(0xf5dfd4)
  const nightBldg = new THREE.Color(0x282738)
  const dawnBldg = new THREE.Color(0xa6958e)
  const nightHill = new THREE.Color(0x1a1c30)
  const dawnHill = new THREE.Color(0x8c7f88)

  const marineNight = new THREE.Color(0x52627c)
  const marineDay = new THREE.Color(0xacc4d0)
  const marine = new THREE.Color()
  return {
    terraceHit,
    setVisible(visible, overview=false) {
      world.visible=visible
      deck.visible=visible || overview
      deck.position.y=visible ? 0 : -.13
      terraceLanternLight.visible=visible
    },
    update(t, blend, cover = 0) {
      // 1. 360° 天空穹顶昼夜平滑渐变
      skyUniforms.uTopColor.value.lerpColors(nightTop, dawnTop, blend)
      skyUniforms.uMidColor.value.lerpColors(nightMid, dawnMid, blend)
      skyUniforms.uHorizonColor.value.lerpColors(nightHor, dawnHor, blend)
      skyUniforms.uGlowColor.value.lerpColors(nightGlow, dawnGlow, blend)

      marine.lerpColors(marineNight, marineDay, blend)
      skyUniforms.uTopColor.value.lerp(marine, cover * .53)
      skyUniforms.uMidColor.value.lerp(marine, cover * .58)
      skyUniforms.uHorizonColor.value.lerp(marine, cover * .44)
      skyUniforms.uGlowColor.value.multiplyScalar(1 - cover * .82)
      celestialGroup.visible = cover < .65
      cloudsGroup.scale.setScalar(1 - cover * .13)

      // 2. 繁星在夜晚轻闪，天亮渐隐
      starMat.opacity = Math.max(0, (1 - blend * 1.15) * (0.72 + Math.sin(t * 1.8) * 0.14)) * (1 - cover)
      stars.rotation.y = t * 0.006

      // 3. 明月/晨日缓缓升降并柔和呼吸
      celestialGroup.position.y = 11.8 + blend * 3.8
      moonHalo.scale.setScalar(1 + Math.sin(t * 1.2) * 0.04)
      moonHaloMat.opacity = 0.2 + blend * 0.15

      // 4. 云朵缓慢飘浮 & 染上晨曦霞光
      cloudsGroup.rotation.y = t * 0.008
      cloudMat.color.lerpColors(nightCloud, dawnCloud, blend)
      cloudMat.emissiveIntensity = 0.25 - blend * 0.12

      // 5. 远景建筑、山丘与万家灯火随昼夜呼应
      groundMat.color.lerpColors(nightGround, dawnGround, blend)
      bldgWallMat.color.lerpColors(nightBldg, dawnBldg, blend)
      hillMat.color.lerpColors(nightHill, dawnHill, blend)
      litWinMat.emissiveIntensity = Math.max(0.12, (1 - blend * 0.78) * (1.45 + Math.sin(t * 2.1) * 0.15))

      // 6. 露台风灯与串灯夜晚明亮温暖、白天柔和
      terraceLanternLight.intensity = 2.6 - blend * 1.35 + Math.sin(t * 5.2) * 0.1
      fairyBulbMat.emissiveIntensity = 2.1 - blend * 1.2
    },
  }
}

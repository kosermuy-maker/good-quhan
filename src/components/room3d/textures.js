import * as THREE from 'three'

// 1. 暖橡木真·人字拼花地板程序化纹理（带细腻木纹与柔和接缝）
export function createHerringboneWoodTexture() {
  const canvas = document.createElement('canvas')
  canvas.width = 512
  canvas.height = 512
  const ctx = canvas.getContext('2d')

  ctx.fillStyle = '#B99672'
  ctx.fillRect(0, 0, 512, 512)

  const cell = 64
  for (let gx = -2; gx < 10; gx++) {
    for (let gy = -2; gy < 10; gy++) {
      const isA = (gx + gy) % 2 === 0
      const x = gx * cell
      const y = gy * cell
      const seed = Math.sin(gx * 17.3 + gy * 31.7) * 0.5 + 0.5
      const shade = (seed - 0.5) * 20

      ctx.save()
      ctx.translate(x, y)
      ctx.fillStyle = `rgb(${Math.round(186 + shade)}, ${Math.round(149 + shade * 0.85)}, ${Math.round(113 + shade * 0.65)})`

      const w = isA ? cell * 2 - 2 : cell - 2
      const h = isA ? cell - 2 : cell * 2 - 2
      ctx.fillRect(1, 1, w, h)

      // 细腻木纹
      ctx.strokeStyle = 'rgba(104, 72, 44, 0.13)'
      ctx.lineWidth = 1
      const lines = 7
      for (let i = 0; i < lines; i++) {
        ctx.beginPath()
        if (isA) {
          const ly = 5 + (i / lines) * (h - 8)
          ctx.moveTo(2, ly)
          ctx.bezierCurveTo(w * 0.35, ly + 2.5, w * 0.65, ly - 2.5, w - 2, ly)
        } else {
          const lx = 5 + (i / lines) * (w - 8)
          ctx.moveTo(lx, 2)
          ctx.bezierCurveTo(lx + 2.5, h * 0.35, lx - 2.5, h * 0.65, lx, h - 2)
        }
        ctx.stroke()
      }

      // 微暗倒角缝
      ctx.strokeStyle = 'rgba(72, 48, 28, 0.22)'
      ctx.lineWidth = 1.2
      ctx.strokeRect(1, 1, w, h)
      ctx.restore()
    }
  }

  const tex = new THREE.CanvasTexture(canvas)
  tex.wrapS = THREE.RepeatWrapping
  tex.wrapT = THREE.RepeatWrapping
  tex.repeat.set(3.2, 2.8)
  tex.colorSpace = THREE.SRGBColorSpace
  return tex
}

// 2. 卡拉卡塔白金纹理大理石（用于展柜台面、窗台、边几）
export function createCalacattaMarbleTexture() {
  const canvas = document.createElement('canvas')
  canvas.width = 512
  canvas.height = 512
  const ctx = canvas.getContext('2d')

  const grad = ctx.createLinearGradient(0, 0, 512, 512)
  grad.addColorStop(0, '#FAF8F4')
  grad.addColorStop(0.5, '#F4EFE8')
  grad.addColorStop(1, '#F9F6F0')
  ctx.fillStyle = grad
  ctx.fillRect(0, 0, 512, 512)

  // 柔和浅灰金脉络
  const veins = [
    { color: 'rgba(176, 162, 146, 0.22)', width: 3.5, count: 6 },
    { color: 'rgba(198, 162, 114, 0.18)', width: 1.8, count: 8 },
    { color: 'rgba(140, 132, 125, 0.14)', width: 1.0, count: 10 },
  ]
  veins.forEach((v, vi) => {
    ctx.strokeStyle = v.color
    ctx.lineWidth = v.width
    for (let i = 0; i < v.count; i++) {
      ctx.beginPath()
      let x = ((i * 89 + vi * 43) % 512) - 60
      let y = 0
      ctx.moveTo(x, y)
      for (let step = 1; step <= 8; step++) {
        x += Math.sin(step * 1.3 + i * 2.1 + vi) * 38 + 14
        y = step * 68
        ctx.lineTo(x, y)
      }
      ctx.stroke()
    }
  })

  const tex = new THREE.CanvasTexture(canvas)
  tex.wrapS = THREE.RepeatWrapping
  tex.wrapT = THREE.RepeatWrapping
  tex.colorSpace = THREE.SRGBColorSpace
  return tex
}

// 3. 奶油编织羊绒地毯纹理
export function createRugTexture() {
  const canvas = document.createElement('canvas')
  canvas.width = 512
  canvas.height = 512
  const ctx = canvas.getContext('2d')

  ctx.fillStyle = '#F2ECE2'
  ctx.fillRect(0, 0, 512, 512)

  // 细腻经纬编织感
  for (let y = 0; y < 512; y += 4) {
    ctx.fillStyle = y % 8 === 0 ? 'rgba(180, 165, 148, 0.09)' : 'rgba(255, 255, 255, 0.12)'
    ctx.fillRect(0, y, 512, 2)
  }
  for (let x = 0; x < 512; x += 6) {
    ctx.fillStyle = 'rgba(170, 154, 136, 0.06)'
    ctx.fillRect(x, 0, 2, 512)
  }

  // 法式双层回字纹细金边
  ctx.strokeStyle = 'rgba(182, 148, 108, 0.36)'
  ctx.lineWidth = 4
  ctx.strokeRect(24, 24, 464, 464)
  ctx.strokeStyle = 'rgba(182, 148, 108, 0.22)'
  ctx.lineWidth = 1.5
  ctx.strokeRect(38, 38, 436, 436)

  // 极简几何菱形暗纹
  ctx.strokeStyle = 'rgba(175, 158, 138, 0.16)'
  ctx.lineWidth = 1.5
  for (let gx = 96; gx <= 416; gx += 80) {
    for (let gy = 96; gy <= 416; gy += 80) {
      ctx.beginPath()
      ctx.moveTo(gx, gy - 26)
      ctx.lineTo(gx + 26, gy)
      ctx.lineTo(gx, gy + 26)
      ctx.lineTo(gx - 26, gy)
      ctx.closePath()
      ctx.stroke()
    }
  }

  const tex = new THREE.CanvasTexture(canvas)
  tex.colorSpace = THREE.SRGBColorSpace
  return tex
}

// 4. 室外露台法式洞石拼砖纹理
export function createTerraceStoneTexture() {
  const canvas = document.createElement('canvas')
  canvas.width = 512
  canvas.height = 512
  const ctx = canvas.getContext('2d')

  ctx.fillStyle = '#D9D0C3'
  ctx.fillRect(0, 0, 512, 512)

  const tile = 128
  for (let r = 0; r < 4; r++) {
    for (let c = 0; c < 4; c++) {
      const x = c * tile
      const y = r * tile
      const v = Math.sin(r * 19 + c * 11) * 8
      ctx.fillStyle = `rgb(${216 + v}, ${207 + v}, ${194 + v})`
      ctx.fillRect(x + 2, y + 2, tile - 4, tile - 4)

      // 细微石材孔隙斑点
      for (let s = 0; s < 18; s++) {
        const sx = x + 6 + ((s * 37 + r * 13) % (tile - 12))
        const sy = y + 6 + ((s * 53 + c * 29) % (tile - 12))
        ctx.fillStyle = s % 2 === 0 ? 'rgba(130, 118, 104, 0.12)' : 'rgba(255, 250, 244, 0.15)'
        ctx.fillRect(sx, sy, 3, 2)
      }

      ctx.strokeStyle = 'rgba(110, 100, 88, 0.28)'
      ctx.lineWidth = 2
      ctx.strokeRect(x + 1, y + 1, tile - 2, tile - 2)
    }
  }

  const tex = new THREE.CanvasTexture(canvas)
  tex.wrapS = THREE.RepeatWrapping
  tex.wrapT = THREE.RepeatWrapping
  tex.repeat.set(3.5, 3.5)
  tex.colorSpace = THREE.SRGBColorSpace
  return tex
}

// 5. 高定极简艺术挂画纹理
export function createPaintingTexture(variant = 'arch') {
  const canvas = document.createElement('canvas')
  canvas.width = 384
  canvas.height = 480
  const ctx = canvas.getContext('2d')

  ctx.fillStyle = '#F6F1E9'
  ctx.fillRect(0, 0, 384, 480)

  // 纸面微妙颗粒
  for (let i = 0; i < 600; i++) {
    ctx.fillStyle = i % 2 === 0 ? 'rgba(140, 125, 110, 0.04)' : 'rgba(255, 255, 255, 0.06)'
    ctx.fillRect((i * 73) % 384, (i * 131) % 480, 2, 2)
  }

  if (variant === 'arch') {
    // 抽象暖陶拱门与香槟日轮
    ctx.fillStyle = '#E8DDD0'
    ctx.beginPath()
    ctx.arc(192, 210, 112, Math.PI, 0)
    ctx.lineTo(304, 400)
    ctx.lineTo(80, 400)
    ctx.closePath()
    ctx.fill()

    ctx.fillStyle = '#C98A7B'
    ctx.beginPath()
    ctx.arc(215, 178, 56, 0, Math.PI * 2)
    ctx.fill()

    ctx.strokeStyle = '#332C28'
    ctx.lineWidth = 2.5
    ctx.beginPath()
    ctx.moveTo(118, 375)
    ctx.bezierCurveTo(148, 285, 232, 265, 268, 172)
    ctx.stroke()

    ctx.strokeStyle = '#C69C6D'
    ctx.lineWidth = 2
    ctx.beginPath()
    ctx.arc(192, 225, 134, Math.PI * 1.08, Math.PI * 1.92)
    ctx.stroke()
  } else {
    // 极简植物枝叶线条水墨画
    ctx.fillStyle = '#EFE7DC'
    ctx.fillRect(36, 40, 312, 400)

    ctx.strokeStyle = '#2B2623'
    ctx.lineWidth = 2.6
    ctx.beginPath()
    ctx.moveTo(192, 410)
    ctx.quadraticCurveTo(175, 290, 205, 115)
    ctx.stroke()

    const leaves = [
      [188, 330, -45, -24, 24],
      [190, 285, 42, -26, 26],
      [192, 240, -48, -28, 25],
      [197, 195, 44, -22, 22],
      [201, 152, -32, -20, 18],
    ]
    leaves.forEach(([x, y, dx, dy, r]) => {
      ctx.fillStyle = 'rgba(104, 122, 98, 0.72)'
      ctx.beginPath()
      ctx.ellipse(x + dx * 0.55, y + dy * 0.55, r, r * 0.45, Math.atan2(dy, dx), 0, Math.PI * 2)
      ctx.fill()
    })
  }

  const tex = new THREE.CanvasTexture(canvas)
  tex.colorSpace = THREE.SRGBColorSpace
  return tex
}

// 6. 笔记本电脑柔和手账屏幕纹理
export function createLaptopScreenTexture() {
  const canvas = document.createElement('canvas')
  canvas.width = 512
  canvas.height = 320
  const ctx = canvas.getContext('2d')

  const bg = ctx.createLinearGradient(0, 0, 512, 320)
  bg.addColorStop(0, '#241F2B')
  bg.addColorStop(1, '#18151F')
  ctx.fillStyle = bg
  ctx.fillRect(0, 0, 512, 320)

  // 柔和发光卡片 UI
  ctx.fillStyle = 'rgba(246, 239, 229, 0.08)'
  ctx.fillRect(28, 28, 190, 264)
  ctx.fillRect(236, 28, 248, 145)
  ctx.fillRect(236, 190, 248, 102)

  ctx.fillStyle = '#D6B07B'
  ctx.fillRect(46, 52, 86, 8)
  ctx.fillStyle = 'rgba(255, 246, 235, 0.45)'
  for (let i = 0; i < 6; i++) {
    ctx.fillRect(46, 82 + i * 28, 130 - (i % 3) * 22, 6)
  }

  // 右侧进度圆环装饰
  ctx.strokeStyle = '#C69C6D'
  ctx.lineWidth = 6
  ctx.beginPath()
  ctx.arc(360, 102, 42, -Math.PI / 2, Math.PI * 0.85)
  ctx.stroke()

  ctx.fillStyle = 'rgba(232, 200, 168, 0.55)'
  ctx.fillRect(262, 220, 170, 8)
  ctx.fillStyle = 'rgba(255, 255, 255, 0.25)'
  ctx.fillRect(262, 244, 128, 6)

  const tex = new THREE.CanvasTexture(canvas)
  tex.colorSpace = THREE.SRGBColorSpace
  return tex
}

export function createVisitScreenTexture(waving) {
  const canvas = document.createElement('canvas')
  canvas.width = 512
  canvas.height = 320
  const ctx = canvas.getContext('2d')
  const bg = ctx.createRadialGradient(256, 124, 35, 256, 160, 310)
  bg.addColorStop(0, '#ffe6b1')
  bg.addColorStop(1, '#c47e61')
  ctx.fillStyle = bg
  ctx.fillRect(0, 0, 512, 320)
  ctx.fillStyle = '#fff5da'
  ctx.beginPath()
  ctx.roundRect(28, 35, 456, 250, 24)
  ctx.fill()
  ctx.fillStyle = '#9b4b43'
  ctx.font = '52px serif'
  ctx.textAlign = 'center'
  ctx.fillText(waving ? '✦' : '♥', 256, 122)
  ctx.fillStyle = '#593328'
  ctx.font = 'bold 52px "Microsoft YaHei", sans-serif'
  ctx.fillText(waving ? '嗨，我来啦' : '他来看你了', 256, 190)
  ctx.fillStyle = '#825440'
  ctx.font = '26px "Microsoft YaHei", sans-serif'
  ctx.fillText(waving ? '隔着书桌和你打招呼' : '此刻正在书房里', 256, 241)
  const texture = new THREE.CanvasTexture(canvas)
  texture.colorSpace = THREE.SRGBColorSpace
  return texture
}

// 7. 吧唧徽章卡面纹理（星芒玫瑰金全息质感）
export function createBajiArtTexture() {
  const canvas = document.createElement('canvas')
  canvas.width = 256
  canvas.height = 256
  const ctx = canvas.getContext('2d')

  const grad = ctx.createRadialGradient(105, 95, 16, 128, 128, 128)
  grad.addColorStop(0, '#FFF8FA')
  grad.addColorStop(0.45, '#F2CFD9')
  grad.addColorStop(0.85, '#C88999')
  grad.addColorStop(1, '#7D4E5E')
  ctx.fillStyle = grad
  ctx.fillRect(0, 0, 256, 256)

  // 精致金环
  ctx.strokeStyle = '#F7E1B5'
  ctx.lineWidth = 4
  ctx.beginPath()
  ctx.arc(128, 128, 104, 0, Math.PI * 2)
  ctx.stroke()

  ctx.strokeStyle = 'rgba(255, 245, 224, 0.55)'
  ctx.lineWidth = 1.5
  ctx.setLineDash([5, 5])
  ctx.beginPath()
  ctx.arc(128, 128, 90, 0, Math.PI * 2)
  ctx.stroke()
  ctx.setLineDash([])

  // 中央星芒与新月
  ctx.fillStyle = '#FFFDF8'
  ctx.beginPath()
  ctx.arc(128, 128, 34, 0, Math.PI * 2)
  ctx.fill()
  ctx.fillStyle = '#DCA1B0'
  ctx.beginPath()
  ctx.arc(140, 120, 28, 0, Math.PI * 2)
  ctx.fill()

  // 四角星
  const drawStar = (cx, cy, r) => {
    ctx.fillStyle = '#FFF8E8'
    ctx.beginPath()
    ctx.moveTo(cx, cy - r)
    ctx.quadraticCurveTo(cx, cy, cx + r, cy)
    ctx.quadraticCurveTo(cx, cy, cx, cy + r)
    ctx.quadraticCurveTo(cx, cy, cx - r, cy)
    ctx.quadraticCurveTo(cx, cy, cx, cy - r)
    ctx.fill()
  }
  drawStar(150, 96, 18)
  drawStar(90, 165, 11)
  drawStar(176, 152, 9)

  const tex = new THREE.CanvasTexture(canvas)
  tex.colorSpace = THREE.SRGBColorSpace
  return tex
}

export function createMilkTeaSleeveTexture() {
  const canvas = document.createElement('canvas')
  canvas.width = 512
  canvas.height = 128
  const ctx = canvas.getContext('2d')

  ctx.fillStyle = '#ecd8b8'
  ctx.fillRect(0, 0, 512, 128)
  ctx.fillStyle = '#8c61402a'
  for (let x = 0; x < 512; x += 4) ctx.fillRect(x, 0, 1, 128)

  ctx.fillStyle = '#9c6b39'
  ctx.fillRect(0, 12, 512, 2)
  ctx.fillRect(0, 114, 512, 2)
  ctx.textAlign = 'center'

  for (const x of [128, 384]) {
    ctx.strokeStyle = '#b17a47'
    ctx.lineWidth = 2
    ctx.beginPath()
    ctx.ellipse(x, 64, 78, 37, 0, 0, Math.PI * 2)
    ctx.stroke()
    ctx.fillStyle = '#694326'
    ctx.font = 'bold 27px Georgia'
    ctx.fillText('QUHAN', x, 65)
    ctx.font = '12px Georgia'
    ctx.fillText('M I L K  T E A', x, 83)
  }

  const texture = new THREE.CanvasTexture(canvas)
  texture.colorSpace = THREE.SRGBColorSpace
  return texture
}

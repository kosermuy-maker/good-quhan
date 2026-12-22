import * as T from 'three'

// A shared fictional sky. Four-hour watch changes at Beijing 00/04/08/12/16/20,
// independent of device timezone, account, location services or network access.
export const WEATHER = {
  sun: { name: '晴天', cover: 0, fog: .014, sea: 0xffffff },
  cloud: { name: '多云', cover: .42, fog: .015, sea: 0xe2ebf5 },
  mist: { name: '海雾', cover: .73, fog: .021, sea: 0xd7e7ee },
  rain: { name: '小雨', cover: .83, fog: .017, sea: 0xb4d1df },
  snow: { name: '飘雪', cover: .53, fog: .016, sea: 0xe1edff },
}
const kinds = Object.keys(WEATHER)
const watch = 4 * 3600 * 1000

export function coastWeatherAt(ms = Date.now()) {
  const slot = Math.floor((ms + 8 * 3600 * 1000) / watch)
  const round = Math.floor(slot / 5)
  // Each group visits all five skies; change the order between groups.
  const hash = Math.imul(round ^ (round >>> 16), 0x45d9f3b) >>> 0
  return kinds[(hash % 5 + (1 + ((hash >>> 9) % 4)) * ((slot % 5 + 5) % 5)) % 5]
}

function snowTexture() {
  const size = 16, data = new Uint8Array(size * size * 4)
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    const r = Math.hypot((x + .5) / 8 - 1, (y + .5) / 8 - 1)
    const i = (x + y * size) * 4
    data[i] = data[i + 1] = data[i + 2] = 255
    data[i + 3] = Math.round(255 * T.MathUtils.clamp((1 - r) * 2.4, 0, 1))
  }
  const tex = new T.DataTexture(data, size, size)
  tex.magFilter = tex.minFilter = T.LinearFilter
  tex.needsUpdate = true
  return tex
}

export function makeCoastWeather({ compact, width, depth, shore }) {
  const group = new T.Group()
  group.name = '灯塔气象台'
  const count = compact ? 118 : 206
  const hw = width / 2, hd = depth / 2
  let seed = 1337
  const random = () => (seed = (Math.imul(1664525, seed) + 1013904223) >>> 0) / 4294967296
  // A skirt around the front and right of the dollhouse; no particles are
  // spawned in the exposed rooms even when viewed through the missing wall.
  const seeds = Array.from({ length: count }, (_, i) => {
    const front = i % 3 === 0
    const x = front ? -hw + random() * (width + 5.6) : hw + .65 + random() * 5.32
    const z = front ? hd + .62 + random() * 1.87 : -hd + random() * (depth + 2.25)
    return [x, z, random(), .7 + random() * .6, random() * Math.PI * 2]
  })
  function positions(n) {
    const g = new T.BufferGeometry()
    g.setAttribute('position', new T.Float32BufferAttribute(new Float32Array(n * 3), 3).setUsage(T.DynamicDrawUsage))
    return g
  }
  const rain = new T.LineSegments(positions(2 * count), new T.LineBasicMaterial({
    color: 0xc9e6fa, transparent: true, opacity: .46, depthWrite: false, toneMapped: false,
  }))
  const snow = new T.Points(positions(count), new T.PointsMaterial({
    color: 0xfffcf4, map: snowTexture(), size: compact ? .105 : .082, transparent: true, opacity: .9, depthWrite: false, toneMapped: false,
  }))
  rain.frustumCulled = snow.frustumCulled = false
  const ripples = new T.InstancedMesh(new T.RingGeometry(.86, 1, 20),
    new T.MeshBasicMaterial({color: 0xe3fff8, transparent: true, opacity: .61, depthWrite: false, toneMapped: false}),
    compact ? 11 : 19)
  ripples.frustumCulled = false
  ripples.instanceMatrix.setUsage(T.DynamicDrawUsage)
  ripples.renderOrder = 2
  const ringSeeds = Array.from({length: ripples.count}, () => {
    const z = -hd + .4 + random() * (depth + 1.7)
    return [shore.coast(z) + .45 + random() * 1.40, z, random(), .56 + random() * .44]
  })
  group.add(rain, snow, ripples)
  const pose = new T.Object3D()
  const nightAir = new T.Color(0x909cb6), dayAir = new T.Color(0xc6d9de), air = new T.Color()
  let prevKind, previousStatic
  return {
    group,
    update(kind, zone, time, daylight, reduced, fog, sun, sky) {
      group.visible = Boolean(zone)
      if (!zone) {
        fog.density = .014
        previousStatic = undefined
        return
      }
      const profile = WEATHER[kind]
      // The island is framed from farther away on narrow screens. Protect
      // its contrast while still letting the distant coast sink into mist.
      fog.density = profile.fog - (compact && kind === 'mist' ? .004 : 0)
      air.lerpColors(nightAir, dayAir, daylight)
      fog.color.lerp(air, profile.cover * .78)
      sun.intensity *= 1 - profile.cover * .22
      sky.intensity += profile.cover * .14
      if (kind !== prevKind) {
        shore.water.material.color.setHex(profile.sea)
        shore.pavers.material.roughness = kind === 'rain' ? .30 : .83
        shore.pavers.material.color.setHex(kind === 'rain' ? 0xccd4de : kind === 'snow' ? 0xf0f6ff : 0xffffff)
        prevKind = kind
      }
      group.rotation.y = zone === 'shore' ? 0 : Math.PI
      group.position.y = zone === 'greenhouse' ? 4.46 : zone === 'terrace' ? 1.18 : 0
      const showRain = kind === 'rain'
      rain.visible = showRain && !reduced
      snow.visible = kind === 'snow' && !reduced
      ripples.visible = showRain && zone === 'shore'
      // Reduced motion: no moving precipitation. A few still ripples and
      // the sky/material palette continue to explain the selected weather.
      if (!rain.visible && !snow.visible && !ripples.visible) {
        previousStatic = undefined
        return
      }
      if (reduced && previousStatic === kind) return
      previousStatic = reduced ? kind : undefined
      const t = reduced ? 0 : time
      if (!reduced) {
        const attr = (showRain ? rain : snow).geometry.attributes.position
        seeds.forEach(([x, z, phase, speed, angle], i) => {
          const p = (phase + t * speed * (showRain ? .63 : .105)) % 1
          const ground = shore.sandY(x, z)
          const y = ground + (1 - p) * 6.0
          if (showRain) {
            const headX = x + (1 - p) * .34
            attr.setXYZ(i * 2, headX, y, z)
            attr.setXYZ(i * 2 + 1, headX + .017, y + .20 * speed, z)
          } else {
            attr.setXYZ(i, x + .16 * Math.sin(t * .83 + angle), y, z + .11 * Math.cos(t * .62 + angle))
          }
        })
        attr.needsUpdate = true
      }
      if (ripples.visible) {
        pose.rotation.set(-Math.PI / 2, 0, 0)
        ringSeeds.forEach(([x, z, phase, speed], i) => {
          const p = (phase + t * speed) % 1
          const s = p > .88 ? 0 : .034 + .18 * p
          pose.position.set(x, shore.tide + .034, z)
          pose.scale.set(s, s, s)
          pose.updateMatrix()
          ripples.setMatrixAt(i, pose.matrix)
        })
        ripples.instanceMatrix.needsUpdate = true
      }
    },
  }
}

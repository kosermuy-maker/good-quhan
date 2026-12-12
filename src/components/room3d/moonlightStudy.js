import * as THREE from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import { STUDY_STAIR } from '../../data/studyStair'

export const studyColors = {
  plaster: 0x9683ae,
  panel: 0xefd1ba,
  walnut: 0x985952,
  darkWood: 0x644e64,
  window: 0x20606a,
  cotton: 0xb5cfa7,
  curtain: 0xefe0cb,
  leaf: 0x51866b,
  leafTip: 0x83a880,
}

// The fairly large flecks read as painted fiber at room scale. Reuse the same
// texture at different densities to tie plaster, cloth and oak together.
export function createPaintedGrain() {
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = 128
  const ctx = canvas.getContext('2d')
  ctx.fillStyle = '#f9ede7'
  ctx.fillRect(0, 0, 128, 128)
  let sequence = 80172
  const random = () => {
    sequence = (1664525 * sequence + 1013904223) >>> 0
    return sequence / 4294967296
  }
  for (let i = 0; i < 1950; i++) {
    ctx.fillStyle = i % 2 ? '#96758429' : '#ffffff40'
    ctx.fillRect(random() * 128, random() * 128, .55 + random() * 2.4, .46 + random() * .64)
  }
  const texture = new THREE.CanvasTexture(canvas)
  texture.colorSpace = THREE.SRGBColorSpace
  texture.wrapS = texture.wrapT = THREE.RepeatWrapping
  texture.repeat.set(2.4, 1.75)
  return texture
}

export function createStudyModel(roomWidth, roomDepth, grain, connected) {
  const room = new THREE.Group()
  const colors = new Map()
  const painted = [STUDY_STAIR.wood, STUDY_STAIR.tread, 0xcfa4a7, 0x6e8f91, 0x8a8297]
  function material(color) {
    if (!colors.has(color)) colors.set(color, new THREE.MeshStandardMaterial({
      color, roughness: .86, map: painted.includes(color) ? grain : null,
    }))
    return colors.get(color)
  }

  function block(x, y, z, width, height, depth, color, bevel = 0) {
    const geo = bevel ? new RoundedBoxGeometry(width, height, depth, 2, bevel)
      : new THREE.BoxGeometry(width, height, depth)
    const mesh = new THREE.Mesh(geo, material(color))
    mesh.position.set(x, y, z)
    mesh.receiveShadow = true
    room.add(mesh)
    return mesh
  }

  function rail(from, to, width, color) {
    const start = new THREE.Vector3(...from)
    const difference = new THREE.Vector3(...to).sub(start)
    const middle = start.addScaledVector(difference, .5)
    const mesh = block(...middle, width, difference.length(), width, color)
    mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), difference.normalize())
  }

  // Painted cutaway plinth, brass band and oak cap match the floor above.
  block(0, -.405, 0, roomWidth + .45, .64, roomDepth + .48, 0x333453, .13)
  block(0, -.222, 0, roomWidth + .49, .102, roomDepth + .52, 0x7d718e, .037)
  block(0, -.144, 0, roomWidth + .44, .049, roomDepth + .45, STUDY_STAIR.trim, .018)
  block(0, -.098, 0, roomWidth + .34, .09, roomDepth + .36, 0x6f667d, .023)
  block(0, .01, roomDepth / 2 + .05, roomWidth + .25, .123, .11, STUDY_STAIR.tread, .024)
  block(roomWidth / 2 + .052, .011, 0, .115, .124, roomDepth + .15, STUDY_STAIR.tread, .024)

  if (!connected) {
    // The decorative flight shares the upstairs landing coordinates, direction
    // and palette. It has no input surface; the existing floor button navigates.
    const stair = STUDY_STAIR
    const top = .67
    for (let i = 0; i < stair.steps; i++) {
      const y = top - i * stair.rise
      const z = stair.landingZ + stair.run * i
      block(stair.centerX, y / 2, z, stair.width, y + .055, stair.run + .045, stair.wood, .02)
      block(stair.centerX, y + .035, z, stair.width + .05, .072, stair.run + .033, i % 2 ? stair.tread : stair.wood, .017)
      block(stair.centerX, y + .058, z + stair.run / 2, stair.width + .075, .046, .045, stair.trim, .01)
    }
    for (const offset of [-.65, .65]) {
      const x = stair.centerX + offset
      rail([x, top + .65, stair.landingZ - .08], [x, top + .65 - stair.rise * 5, stair.landingZ + stair.run * 5 + .14], .068, stair.rail)
      for (const i of [0, 2, 4, 5]) {
        const z = stair.landingZ + stair.run * i
        const y = top - stair.rise * i
        rail([x, y, z], [x, y + .65, z], .057, stair.rail)
      }
    }

  }

  const accentGlass = new THREE.MeshStandardMaterial({
    color: 0xffd29a, emissive: 0xffa46a, emissiveIntensity: .9, roughness: .63,
  })
  const sconces = [-3.25, 3.46].map((x) => {
    const z = -roomDepth / 2
    block(x, 2.88, z + .145, .18, .42, .11, STUDY_STAIR.rail, .027)
    rail([x, 3.08, z + .17], [x, 3.08, z + .41], .045, STUDY_STAIR.trim)
    rail([x, 3.08, z + .41], [x, 2.98, z + .41], .044, STUDY_STAIR.trim)
    block(x, 2.985, z + .41, .23, .055, .21, STUDY_STAIR.rail, .016)
    block(x, 2.73, z + .41, .21, .05, .19, STUDY_STAIR.rail, .012)
    const shade = new THREE.Mesh(new THREE.CylinderGeometry(.085, .101, .23, 7), accentGlass)
    shade.position.set(x, 2.858, z + .41)
    room.add(shade)
    const light = new THREE.PointLight(0xffad6d, 1.35, 3.7, 2)
    light.position.set(x, 2.82, z + .43)
    room.add(light)
    return light
  })

  // Small sewing box and folded textiles beside the reading chair. They sit
  // outside the paths to the cat, notebook, candles and display cabinet.
  block(-.64, .175, 2.82, .65, .22, .48, 0x8a8297, .041)
  block(-.64, .307, 2.82, .70, .078, .52, 0x6e8f91, .026)
  block(-.64, .295, 3.074, .15, .061, .033, STUDY_STAIR.trim, .012)
  for (const [i, color] of [0x8a8297, 0xcfa4a7, 0x6e8f91].entries()) {
    const fold = block(-.64 + i * .016, .365 + i * .048, 2.80, .41 - i * .036, .047, .31, color, .017)
    fold.rotation.y = i * .08
  }

  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = 96
  const ctx = canvas.getContext('2d')
  const shade = ctx.createRadialGradient(48, 48, 10, 48, 48, 48)
  shade.addColorStop(0, 'rgba(23,18,45,.92)')
  shade.addColorStop(.57, 'rgba(32,24,51,.53)')
  shade.addColorStop(1, 'rgba(32,24,51,0)')
  ctx.fillStyle = shade
  ctx.fillRect(0, 0, 96, 96)
  const shadow = new THREE.Mesh(new THREE.PlaneGeometry(roomWidth * 1.66, roomDepth * 1.75), new THREE.MeshBasicMaterial({
    map: new THREE.CanvasTexture(canvas), transparent: true, depthWrite: false, fog: false,
  }))
  shadow.position.set(.28, -.746, .45)
  shadow.rotation.x = -Math.PI / 2
  room.add(shadow)
  return { room, sconces, accentGlass }
}

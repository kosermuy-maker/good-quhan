import { useEffect, useRef, useState } from 'react'
import * as T from 'three'
import { buildRoom } from './buildRoom'

const lighting = {
  day: { sky: 0xffeee0, ground: 0x87a6ce, ambient: 1.68, sun: 2.22, warm: 1.20, window: 0xadcbd4, glow: .35 },
  dusk: { sky: 0xc1c1ff, ground: 0x8b77b4, ambient: 1.52, sun: 1.73, warm: 9.60, window: 0xc694a5, glow: 1.15 },
  night: { sky: 0x9cafff, ground: 0x7368a2, ambient: 1.26, sun: 1.40, warm: 12.80, window: 0x435e90, glow: 1.38 },
}

export default function GreenhouseScene({ phase, seated, species, level, onSeat }) {
  const frame = useRef(null)
  const runtime = useRef(null)
  const [ready, setReady] = useState(false)
  const [unavailable, setUnavailable] = useState(false)

  useEffect(() => {
    const host = frame.current
    let renderer
    try {
      renderer = new T.WebGLRenderer({ alpha: true, antialias: true, powerPreference: 'low-power' })
    } catch {
      const fallback = requestAnimationFrame(() => setUnavailable(true))
      return () => cancelAnimationFrame(fallback)
    }

    renderer.setClearColor(0, 0)
    renderer.setPixelRatio(Math.min(devicePixelRatio, 1.5))
    renderer.toneMapping = T.ACESFilmicToneMapping
    renderer.toneMappingExposure = 1.11
    renderer.shadowMap.enabled = true
    renderer.shadowMap.type = T.PCFShadowMap
    renderer.shadowMap.autoUpdate = false
    host.appendChild(renderer.domElement)

    const scene = new T.Scene()
    const camera = new T.OrthographicCamera()
    const room = buildRoom()
    scene.add(room.group)
    const ambient = new T.HemisphereLight(0xc1c1ff, 0x8b77b4, 1.5)
    scene.add(ambient)
    const sun = new T.DirectionalLight(0xffd2c8, 1.7)
    sun.position.set(-3.6, 8.5, 3.4)
    sun.castShadow = true
    sun.shadow.mapSize.set(1024, 1024)
    sun.shadow.camera.left = sun.shadow.camera.bottom = -7.4
    sun.shadow.camera.right = sun.shadow.camera.top = 7.4
    sun.shadow.camera.far = 24
    sun.shadow.normalBias = .034
    sun.shadow.bias = -.0004
    scene.add(sun, sun.target)
    const rim = new T.DirectionalLight(0x828dff, .84)
    rim.position.set(3.8, 5.7, -4.7)
    scene.add(rim)
    const lamps = [[-3.14, 2.93, -1.54], [-1.36, 2.73, -2.39], [1.31, 2.59, -1.57]]
      .map(([x, y, z]) => {
        const lamp = new T.PointLight(0xffaf69, 9, 5, 2)
        lamp.position.set(x, y, z + .12)
        scene.add(lamp)
        return lamp
      })
    const softSeat = new T.PointLight(0xffbb84, 4.2, 4, 2)
    softSeat.position.set(2.7, 2.17, -.32)
    scene.add(softSeat)

    let animation = 0
    let lastPlant
    let view = false
    let lost = false
    const size = new T.Vector2()
    const ray = new T.Raycaster()
    const pointer = new T.Vector2()

    function draw() {
      if (animation || lost) return
      animation = requestAnimationFrame(() => {
        animation = 0
        if (lost) return
        const width = host.clientWidth
        const height = host.clientHeight
        if (!width || !height) return
        renderer.getSize(size)
        if (size.x !== width || size.y !== height) renderer.setSize(width, height)
        const ratio = width / height
        const vertical = view ? Math.max(2.18, 2.68 / ratio) : Math.max(4.86, 6.68 / ratio)
        camera.left = -vertical * ratio
        camera.right = vertical * ratio
        camera.top = vertical
        camera.bottom = -vertical
        camera.near = .1
        camera.far = 80
        if (view) {
          camera.position.set(5.78, 3.11, 5.86)
          camera.lookAt(.72, 1.48, -.94)
        } else {
          camera.position.set(10, 8.5, 12.4)
          camera.lookAt(-.01, 1.2, .18)
        }
        camera.updateProjectionMatrix()
        renderer.render(scene, camera)
        setReady(true)
      })
    }

    runtime.current = {
      update({ phase, seated, species, level }) {
        const light = lighting[phase]
        ambient.color.setHex(light.sky)
        ambient.groundColor.setHex(light.ground)
        ambient.intensity = light.ambient
        sun.intensity = light.sun
        if (phase === 'night') sun.color.setHex(0xbec8ff)
        else sun.color.setHex(0xffd2bc)
        for (const lamp of lamps) lamp.intensity = light.warm
        softSeat.intensity = light.warm * .47
        room.roundWindow.material.color.setHex(light.window)
        room.luminous.emissiveIntensity = light.glow
        view = seated
        const key = `${species}:${level}`
        if (lastPlant !== key) {
          lastPlant = key
          room.setPlant(species, level)
          renderer.shadowMap.needsUpdate = true
        }
        draw()
      },
      hitsSofa(event) {
        const bounds = renderer.domElement.getBoundingClientRect()
        pointer.set(2 * (event.clientX - bounds.left) / bounds.width - 1,
          1 - 2 * (event.clientY - bounds.top) / bounds.height)
        ray.setFromCamera(pointer, camera)
        return ray.intersectObject(room.sofa, true).length > 0
      },
    }
    const resize = new ResizeObserver(draw)
    resize.observe(host)
    function contextLost(event) {
      event.preventDefault()
      lost = true
      setUnavailable(true)
      setReady(false)
    }
    function contextRestored() {
      lost = false
      setUnavailable(false)
      renderer.shadowMap.needsUpdate = true
      draw()
    }
    renderer.domElement.addEventListener('webglcontextlost', contextLost)
    renderer.domElement.addEventListener('webglcontextrestored', contextRestored)
    return () => {
      cancelAnimationFrame(animation)
      resize.disconnect()
      renderer.domElement.removeEventListener('webglcontextlost', contextLost)
      renderer.domElement.removeEventListener('webglcontextrestored', contextRestored)
      room.dispose()
      sun.shadow.dispose()
      renderer.dispose()
      renderer.domElement.remove()
      runtime.current = null
    }
  }, [])

  useEffect(() => {
    runtime.current?.update({ phase, seated, species, level })
  }, [phase, seated, species, level])

  return <>
    <div ref={frame} className="greenhouse-canvas" role="img" data-webgl={ready ? 'ready' : undefined}
      aria-label="3D 月光花房，左边是玻璃天窗和花盆，右边是沙发和小猫"
      onClick={(event) => { if (runtime.current?.hitsSofa(event)) onSeat() }}
      onPointerMove={(event) => {
        if (event.pointerType === 'mouse') event.currentTarget.style.cursor = runtime.current?.hitsSofa(event) ? 'pointer' : 'default'
      }} />
    {unavailable && <p className="greenhouse-scene-note">3D 暂不可用，仍可以照料花盆。</p>}
  </>
}

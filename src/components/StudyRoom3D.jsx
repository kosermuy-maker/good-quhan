import React, { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react'
import { Armchair, ArrowLeft, Footprints, House, Waves, Sailboat } from 'lucide-react'
import * as THREE from 'three'
import { addDeskPost } from '../game/deskPost'
import { souvenir } from '../game/souvenir'
import { prowl } from './room3d/prowl'
const Attic = React.lazy(() => import('./Attic'))
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import { batchPaint, batchSurfaces, turned, applyPaintedGlass } from './room3d/craft'
import { studyChair, readingChair, keyboard, bindVolume } from './room3d/furniture'
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js'
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js'
import {
  createHerringboneWoodTexture,
  createCalacattaMarbleTexture,
  createRugTexture,
  createPaintingTexture,
  createLaptopScreenTexture,
  createVisitScreenTexture,
} from './room3d/textures'
import {
  createMilkTeaModel,
  createCakeModel,
  createBajiModel,
  createMysteryBoxModel,
  createGlassCloche,
} from './room3d/rewards'
import { makeKeepsakeDesktop, makeLinenShade } from './room3d/keepsakeDesk'
import { createWindowCat } from './room3d/cat'
import { createWindowOlive, createDeskCatCushion, DESK_CAT_REST } from './room3d/windowNook'
import { createOutdoorWorld } from './room3d/environment'
import { loadRoomDecor } from './room3d/decor'
import { createPaintedGrain, createStudyModel, studyColors } from './room3d/moonlightStudy'
import { buildRoom } from './greenhouse/buildRoom'
import BottleTideDialog, { BottleTideTrigger } from './BottleTideDialog'
import { cocoa, sled } from './room3d/winterRewards'
import { fir, garland, snowman, poinsettia } from './room3d/winter'
import { showFloors, frameGreenhouse, frameCoast } from './room3d/houseView'
import { createHouseStructure } from './room3d/houseStructure'
import CoastRoutes from './room3d/CoastRoutes'
import { createRayLagoon } from './room3d/rayLagoon'
import './room3d/rayLagoon.css'
import { DRIFT_MS } from './room3d/sailCove'
import HarbourSky from './room3d/HarbourSky'
import BaySky from './room3d/BaySky'
import { createLoftExterior } from './room3d/loftExterior'
import { addPaperShadows, makeWindowWash } from './room3d/paperLight'
import { createHouseExterior } from './room3d/houseExterior'
import { FLOWERS } from '../data/greenhouse'
import { UPPER_FLOOR_SCALE_X, UPPER_FLOOR_Y } from '../data/moonlightHouse'
import { WEATHER, makeCoastWeather } from './room3d/coastalWeather'
import '../styles/moonlight-study.css'
import './room3d/coastalWeather.css'
import './room3d/deskEnvelope.css'
import './room3d/tidalBreadWindow.css'
import './room3d/tidepoolObservatory.css'


const ROOM_W = 8.6
const ROOM_D = 7.2
const WALL_H = 4.3
const HALF_W = ROOM_W / 2
const HALF_D = ROOM_D / 2

export default function StudyRoom3D(props) {
  const captureRef = props.capture
  const attic = props.houseFloor === 'attic'
  const [visited, remember] = useState(attic)
  if (attic && !visited) remember(true)
  const housePhoto = useRef(null)
  const atticPhoto = useRef(null)
  useLayoutEffect(() => {
    captureRef.current = () => {
      const take = (attic ? atticPhoto : housePhoto).current
      return Boolean(take && take() !== false)
    }
    return () => { captureRef.current = null }
  }, [attic, captureRef])
  return <>
    <div className="absolute inset-0" style={{visibility:attic?'hidden':'visible'}} inert={attic}>
      <HouseScene {...props} suspended={attic} houseFloor={attic?'study':props.houseFloor} photoRef={housePhoto}/>
    </div>
    {visited && <React.Suspense fallback={attic && <p className="room-fallback absolute inset-0">正在登上阁楼…</p>}>
      <Attic active={attic} winter={props.winter} showWinter={props.showWinter} showBook={props.showBook} prizeReady={props.prizeReady} capture={atticPhoto} weather={props.weather} light={props.light} leave={props.onHouseFloor}/>
    </React.Suspense>}
  </>
}

function HouseScene({
  suspended, photoRef, onOpenGarden, navigateSea, backdrop,
  coastLight, weather, light, winter, showWinter,
  goodScore = 0,
  isFocusMode = false,
  homeworkLeft = 3,
  unlockedIds = [],
  milkTeaProgress = 0,
  hasMilkTeaCoupon = false,
  recentUnlock = null,
  cameraView,
  studyPhase,
  deskLamp = false,
  notebookOpen = false,
  notebookUnread = false,
  inboxUnread = false,
  onOpenInbox,
  decor,
  onDecorStatus,
  visitorView = false,
  visitorActive = false,
  visitorWaving = false,
  visitorCup = false,
  windowOverlay,
  bookmarkOverlay,
  bookmarkSpot,
  onInteractObject,
  houseFloor,
  onHouseFloor,
  coastStage,
  onCoastStage,
  greenhousePlant,
  onGreenhousePlanter,
  onGreenhouseSeat,
  greenhouseChime,
  onGreenhouseChime,
}) {
  const [hoveredTip, setHoveredTip] = useState(null)
  const containerRef = useRef(null)
  const windowOverlayRef = useRef(null)
  const bookmarkOverlayRef = useRef(null)
  const deskEnvelopeRef = useRef(null)
  const coastActionRef = useRef(null)
  const [modelReady, setModelReady] = useState(false)
  const [breadNear, setBreadNear] = useState(false)
  const [breadRevealedAt, setBreadRevealedAt] = useState(null)
  const [breadTaken, setBreadTaken] = useState(null)
  const routesRef = useRef(null)
  const breadFromStudy = useRef(false)
  const boatRef = useRef(null)
  const [gust, setGust] = useState(null)
  const sail = useCallback(() => {
    const now = performance.now()
    setGust(previous => previous ?? now)
  }, [])
  useEffect(() => {
    if (gust == null) return
    const timer = setTimeout(() => setGust(null), DRIFT_MS)
    return () => clearTimeout(timer)
  }, [gust])
  const breadStepRef = useRef(null)
  const focusBreadStep = useRef(false)
  const atBreadWindow = breadNear && houseFloor === 'house' && !coastStage && !visitorView

  const openBreadWindow = useCallback(() => {
    setHoveredTip(null)
    focusBreadStep.current = true
    setBreadNear(true)
  }, [])
  const backFromBreadWindow = useCallback(() => {
    focusBreadStep.current = true
    setBreadNear(false)
    if (breadFromStudy.current) onHouseFloor?.('study')
  }, [onHouseFloor])
  const uncoverBread = useCallback(() => {
    const now = performance.now()
    focusBreadStep.current = true
    setBreadRevealedAt((previous) => previous ?? now)
  }, [])
  const takeBread = useCallback((index) => {
    focusBreadStep.current = true
    setBreadTaken((previous) => previous ?? index)
  }, [])
  if (breadNear && !atBreadWindow) setBreadNear(false)
  useLayoutEffect(() => {
    if (!atBreadWindow) breadFromStudy.current = false
    if (!modelReady || !focusBreadStep.current) return
    focusBreadStep.current = false
    const target = atBreadWindow ? breadStepRef.current : routesRef.current
    target?.focus({ preventScroll: true })
  }, [atBreadWindow, breadNear, breadRevealedAt, breadTaken, modelReady])
  const isShore = houseFloor === 'house' || Boolean(coastStage)
  const visualPhase = coastLight !== 'auto' ? coastLight : studyPhase
  const showDeskLetter = modelReady && inboxUnread && onOpenInbox && !visitorView && !coastStage &&
    houseFloor === 'study' && ['overview', 'desk', 'notebook'].includes(cameraView?.id ?? 'overview')
  const outdoors = isShore || (houseFloor === 'study' && cameraView?.id === 'terrace')
  const [sceneUnavailable, setSceneUnavailable] = useState(false)
  const [lampOn, setLampOn] = useState(true)
  const [floorLampOn, setFloorLampOn] = useState(true)
  const [candleOn, setCandleOn] = useState(true)
  const [vinylSpinning, setVinylSpinning] = useState(true)
  const [bottleTideOpen, setBottleTideOpen] = useState(false)
  const [highTide, setHighTide] = useState(false)
  const [crabHidden, setCrabHidden] = useState(false)
  const lagoonRef = useRef(null)
  const lagoonEntry = useRef(null)
  const inLagoon = coastStage === 'lagoon'
  const [landed, setLanded] = useState(false)
  const observatoryEntry = useRef(null)
  const observatoryHeading = useRef(null)
  const coastFocus = useRef(null)
  const observing = coastStage === 'observatory'
  const toggleCrab = () => setCrabHidden(hidden => !hidden)
  const bottleTideTrigger = useRef(null)
  const renderPaused = useRef(false)
  const updateLoopRef = useRef(null)
  const showBottleTide = houseFloor === 'greenhouse' && bottleTideOpen
  const openBottleTide = useCallback(() => {
    setHoveredTip(null)
    setBottleTideOpen(true)
  }, [])
  const closeBottleTide = useCallback(() => setBottleTideOpen(false), [])
  const changeCoastStage = useCallback((stage) => {
    setGust(null)
    setLanded(stage === 'lagoon' && Boolean(lagoonRef.current?.arrived()))
    setHoveredTip(null)
    if (stage === 'observatory') {
      setHighTide(false)
      setCrabHidden(false)
    }
    onCoastStage?.(stage === 'walking' && window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'bench' : stage)
  }, [onCoastStage])
  const resting = coastStage === 'shade'
  const [routeFromSign, setRouteFromSign] = useState(false)
  const chooseRoute = (stage) => {
    if (stage === 'bottle') {
      onHouseFloor?.('greenhouse')
      openBottleTide()
      return
    }
    if (stage === 'bread' && visitorView) return
    // Reset the floor and camera before setting a destination, including from the attic.
    onHouseFloor?.('house')
    if (stage === 'bread') {
      breadFromStudy.current = houseFloor === 'study' && !suspended
      openBreadWindow()
      return
    }
    setRouteFromSign(stage === 'observatory')
    coastFocus.current = stage
    changeCoastStage(stage)
  }
  React.useImperativeHandle(navigateSea, () => chooseRoute)
  const backToShore = () => {
    coastFocus.current = 'home'
    changeCoastStage(null)
  }
  const enterObservatory = useCallback(() => {
    setRouteFromSign(false)
    coastFocus.current = 'observatory'
    changeCoastStage('observatory')
  }, [changeCoastStage])
  const leaveLagoon = () => {
    coastFocus.current = 'from-jetty'
    changeCoastStage('from-jetty')
  }
  const leaveObservatory = () => {
    if (routeFromSign) return backToShore()
    coastFocus.current = 'bench'
    changeCoastStage('bench')
  }
  useLayoutEffect(() => {
    if (!coastFocus.current) return
    const destination = coastFocus.current === 'lagoon-entry' ? lagoonEntry
      : observing ? observatoryHeading : resting ? boatRef : !coastStage
      ? routesRef : coastStage === 'bench' ? observatoryEntry : coastActionRef
    coastFocus.current = null
    destination.current?.focus({ preventScroll: true })
  }, [coastStage, observing, resting])
  useLayoutEffect(() => {
    renderPaused.current = showBottleTide || suspended
    updateLoopRef.current?.()
  }, [showBottleTide, suspended])

  const stateRef = useRef(null)
  const seasonRef=useRef({winter,showWinter})
  useEffect(()=>{seasonRef.current={winter,showWinter}},[winter,showWinter])
  const onInteractRef = useRef(onInteractObject)
  const houseActions = useRef(null)
  useLayoutEffect(() => {
    stateRef.current = {
      light, weather, goodScore, atBreadWindow, breadRevealedAt, breadTaken,
      isFocusMode,
      homeworkLeft,
      unlockedIds,
      milkTeaProgress,
      hasMilkTeaCoupon,
      lampOn: studyPhase ? deskLamp : lampOn,
      studyPhase: visualPhase,
      floorLampOn,
      candleOn,
      vinylSpinning,
      cameraView,
      notebookOpen,
      notebookUnread,
      decor,
      visitorView,
      visitorActive,
      visitorWaving,
      visitorCup,
      windowOverlay,
      bookmarkOverlay,
      bookmarkSpot,
      houseFloor,
      coastStage, gust,
      highTide,
      crabHidden,
      greenhousePlant,
      greenhouseChime,
    }
    onInteractRef.current = onInteractObject
    houseActions.current = { onOpenGarden, onHouseFloor, onGreenhouseSeat, onGreenhouseChime, onGreenhousePlanter }
  }, [
    light, weather, goodScore, atBreadWindow, breadRevealedAt, breadTaken, isFocusMode, homeworkLeft, unlockedIds, milkTeaProgress, hasMilkTeaCoupon, lampOn,
    floorLampOn, candleOn, vinylSpinning, cameraView, visualPhase, studyPhase, deskLamp, notebookOpen, notebookUnread, decor,
    visitorView, visitorActive, visitorWaving, visitorCup, windowOverlay, bookmarkOverlay, bookmarkSpot, onInteractObject,
    houseFloor, onOpenGarden, onHouseFloor, coastStage, gust, highTide, crabHidden, greenhousePlant, onGreenhousePlanter, onGreenhouseSeat, greenhouseChime, onGreenhouseChime,
  ])
  const decorStatusRef = useRef(onDecorStatus)

  const unlockAnimRef = useRef({ id: null, startTime: 0 })
  useEffect(() => {
    if (recentUnlock?.id) {
      unlockAnimRef.current = { id: recentUnlock.id, startTime: performance.now() }
    }
  }, [recentUnlock])

  useEffect(() => {
    const container = containerRef.current
    if (!container) return

    let width = Math.max(1, container.clientWidth)
    let height = Math.max(1, container.clientHeight)
    const compact = window.matchMedia('(pointer: coarse), (max-width: 767px)').matches
    const motion = window.matchMedia('(prefers-reduced-motion: reduce)')

    const scene = new THREE.Scene()
    scene.fog = new THREE.FogExp2(0x1f1d32, 0.014)

    const camera = new THREE.PerspectiveCamera(34, width / height, 0.1, 160)
    camera.position.set(13.5, 11, 15)

    let renderer
    try {
      renderer = new THREE.WebGLRenderer({ alpha: true, antialias: true, powerPreference: compact ? 'default' : 'high-performance' })
    } catch {
      decorStatusRef.current?.('error')
      const reportUnavailable = requestAnimationFrame(() => setSceneUnavailable(true))
      return () => cancelAnimationFrame(reportUnavailable)
    }
    const gl = renderer.getContext()
    const debugInfo = gl.getExtension('WEBGL_debug_renderer_info')
    const software = debugInfo && /swiftshader|llvmpipe|software/i.test(gl.getParameter(debugInfo.UNMASKED_RENDERER_WEBGL))
    const economical = compact || software
    renderer.setClearColor(0, 0)
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, software ? .72 : compact ? 1.25 : 1.55))
    renderer.setSize(width, height, false)
    Object.assign(renderer.domElement.style, { width: '100%', height: '100%', display: 'block' })
    renderer.transmissionResolutionScale = compact ? 0.5 : 0.8
    renderer.shadowMap.enabled = !software
    renderer.shadowMap.type = THREE.PCFShadowMap
    renderer.shadowMap.autoUpdate = false
    renderer.toneMapping = THREE.ACESFilmicToneMapping
    renderer.toneMappingExposure = 1.12
    container.appendChild(renderer.domElement)

    // 真实环境反射 IBL（玻璃钟罩、大理石与黄铜质感的核心）
    const pmrem = software ? null : new THREE.PMREMGenerator(renderer)
    const environmentSource = new RoomEnvironment()
    let environmentTarget = pmrem?.fromScene(environmentSource, 0.04)
    environmentSource.dispose()
    scene.environment = environmentTarget?.texture ?? null
    scene.environmentIntensity = 0.52

    const controls = new OrbitControls(camera, renderer.domElement)
    if (compact) renderer.domElement.style.touchAction = 'pan-y'
    controls.enableDamping = true
    controls.dampingFactor = 0.06
    controls.maxPolarAngle = Math.PI / 2.08
    controls.minPolarAngle = Math.PI / 8
    controls.minDistance = 4.2
    controls.maxDistance = 35
    controls.target.set(-0.2, 1.3, -0.3)

    // =========================================================================
    // 1. 室外沉浸式环境（360°天空、星月、云海、法式石栏露台、巴黎屋顶天际线）
    // =========================================================================
    const outdoor = createOutdoorWorld(scene, ROOM_W, ROOM_D)
    outdoor.setVisible(false)
    const grain = createPaintedGrain()
    const connected = Boolean(stateRef.current.houseFloor)
    const { room: model, sconces, accentGlass } = createStudyModel(ROOM_W, ROOM_D, grain, connected)
    scene.add(model)
    const connector = connected ? createHouseStructure(ROOM_W, ROOM_D, grain) : null
    const exterior = connected ? createHouseExterior(ROOM_W, ROOM_D, connector.stairExit) : null
    const lagoon = exterior && createRayLagoon(exterior, compact)
    lagoonRef.current = lagoon
    const breadWindow = exterior?.breadWindow
    const weatherField = exterior && makeCoastWeather({compact, width: ROOM_W, depth: ROOM_D, shore: exterior.shore})
    if (weatherField) scene.add(weatherField.group)
    const upper = connected ? buildRoom({ connected: true }) : null
    const loft = connected ? createLoftExterior() : null
    const upperLights = []
    if (upper) {
      loft.group.visible=false
      scene.add(loft.group,loft.stairs,loft.entry)
      upper.group.position.y = UPPER_FLOOR_Y
      upper.group.scale.x = UPPER_FLOOR_SCALE_X
      for (const [x, y, z] of [[-3.14, 2.93, -1.54], [-1.36, 2.73, -2.39], [1.31, 2.59, -1.57]]) {
        const light = new THREE.PointLight(0xffad6d, 8, 4.4, 2)
        light.position.set(x, y, z)
        upper.group.add(light)
        upperLights.push(light)
      }
      scene.add(upper.group, connector.structure, exterior.group)
    }

    // =========================================================================
    // 2. 层次化电影灯光系统
    // =========================================================================
    const hemiLight = new THREE.HemisphereLight(0x9fb4e8, 0x3b2f28, 0.55)
    scene.add(hemiLight)

    const dirLight = new THREE.DirectionalLight(0xb8c8ff, 1.15)
    dirLight.position.set(-6.2, connected ? 15.5 : 10.4, 8.7)
    dirLight.castShadow = true
    dirLight.shadow.mapSize.setScalar(economical ? 1024 : 2048)
    dirLight.shadow.camera.near = 2
    dirLight.shadow.camera.far = 36
    dirLight.shadow.camera.left = -9.5
    dirLight.shadow.camera.right = 9.5
    dirLight.shadow.camera.top = 9.5
    dirLight.shadow.camera.bottom = -9.5
    dirLight.shadow.bias = -0.0004
    dirLight.shadow.normalBias = .022
    dirLight.shadow.radius = 2.5
    scene.add(dirLight)
    // A soft reflected sunset fills the cutaway only in the coastal overview.
    // Keep the desk and greenhouse close-ups on their original lighting.
    const coastFill = connected ? new THREE.DirectionalLight(0xffc8ac, 0) : null
    const coastSunTint = new THREE.Color(0xffe1cc)
    const coastSkyTint = new THREE.Color(0xc0d6ff)
    if (coastFill) {
      coastFill.position.set(7.1, 8.4, 5.6)
      coastFill.visible = false
      scene.add(coastFill)
    }

    // 书桌复古黄铜台灯暖光
    const deskLampLight = new THREE.PointLight(0xffbd74, 3.6, 8.5, 1.6)
    deskLampLight.position.set(-2.55, 1.98, -2.42)
    deskLampLight.castShadow = !economical
    deskLampLight.shadow.bias = -0.001
    scene.add(deskLampLight)
    const lampPool = new THREE.SpotLight(0xffc783, 0, 2.3, Math.PI / 4, 0.78, 2)
    lampPool.visible = Boolean(stateRef.current.studyPhase)
    lampPool.position.set(-2.67, 1.72, -2.44)
    lampPool.target.position.set(-2.42, 1.09, -2.03)
    scene.add(lampPool, lampPool.target)

    // Local night accents: keep the bookcase dark without applying a screen-wide filter.
    const nightDeskKey = new THREE.SpotLight(0xffbd7d, 0, 2.5, Math.PI / 3.25, .79, 1.7)
    nightDeskKey.position.set(-2.67, 1.68, -2.44)
    nightDeskKey.target.position.set(-1.97, 1.09, -2.04)
    nightDeskKey.castShadow = true
    nightDeskKey.shadow.mapSize.setScalar(compact ? 256 : 512)
    nightDeskKey.shadow.camera.near = .06
    nightDeskKey.shadow.bias = -.001
    nightDeskKey.shadow.normalBias = .014
    nightDeskKey.shadow.autoUpdate = false
    nightDeskKey.visible = false
    scene.add(nightDeskKey, nightDeskKey.target)

    const deskBounce = new THREE.PointLight(0xffa969, 0, 2.2, 2)
    deskBounce.position.set(-1.42, 1.44, -1.98)
    const windowMoon = new THREE.SpotLight(0x8eaeff, 0, 4.4, Math.PI / 3.4, .86, 1.69)
    windowMoon.position.set(-4.16, 2.86, -1.64)
    windowMoon.target.position.set(-2.84, .94, -1.68)
    scene.add(deskBounce, windowMoon, windowMoon.target)

    // 休闲区弧形落地灯暖光
    const floorLampLight = new THREE.PointLight(0xffcb8c, 2.4, 7.5, 1.6)
    floorLampLight.position.set(-2.2, 2.55, 1.55)
    scene.add(floorLampLight)

    // 边几香薰蜡烛微弱摇曳暖光
    const candleLight = new THREE.PointLight(0xffa654, 1.2, 4.2, 1.8)
    candleLight.position.set(-1.12, 0.85, 2.1)
    scene.add(candleLight)

    // 右侧奖励展柜双暖金画廊射灯
    const showcaseLightA = new THREE.PointLight(0xffe1b5, 2.4, 6.5, 1.5)
    showcaseLightA.position.set(2.95, 2.95, -1.0)
    scene.add(showcaseLightA)

    const showcaseLightB = new THREE.PointLight(0xffe1b5, 2.4, 6.5, 1.5)
    showcaseLightB.position.set(2.95, 2.95, 1.0)
    scene.add(showcaseLightB)

    // =========================================================================
    // 3. 共享高定 PBR 材质库
    // =========================================================================
    const wallMat = new THREE.MeshStandardMaterial({ color: studyColors.plaster, map: grain, roughness: .91 })
    const wallTrimMat = new THREE.MeshStandardMaterial({ color: studyColors.panel, roughness: .81 })
    const walnutMat = new THREE.MeshStandardMaterial({ color: studyColors.walnut, map: grain, roughness: .69 })
    const darkWalnutMat = new THREE.MeshStandardMaterial({ color: studyColors.darkWood, roughness: .72 })
    const windowFrameMat = new THREE.MeshStandardMaterial({ color: studyColors.window, roughness: .80 })
    const brassMat = new THREE.MeshStandardMaterial({ color: 0xd6b07b, metalness: 0.88, roughness: 0.22 })
    const marbleMat = new THREE.MeshStandardMaterial({
      map: createCalacattaMarbleTexture(),
      roughness: 0.22,
      metalness: 0.06,
    })
    const boucleMat = new THREE.MeshStandardMaterial({ color: studyColors.cotton, map: grain, roughness: .93 })
    const curtainMat = new THREE.MeshStandardMaterial({
      color: studyColors.curtain,
      roughness: 0.9,
      transparent: true,
      opacity: 0.84,
      side: THREE.DoubleSide,
    })

    const room = new THREE.Group()
    scene.add(room)

    // Soft contact strokes, batched per floor. No new lights or shadow maps.
    addPaperShadows(room, [
      [-1.54, .085, -2.21, 2.32, 1.13, .46], [-1.63, .109, -1.14, .71, .54, .52],
      [1.27, .085, -3.08, 1.88, .48, .57], [3.23, .085, -.08, 1.07, 3.24, .52],
      [-2.45, .109, 1.5, 1.21, 1.04, .58], [-1.12, .109, 2.1, .51, .48, .52],
      [-3.45, .109, 2.45, .47, .46, .53], [-.64, .085, 2.82, .66, .48, .51],
    ])
    if (upper) {
      addPaperShadows(exterior.group, [
        [2.43, -1.88, 1.04, 14.69, 10.75, .36],
        [-5.33, -.543, 6.30, 1.79, 1.57, .53], [-6.5, -.543, 4.11, .91, 1.32, .42],
        [-2.71, -.543, 5.48, 1.28, .68, .56], [1.25, -.543, 4.15, 1.13, .49, .48],
        [-3.4, -.543, 4.01, 2.68, .77, .41], [4.65, -.543, 2.45, 1.02, .85, .39],
      ])
    }

    const interactables = []
    const registerHitbox = (mesh, actionId, tip) => {
      mesh.userData = { actionId, tip }
      interactables.push(mesh)
    }

    // =========================================================================
    // 4. 宽敞书房室内地板、地毯与法式护墙板建筑结构
    // =========================================================================
    // 室内黑胡桃木外框镶边 + 暖橡木人字拼花地板
    const floorFrame = new THREE.Mesh(new THREE.BoxGeometry(ROOM_W + 0.16, 0.12, ROOM_D + 0.16), darkWalnutMat)
    floorFrame.position.y = 0.0
    floorFrame.receiveShadow = true
    room.add(floorFrame)

    const floor = new THREE.Mesh(
      new THREE.BoxGeometry(ROOM_W - 0.12, 0.06, ROOM_D - 0.12),
      new THREE.MeshStandardMaterial({ map: createHerringboneWoodTexture(), color: 0xf7d1df, roughness: .73 })
    )
    floor.position.y = 0.05
    floor.receiveShadow = true
    room.add(floor)

    // 宽大奶油编织羊绒地毯（串联书桌与休闲阅读角）
    const rug = new THREE.Mesh(
      new THREE.BoxGeometry(4.6, 0.024, 3.6),
      new THREE.MeshStandardMaterial({ map: createRugTexture(), color: 0xe5bccb, roughness: .92 })
    )
    rug.position.set(-1.35, 0.092, 0.95)
    rug.receiveShadow = true
    room.add(rug)

    // --- 后墙 (z = -HALF_D = -3.6) ---
    const backWall = new THREE.Mesh(new THREE.BoxGeometry(ROOM_W + 0.24, WALL_H, 0.24), wallMat)
    backWall.position.set(0, WALL_H / 2, -HALF_D - 0.06)
    backWall.receiveShadow = true
    backWall.castShadow = true
    room.add(backWall)

    // 后墙踢脚线、护墙板腰线、石膏顶角线
    const backBaseboard = new THREE.Mesh(new THREE.BoxGeometry(ROOM_W, 0.18, 0.05), wallTrimMat)
    backBaseboard.position.set(0, 0.16, -HALF_D + 0.07)
    room.add(backBaseboard)

    const backChairRail = new THREE.Mesh(new THREE.BoxGeometry(ROOM_W, 0.07, 0.06), wallTrimMat)
    backChairRail.position.set(0, 1.08, -HALF_D + 0.07)
    room.add(backChairRail)

    const backCrown = new THREE.Mesh(new THREE.BoxGeometry(ROOM_W + 0.2, 0.18, 0.16), wallTrimMat)
    backCrown.position.set(0, WALL_H - 0.09, -HALF_D + 0.1)
    room.add(backCrown)

    // 后墙法式凹框护墙板线脚
    ;[-3.4, -2.0, -0.6].forEach((px) => {
      const panelOuter = new THREE.Mesh(new THREE.BoxGeometry(1.15, 0.68, 0.03), wallTrimMat)
      panelOuter.position.set(px, 0.62, -HALF_D + 0.07)
      room.add(panelOuter)
      const panelInner = new THREE.Mesh(new THREE.BoxGeometry(1.02, 0.56, 0.036), wallMat)
      panelInner.position.set(px, 0.62, -HALF_D + 0.075)
      room.add(panelInner)
    })

    // --- 左墙 (x = -HALF_W = -4.3)：真实掏空两扇落地法式拱形大窗（直通室外露台与星空天际线！）---
    const wallThick = 0.26
    const addLeftWallSeg = (zCenter, zLen, yCenter, yLen) => {
      const m = new THREE.Mesh(new THREE.BoxGeometry(wallThick, yLen, zLen), wallMat)
      m.position.set(-HALF_W - 0.05, yCenter, zCenter)
      m.castShadow = true
      m.receiveShadow = true
      room.add(m)
      return m
    }

    // 窗洞范围：窗1 z ∈ [-2.25, -0.45]，窗2 z ∈ [+0.45, +2.25]，y ∈ [0.85, 3.55]
    // 1) 三根实心墙柱（后柱、中柱、前柱）
    addLeftWallSeg(-2.98, 1.46, WALL_H / 2, WALL_H) // z: -3.71 .. -2.25
    addLeftWallSeg(0.0, 0.9, WALL_H / 2, WALL_H)    // z: -0.45 .. +0.45
    addLeftWallSeg(2.98, 1.46, WALL_H / 2, WALL_H)  // z: +2.25 .. +3.71
    // 2) 窗台下方墙裙 & 窗顶上方过梁
    addLeftWallSeg(-1.35, 1.82, 0.425, 0.85)
    addLeftWallSeg(1.35, 1.82, 0.425, 0.85)
    addLeftWallSeg(-1.35, 1.82, 3.925, 0.75)
    addLeftWallSeg(1.35, 1.82, 3.925, 0.75)

    // 左墙踢脚线 & 顶角线
    const leftBaseboard = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.18, ROOM_D), wallTrimMat)
    leftBaseboard.position.set(-HALF_W + 0.09, 0.16, 0)
    room.add(leftBaseboard)

    const leftCrown = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.18, ROOM_D + 0.2), wallTrimMat)
    leftCrown.position.set(-HALF_W + 0.12, WALL_H - 0.09, 0)
    room.add(leftCrown)

    // 顶部胡桃木建筑切面装饰梁（增加挑高建筑体量感）
    const beamBack = new THREE.Mesh(new THREE.BoxGeometry(ROOM_W + 0.24, 0.18, 0.28), windowFrameMat)
    beamBack.position.set(0, WALL_H + 0.08, -HALF_D - 0.05)
    room.add(beamBack)
    const beamLeft = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.18, ROOM_D + 0.24), windowFrameMat)
    beamLeft.position.set(-HALF_W - 0.05, WALL_H + 0.08, 0)
    room.add(beamLeft)

    // 两扇真·通透法式落地玻璃窗（大理石窗台 + 纤细胡桃木与黄铜窗棂 + 透光玻璃 + 飘逸纱帘）
    const windowGlassMat = new THREE.MeshPhysicalMaterial({
      color: 0xaecad8,
      transmission: 0.27,
      opacity: 0.27,
      transparent: true,
      roughness: 0.05,
      ior: 1.45,
      depthWrite: false,
    })

    // Thin washes leave the glass hit targets intact. From the bench both
    // windows catch the warm interior light, with a quieter second pane.
    const windowWash = makeWindowWash()
    const westWash = windowWash.clone()
    westWash.material = windowWash.material.clone()
    const cat = createWindowCat()
    const pine=fir(), bulbs=garland(), upperBulbs=garland(), frosty=snowman()
    pine.position.set(1.32,.09,2.52)
    pine.rotation.y=.38
    pine.scale.setScalar(.86)
    bulbs.position.set(0,3.39,-3.21)
    upperBulbs.position.set(0,2.91,-2.62)
    frosty.position.set(-6.75,.05,-2.12)
    frosty.rotation.y=-.76
    model.add(pine,bulbs)
    const blossom=poinsettia()
    blossom.position.set(-2.82,.43,1.85)
    upper?.group.add(upperBulbs,blossom)
    outdoor.terraceHit.parent.add(frosty)
    const sleigh=sled()
    sleigh.position.set(-5.22,.04,-2.24)
    sleigh.rotation.y=-.42
    sleigh.scale.setScalar(.85)
    outdoor.terraceHit.parent.add(sleigh)
    if (connected) {
      const brass = new THREE.MeshStandardMaterial({color:0xeab66d,roughness:.43})
      const plaque = new THREE.Mesh(new THREE.CylinderGeometry(.39,.39,.08,40),brass)
      plaque.rotation.x=Math.PI/2
      plaque.position.set(3.12,3.29,-3.48)
      const night = new THREE.MeshBasicMaterial({color:0x263557})
      const dial = new THREE.Mesh(new THREE.CircleGeometry(.34,40),night)
      dial.rotation.x=-Math.PI/2
      dial.position.y=.045
      plaque.add(dial)
      for(const [radius,x,y,z,paint] of [[.214,-.016,0,.005,brass],[.192,.054,.064,.012,night],[.038,.16,-.09,.018,brass]]){
        const disc=new THREE.Mesh(new THREE.CircleGeometry(radius,32),paint)
        disc.position.set(x,y,z)
        dial.add(disc)
      }
      registerHitbox(plaque, 'attic', '月亮门牌 · 直达星空阁楼')
      room.add(plaque)
    }
    const letter = new THREE.Mesh(new THREE.BoxGeometry(.2,.13,.025), new THREE.MeshBasicMaterial({color:0xffe7b3}))
    letter.position.set(.34,.13,.13)
    const seal = new THREE.Mesh(new THREE.SphereGeometry(.035,8,6),new THREE.MeshBasicMaterial({color:0xc94437}))
    seal.position.z = .015
    letter.add(seal)
    cat.group.add(letter)
    let windowPerch
    ;[-1.35, 1.35].forEach((wz, idx) => {
      const wg = new THREE.Group()
      wg.position.set(-HALF_W - 0.05, 2.2, wz)
      wg.rotation.y = Math.PI / 2

      // 深卡拉卡塔大理石窗台
      const sill = new THREE.Mesh(new RoundedBoxGeometry(1.94, 0.09, 0.42, 2, .017), marbleMat)
      sill.position.set(0, -1.34, 0.05)
      sill.castShadow = true
      sill.receiveShadow = true
      wg.add(sill)

      // 窗外框与法式十字细窗格
      const fL = new THREE.Mesh(new THREE.BoxGeometry(0.08, 2.7, 0.14), windowFrameMat)
      fL.position.set(-0.88, 0, 0)
      const fR = fL.clone()
      fR.position.x = 0.88
      const fT = new THREE.Mesh(new THREE.BoxGeometry(1.84, 0.08, 0.14), windowFrameMat)
      fT.position.set(0, 1.34, 0)
      const mV = new THREE.Mesh(new THREE.BoxGeometry(0.04, 2.66, 0.06), windowFrameMat)
      const mH1 = new THREE.Mesh(new THREE.BoxGeometry(1.76, 0.04, 0.06), windowFrameMat)
      mH1.position.y = 0.52
      const mH2 = new THREE.Mesh(new THREE.BoxGeometry(1.76, 0.04, 0.06), windowFrameMat)
      mH2.position.y = -0.42
      // 顶部法式拱形黄铜装饰线
      const archTrim = new THREE.Mesh(new THREE.TorusGeometry(0.84, 0.022, 10, 32, Math.PI), brassMat)
      archTrim.position.set(0, 0.52, 0.04)
      wg.add(fL, fR, fT, mV, mH1, mH2, archTrim)

      // 透光玻璃（直接看见外面真实露台和城市夜景！）
      const pane = new THREE.Mesh(new THREE.PlaneGeometry(1.74, 2.64), windowGlassMat)
      wg.add(pane)
      wg.add(idx === 0 ? windowWash : westWash)
      registerHitbox(pane, 'window', '法式落地窗 · 透过窗棂欣赏露台与昼夜天际线')

      // 窗台上的小陶瓷花瓶与干花
      if (idx === 0) {
        const vase = new THREE.Mesh(
          new THREE.CylinderGeometry(0.055, 0.085, 0.2, 16),
          new THREE.MeshStandardMaterial({ color: 0xefe7dc, roughness: 0.45 })
        )
        vase.position.set(-0.62, -1.2, 0.12)
        vase.castShadow = true
        wg.add(vase)
        const stem = new THREE.Mesh(
          new THREE.CylinderGeometry(0.008, 0.01, 0.34, 8),
          new THREE.MeshStandardMaterial({ color: 0x5c7358, roughness: 0.7 })
        )
        stem.position.set(-0.62, -1.0, 0.12)
        stem.rotation.z = 0.16
        wg.add(stem)
      } else {
        const miniBook = new THREE.Mesh(
          new RoundedBoxGeometry(0.28, 0.045, 0.2, 1, .013),
          new THREE.MeshStandardMaterial({ color: 0xb98a7c, roughness: 0.75 })
        )
        miniBook.position.set(0.55, -1.27, 0.1)
        miniBook.rotation.y = 0.25
        wg.add(miniBook)

        addPaperShadows(wg, [[-.325,-1.294,.108,.335,.147,.64], [.541,-1.294,.09,.197,.138,.51]])
        cat.group.position.set(-.3, -1.296, .12)
        windowPerch = wg
        windowPerch.add(cat.group)
        const catHitbox = new THREE.Mesh(
          new THREE.BoxGeometry(1.02, 0.47, 0.35),
          new THREE.MeshBasicMaterial({ visible: false })
        )
        catHitbox.position.set(0, 0.19, 0)
        cat.group.add(catHitbox)
        registerHitbox(catHitbox, 'cat', '小猫 · 轻点换个姿势')
      }

      room.add(wg)
    })

    // 贯穿左墙两扇窗的黄铜窗帘杆 & 四片柔和垂坠亚麻纱帘
    const curtainRod = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 5.4, 14), brassMat)
    curtainRod.rotation.x = Math.PI / 2
    curtainRod.position.set(-HALF_W + 0.18, 3.74, 0)
    room.add(curtainRod)

    const windowDrapes = [-2.35, -0.35, 0.35, 2.35].map((cz) => {
      const drape = new THREE.Group()
      drape.position.set(-HALF_W + 0.17, 1.98, cz)
      for (let fold = 0; fold < 3; fold++) {
        const pleat = new THREE.Mesh(new THREE.CylinderGeometry(0.065, 0.085, 3.5, 12, 1, true), curtainMat)
        pleat.position.z = (fold - 1) * 0.08
        pleat.scale.set(0.55, 1, 1)
        drape.add(pleat)
      }
      room.add(drape)
      return drape
    })

    // =========================================================================
    // 5. 区域一（中后方）：胡桃木主书桌区（笔记本电脑、台灯、作业堆、沙漏、书房椅）
    // =========================================================================
    const deskGroup = new THREE.Group()
    deskGroup.position.set(-1.55, 0.08, -2.18)

    // 宽大胡桃木桌面（带倒角感多层）
    const { group: deskTop, veneer } = makeKeepsakeDesktop(darkWalnutMat)
    deskGroup.add(deskTop, createDeskCatCushion(grain))

    // 右侧抽屉柜 + 黄铜拉手
    const drawerBank = new THREE.Mesh(new RoundedBoxGeometry(0.68, 0.72, 1.12, 2, .028), walnutMat)
    drawerBank.position.set(1.16, 0.56, 0)
    drawerBank.castShadow = true
    drawerBank.receiveShadow = true
    deskGroup.add(drawerBank)
    if (connected) registerHitbox(drawerBank,'decor','抽屉 · 房间装扮')

    const drawerPullGeo = new THREE.TorusGeometry(.071, .013, 6, 16, Math.PI)
    ;[0.75, 0.52, 0.29].forEach((dy) => {
      const face = new THREE.Mesh(new RoundedBoxGeometry(0.62, 0.19, 0.03, 2, .011), veneer)
      face.position.set(1.16, dy, 0.57)
      deskGroup.add(face)
      const pull = new THREE.Mesh(drawerPullGeo, brassMat)
      pull.rotation.set(-.4, 0, Math.PI)
      pull.scale.set(1.12, .62, 1)
      pull.position.set(1.16, dy + .015, .593)
      deskGroup.add(pull)
      for (const x of [-.079,.079]) {
        const rose = new THREE.Mesh(new THREE.CylinderGeometry(.021,.024,.013,12), brassMat)
        rose.rotation.x = Math.PI/2
        rose.position.set(1.16 + x, dy + .015, .591)
        deskGroup.add(rose)
      }
    })

    // 桌腿 + 黄铜套脚
    ;[
      [-1.44, -0.52],
      [-1.44, 0.52],
      [1.44, -0.52],
      [1.44, 0.52],
    ].forEach(([lx, lz]) => {
      const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.038, 0.026, 0.94, 14), walnutMat)
      leg.position.set(lx, 0.47, lz)
      leg.castShadow = true
      deskGroup.add(leg)
      const ferrule = new THREE.Mesh(new THREE.CylinderGeometry(0.029, 0.026, 0.12, 14), brassMat)
      ferrule.position.set(lx, 0.06, lz)
      deskGroup.add(ferrule)
    })

    // 意式深棕皮革桌垫
    const deskPad = new THREE.Mesh(
      new RoundedBoxGeometry(1.52, 0.012, 0.76, 1, .006),
      new THREE.MeshStandardMaterial({ color: 0x2b2522, roughness: 0.72 })
    )
    deskPad.position.set(-0.1, 1.03, 0.12)
    deskPad.receiveShadow = true
    deskGroup.add(deskPad)
    registerHitbox(deskPad,'focus','书桌 · 开始专注')

    // 精致铝合金笔记本电脑（打开状态 + 柔和发光手账屏幕）
    const laptopGroup = new THREE.Group()
    laptopGroup.position.set(-0.08, 1.038, -0.02)
    const aluMat = new THREE.MeshStandardMaterial({ color: 0xd8d4ce, metalness: 0.78, roughness: 0.25 })
    const lapBase = new THREE.Mesh(new RoundedBoxGeometry(0.68, 0.02, 0.46, 2, .009), aluMat)
    lapBase.position.y = 0.01
    lapBase.castShadow = true
    laptopGroup.add(lapBase)

    laptopGroup.add(keyboard())
    const hinge = new THREE.Mesh(new THREE.CylinderGeometry(.018,.018,.55,12), aluMat)
    hinge.rotation.z = Math.PI/2
    hinge.position.set(0,.02,-.215)
    laptopGroup.add(hinge)

    const lapScreenPivot = new THREE.Group()
    lapScreenPivot.position.set(0, 0.02, -0.22)
    lapScreenPivot.rotation.x = -0.22
    const lapLid = new THREE.Mesh(new RoundedBoxGeometry(0.68, 0.44, 0.016, 2, .007), aluMat)
    lapLid.position.set(0, 0.22, 0)
    lapLid.castShadow = true
    lapScreenPivot.add(lapLid)

    const screenTex = createLaptopScreenTexture()
    const lapScreen = new THREE.Mesh(
      new THREE.PlaneGeometry(0.63, 0.39),
      new THREE.MeshStandardMaterial({
        map: screenTex,
        emissiveMap: screenTex,
        emissive: 0xffffff,
        emissiveIntensity: stateRef.current.studyPhase ? .15 : .65,
        roughness: 0.18,
      })
    )
    lapScreen.position.set(0, 0.22, 0.01)
    lapScreenPivot.add(lapScreen)
    const arrival = new THREE.MeshBasicMaterial({ map: createVisitScreenTexture(false), toneMapped: false })
    const greeting = new THREE.MeshBasicMaterial({ map: createVisitScreenTexture(true), toneMapped: false })
    const arrivalScreen = new THREE.Mesh(lapScreen.geometry, arrival)
    arrivalScreen.position.copy(lapScreen.position)
    arrivalScreen.position.z += .002
    arrivalScreen.visible = false
    lapScreenPivot.add(arrivalScreen)
    const screenGlow = new THREE.PointLight(0xffc999, 0, 1.1, 2)
    screenGlow.position.set(0, .29, .21)
    laptopGroup.add(screenGlow)
    laptopGroup.add(lapScreenPivot)
    registerHitbox(lapLid, 'homework', '学习工作台 · 点击管理今日任务与作业')
    deskGroup.add(laptopGroup)

    const visitMug = new THREE.Group()
    visitMug.position.set(-.545, 1.034, .49)
    visitMug.visible = false
    const mugGlaze = new THREE.MeshStandardMaterial({ color: 0xb77666, roughness: .35 })
    const mugShape = new THREE.Mesh(new THREE.LatheGeometry([
      new THREE.Vector2(0, 0), new THREE.Vector2(.073, 0), new THREE.Vector2(.081, .016),
      new THREE.Vector2(.086, .149), new THREE.Vector2(.081, .161), new THREE.Vector2(.073, .16),
      new THREE.Vector2(.067, .027), new THREE.Vector2(0, .019),
    ], 24), mugGlaze)
    mugShape.castShadow = true
    const visitHandle = new THREE.Mesh(new THREE.TorusGeometry(.045, .012, 8, 20), mugGlaze)
    visitHandle.position.set(.096, .088, 0)
    const cupCard = new THREE.Mesh(new THREE.BoxGeometry(.13, .005, .095),
      new THREE.MeshStandardMaterial({ color: 0xf8dfb9, roughness: .84 }))
    cupCard.position.set(.117, .006, .063)
    cupCard.rotation.y = .28
    visitMug.add(mugShape, visitHandle, cupCard)
    deskGroup.add(visitMug)
    registerHitbox(mugShape, 'visit-cup', '来访马克杯 · 看看他留下的话')

    // 展开的精装笔记本 + 鎏金钢笔
    const noteBook = new THREE.Group()
    noteBook.position.set(0.55, 1.038, 0.22)
    noteBook.rotation.y = -0.18
    const nbCover = new THREE.Mesh(
      new RoundedBoxGeometry(0.46, 0.018, 0.32, 1, .008),
      new THREE.MeshStandardMaterial({ color: 0x644236, roughness: 0.7 })
    )
    nbCover.position.y = 0.009
    const nbPages = new THREE.Mesh(
      new THREE.BoxGeometry(0.43, 0.022, 0.29),
      new THREE.MeshStandardMaterial({ color: 0xfbf6ee, roughness: 0.85 })
    )
    nbPages.position.y = 0.018
    const goldPen = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.006, 0.24, 10), brassMat)
    goldPen.rotation.set(0, 0.45, Math.PI / 2)
    goldPen.position.set(0.03, 0.036, 0.02)
    const pageSpine = new THREE.Group()
    pageSpine.position.set(0, .037, 0)
    const pageCanvas = document.createElement('canvas')
    pageCanvas.width = 128
    pageCanvas.height = 192
    const paper = pageCanvas.getContext('2d')
    paper.fillStyle = '#fff4de'
    paper.fillRect(0, 0, 128, 192)
    paper.fillStyle = '#cbb395'
    for (let line = 35; line < 171; line += 15) paper.fillRect(15, line, 99, 1)
    paper.fillStyle = '#ad775b'
    paper.fillRect(16, 18, 22, 2)
    const pageTexture = new THREE.CanvasTexture(pageCanvas)
    pageTexture.colorSpace = THREE.SRGBColorSpace
    const ruledPaper = new THREE.MeshStandardMaterial({ map: pageTexture, roughness: .85 })
    const pageMaterials = [nbPages.material, nbPages.material, ruledPaper, ruledPaper, nbPages.material, nbPages.material]
    const turnPage = new THREE.Mesh(new THREE.BoxGeometry(.205, .003, .28), pageMaterials)
    turnPage.position.set(.105, 0, 0)
    pageSpine.add(turnPage)
    const leftPage = turnPage.clone()
    leftPage.position.set(-.105, .035, 0)
    const bookmark = new THREE.Mesh(new THREE.BoxGeometry(.061, .006, .23),
      new THREE.MeshStandardMaterial({ color: 0xad4939, roughness: .68 }))
    bookmark.position.set(-.1, .039, .09)
    bookmark.visible = stateRef.current.notebookUnread
    noteBook.add(nbCover, nbPages, leftPage, goldPen, pageSpine, bookmark)
    if (stateRef.current.studyPhase) {
      registerHitbox(nbPages, 'notebook', '双人笔记本 · 点开写一页')
    }
    deskGroup.add(noteBook)

    // 复古黄铜百褶台灯（可点击开关！）
    const lampGroup = new THREE.Group()
    lampGroup.position.set(-1.26, 1.028, -.32)
    const lampBase = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.18, 0.045, 28), brassMat)
    lampBase.position.y = 0.022
    const lampStem = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.026, 0.68, 16), brassMat)
    lampStem.position.y = 0.36
    const lampShade = makeLinenShade()
    const lampShadeMat = lampShade.material
    const crown = new THREE.Mesh(new THREE.CylinderGeometry(.075, .12, .023, 28), brassMat)
    crown.position.y = .88
    const lampFinial = new THREE.Mesh(new THREE.SphereGeometry(0.032, 14, 14), brassMat)
    lampFinial.position.y = 0.89
    lampGroup.add(lampBase, lampStem, lampShade, crown, lampFinial)
    registerHitbox(lampShade, 'lamp', '复古黄铜台灯 · 点击开关书桌暖光')
    registerHitbox(lampBase, 'lamp', '复古黄铜台灯 · 点击开关书桌暖光')
    deskGroup.add(lampGroup)

    // 桌上动态作业本堆（带白色书页夹层与金边书脊，随未完成作业自动整理！）
    const booksGroup = new THREE.Group()
    booksGroup.position.set(-.748, 1.036, -.118)
    const bookColors = [0xd6c3b1, 0xb88477, 0x627080, 0x879175, 0xcfa0a5, 0x4b4252]
    const bookMeshes = []
    const paperStock = new THREE.MeshStandardMaterial({color:0xf6e2c3, roughness:.9})
    const bookHit = new THREE.BoxGeometry(.48,.059,.35)
    const invisibleCover = new THREE.MeshBasicMaterial({visible:false})
    for (let i = 0; i < 6; i++) {
      const bWrap = new THREE.Group()
      bWrap.position.y = .0285 + i * .057
      bindVolume(bWrap, new THREE.MeshStandardMaterial({ color: bookColors[i], roughness: .72 }), paperStock)
      batchPaint(bWrap)
      const cover = new THREE.Mesh(bookHit, invisibleCover)
      bWrap.add(cover)
      registerHitbox(cover, 'homework', '作业本堆 · 点击前往勾选，完成即自动整理')
      booksGroup.add(bWrap)
      bookMeshes.push(bWrap)
    }
    deskGroup.add(booksGroup)

    // 精密黄铜沙漏（带三根细支柱与专注流沙动画）
    const hourglassGroup = new THREE.Group()
    hourglassGroup.position.set(1.06, 1.028, -0.22)
    const hgTop = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.13, 0.026, 24), brassMat)
    hgTop.position.y = 0.42
    const hgBot = hgTop.clone()
    hgBot.position.y = 0.015
    for (let p = 0; p < 3; p++) {
      const ang = (p / 3) * Math.PI * 2
      const rod = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.008, 0.4, 8), brassMat)
      rod.position.set(Math.cos(ang) * 0.105, 0.215, Math.sin(ang) * 0.105)
      hourglassGroup.add(rod)
    }
    const hgGlassMat = new THREE.MeshPhysicalMaterial({
      color: 0xfff9ef,
      emissive: 0xffae54,
      emissiveIntensity: 0,
      transmission: 0.76,
      roughness: 0.08,
      transparent: true,
      opacity: 0.58,
    })
    const bulb = turned([[.009,-.095],[.014,-.078],[.057,-.012],[.089,.038],[.093,.074],[.088,.095]], 22)
    const hgCone1 = new THREE.Mesh(bulb, hgGlassMat)
    hgCone1.position.y = 0.31
    const hgCone2 = new THREE.Mesh(bulb, hgGlassMat)
    hgCone2.rotation.x = Math.PI
    hgCone2.position.y = 0.12
    const sandMat = new THREE.MeshStandardMaterial({
      color: 0xd6b07b,
      emissive: 0xc69c6d,
      emissiveIntensity: 0.35,
      roughness: 0.4,
    })
    const sandBot = new THREE.Mesh(new THREE.ConeGeometry(0.068, 0.11, 16), sandMat)
    sandBot.position.y = 0.08
    const sandStream = new THREE.Mesh(new THREE.CylinderGeometry(0.005, 0.005, 0.16, 8), sandMat)
    sandStream.position.y = 0.18
    hourglassGroup.add(hgTop, hgBot, hgCone1, hgCone2, sandBot, sandStream)
    registerHitbox(hgCone1, 'focus', '精密黄铜沙漏 · 点击进入静心专注结界')
    registerHitbox(hgCone2, 'focus', '精密黄铜沙漏 · 点击进入静心专注结界')
    deskGroup.add(hourglassGroup)

    // 陶瓷马克杯 + 黄铜笔筒
    const mug = new THREE.Mesh(
      turned([[0,-.065],[.05,-.065],[.062,-.058],[.068,.059],[.066,.065],[.058,.065],[.055,-.048],[0,-.048]]),
      new THREE.MeshStandardMaterial({ color: 0xf4ece2, roughness: 0.35 })
    )
    mug.position.set(1.18, 1.095, 0.26)
    mug.castShadow = true
    const coffee = new THREE.Mesh(new THREE.CircleGeometry(.058,24), new THREE.MeshStandardMaterial({color:0x6d4030,roughness:.23}))
    coffee.rotation.x = -Math.PI/2
    coffee.position.y = .049
    mug.add(coffee)
    deskGroup.add(mug)
    const mugHandle = new THREE.Mesh(
      new THREE.TorusGeometry(0.04, 0.01, 8, 16),
      new THREE.MeshStandardMaterial({ color: 0xf4ece2, roughness: 0.35 })
    )
    mugHandle.position.set(1.245, 1.095, 0.26)
    deskGroup.add(mugHandle)
    const chocolate=cocoa()
    deskGroup.add(chocolate)

    const deskTea = createMilkTeaModel()
    deskTea.position.set(1.18, 1.025, 0.29)
    deskTea.scale.setScalar(0.54)
    deskGroup.add(deskTea)
    const teaHitbox = new THREE.Mesh(
      new THREE.BoxGeometry(0.34, 0.5, 0.33),
      new THREE.MeshBasicMaterial({ visible: false })
    )
    teaHitbox.position.set(1.18, 1.27, 0.29)
    deskGroup.add(teaHitbox)
    registerHitbox(teaHitbox, 'desk-tea', '桌角奶茶 · 点击打开卡册')

    // 书桌前：奶油弧背书房旋转椅
    deskGroup.add(studyChair(boucleMat, brassMat))
    addPaperShadows(deskGroup, [
      [-1.26,1.027,-.32,.264,.224,.47], [-.748,1.037,-.118,.365,.263,.54],
      [1.18,1.027,.26,.186,.155,.52], [.55,1.037,.22,.311,.223,.47],
    ])
    room.add(deskGroup)

    // =========================================================================
    // 6. 区域二（后墙右侧）：通顶胡桃木法式书柜 + 黑胶唱片机 + 艺术挂画 + 实时走动黄铜挂钟
    // =========================================================================
    // 后墙挂画（书桌正上方双联画 + 黄铜壁钟）
    const addFramedArt = (x, y, w, h, variant) => {
      const f = new THREE.Mesh(new THREE.BoxGeometry(w + 0.08, h + 0.08, 0.05), brassMat)
      f.position.set(x, y, -HALF_D + 0.09)
      f.castShadow = true
      const canvas = new THREE.Mesh(
        new THREE.PlaneGeometry(w, h),
        new THREE.MeshStandardMaterial({ map: createPaintingTexture(variant), roughness: 0.85 })
      )
      canvas.position.set(x, y, -HALF_D + 0.12)
      room.add(f, canvas)
    }
    addFramedArt(-2.15, 2.55, 1.05, 1.32, 'arch')
    addFramedArt(-0.85, 2.55, 0.92, 1.16, 'botanical')

    // 实时走动的黄铜极简壁钟
    const clockGroup = new THREE.Group()
    clockGroup.position.set(-3.45, 2.75, -HALF_D + 0.1)
    const clockRim = new THREE.Mesh(new THREE.TorusGeometry(0.34, 0.025, 12, 36), brassMat)
    const clockFace = new THREE.Mesh(
      new THREE.CircleGeometry(0.33, 36),
      new THREE.MeshStandardMaterial({ color: 0xfbf7f0, roughness: 0.6 })
    )
    clockFace.position.z = -0.005
    const hourHand = new THREE.Mesh(new THREE.BoxGeometry(0.018, 0.16, 0.01), darkWalnutMat)
    hourHand.geometry.translate(0, 0.07, 0)
    hourHand.position.z = 0.012
    const minHand = new THREE.Mesh(new THREE.BoxGeometry(0.012, 0.24, 0.01), darkWalnutMat)
    minHand.geometry.translate(0, 0.1, 0)
    minHand.position.z = 0.016
    const secHand = new THREE.Mesh(new THREE.BoxGeometry(0.006, 0.26, 0.008), brassMat)
    secHand.geometry.translate(0, 0.1, 0)
    secHand.position.z = 0.02
    clockGroup.add(clockRim, clockFace, hourHand, minHand, secHand)
    room.add(clockGroup)
    registerHitbox(clockFace,'home','挂钟 · 今日签到')
    const updateCalendar = addDeskPost(room, registerHitbox, connected)

    // 通顶胡桃木内嵌书柜（x = 1.25, z = -3.22）
    const bookcase = new THREE.Group()
    bookcase.position.set(1.25, 0.08, -3.22)
    const bcW = 2.4
    const bcH = 3.72
    const bcD = 0.56

    // 书柜背板、左右侧板、顶板与 5 层层板
    const bcBack = new THREE.Mesh(new THREE.BoxGeometry(bcW, bcH, 0.05), darkWalnutMat)
    bcBack.position.set(0, bcH / 2, -bcD / 2 + 0.02)
    bookcase.add(bcBack)

    ;[-bcW / 2, bcW / 2].forEach((sx) => {
      const side = new THREE.Mesh(new THREE.BoxGeometry(0.08, bcH, bcD), walnutMat)
      side.position.set(sx, bcH / 2, 0)
      side.castShadow = true
      bookcase.add(side)
    })

    const shelfYs = [0.05, 0.92, 1.66, 2.34, 3.02, 3.68]
    shelfYs.forEach((sy) => {
      const shelf = new THREE.Mesh(new RoundedBoxGeometry(bcW + 0.06, 0.06, bcD + 0.04, 1, .012), walnutMat)
      shelf.position.set(0, sy, 0)
      shelf.castShadow = true
      shelf.receiveShadow = true
      bookcase.add(shelf)
      const lip = new THREE.Mesh(new THREE.BoxGeometry(bcW,.013,.014), brassMat)
      lip.position.set(0, sy-.009, .301)
      bookcase.add(lip)
    })

    // 书柜下部柜门 + 黄铜拉手
    const lowerCab = new THREE.Mesh(new THREE.BoxGeometry(bcW - 0.1, 0.84, bcD - 0.06), walnutMat)
    lowerCab.position.set(0, 0.48, 0.01)
    bookcase.add(lowerCab)
    const caseTrim = new THREE.Mesh(new RoundedBoxGeometry(2.56,.11,.68,2,.025),darkWalnutMat)
    caseTrim.position.y=3.756
    bookcase.add(caseTrim)
    for (const x of [-.575,.575]) {
      const panel = new THREE.Mesh(new RoundedBoxGeometry(1.135,.789,.046,1,.018), darkWalnutMat)
      panel.position.set(x,.484,.268)
      const raised = new THREE.Mesh(new RoundedBoxGeometry(1.055,.713,.041,2,.017), walnutMat)
      raised.position.set(x,.484,.289)
      bookcase.add(panel,raised)
    }
    ;[-0.12, 0.12].forEach((hx) => {
      const handle = new THREE.Mesh(new THREE.BoxGeometry(0.025, 0.22, 0.03), brassMat)
      handle.position.set(hx, .55, .321)
      bookcase.add(handle)
    })

    // 书架精装书群（上三层，莫兰迪柔和配色）
    const shelfBookPalette = [0xe8dfd4, 0xc99c8c, 0x5c6876, 0x869178, 0x3b3640, 0xd8b88c, 0xb87e89, 0xf2ece3]
    ;[1.69, 2.37, 3.05].forEach((sy, rowIdx) => {
      let cursorX = -bcW / 2 + 0.16
      for (let b = 0; b < 14; b++) {
        if (cursorX > bcW / 2 - 0.24) break
        if ((rowIdx === 1 && b === 6) || (rowIdx === 0 && b === 10)) {
          // 留空放置艺术陶瓷花瓶
          const vase = new THREE.Mesh(
            turned([[0,-.17],[.087,-.17],[.117,-.108],[.113,-.04],[.08,.034],[.049,.079],[.052,.147],[.066,.155],[.066,.17],[.046,.17],[.039,.091]],20),
            new THREE.MeshStandardMaterial({ color: rowIdx === 1 ? 0xefe7dc : 0xc69c6d, roughness: 0.45 })
          )
          vase.position.set(cursorX + 0.14, sy + 0.17, 0.02)
          bookcase.add(vase)
          cursorX += 0.34
          continue
        }
        const bw = 0.065 + ((b * 7 + rowIdx * 3) % 4) * 0.016
        const bh = 0.34 + ((b * 11 + rowIdx * 5) % 5) * 0.038
        const bd = 0.28 + ((b + rowIdx) % 3) * 0.03
        const book = new THREE.Mesh(
          new RoundedBoxGeometry(bw, bh, bd, 1, .009),
          new THREE.MeshStandardMaterial({
            color: shelfBookPalette[(b + rowIdx * 3) % shelfBookPalette.length],
            roughness: 0.72,
          })
        )
        book.position.set(cursorX + bw / 2, sy + bh / 2, 0.02)
        book.castShadow = true
        bookcase.add(book)
        for (const h of [-.38,.32]) {
          const band = new THREE.Mesh(new THREE.BoxGeometry(bw*.86,.012,.008),brassMat)
          band.position.set(0, bh*h, bd/2)
          book.add(band)
        }
        cursorX += bw + 0.012
      }
    })

    batchPaint(bookcase)
    batchSurfaces(bookcase)

    // 书柜中台（y = 0.95）：复古胡桃木黑胶唱片机（可点击开关旋转！）
    const vinylGroup = new THREE.Group()
    vinylGroup.position.set(-0.35, 0.96, 0.04)
    const plinth = new THREE.Mesh(new RoundedBoxGeometry(.76,.08,.48,2,.02), walnutMat)
    plinth.position.y = 0.04
    plinth.castShadow = true
    vinylGroup.add(plinth)

    const recordDisc = new THREE.Group()
    recordDisc.position.set(-0.08, 0.088, 0)
    const disc = new THREE.Mesh(
      new THREE.CylinderGeometry(0.2, 0.2, 0.012, 32),
      new THREE.MeshStandardMaterial({ color: 0x16151a, roughness: 0.22, metalness: 0.35 })
    )
    const label = new THREE.Mesh(
      new THREE.CylinderGeometry(0.068, 0.068, 0.015, 24),
      new THREE.MeshStandardMaterial({ color: 0xc9828d, roughness: 0.5 })
    )
    const grooveMark = new THREE.Mesh(
      new THREE.BoxGeometry(0.015, 0.016, 0.14),
      new THREE.MeshStandardMaterial({ color: 0xd6b07b, metalness: 0.85, roughness: 0.2 })
    )
    grooveMark.position.z = 0.08
    recordDisc.add(disc, label, grooveMark)
    const spindle = new THREE.Mesh(new THREE.CylinderGeometry(.008,.009,.032,12), brassMat)
    recordDisc.add(spindle)
    const grooves = new THREE.Group()
    for (const r of [.078, .116, .145, .178]) {
      const ring = new THREE.Mesh(new THREE.TorusGeometry(r,.002,4,36), aluMat)
      ring.rotation.x = Math.PI / 2
      ring.position.y = .006
      grooves.add(ring)
    }
    batchPaint(grooves)
    recordDisc.add(grooves)
    vinylGroup.add(recordDisc)

    // 唱臂
    const pivot = new THREE.Mesh(turned([[0,.079],[.04,.079],[.04,.092],[.028,.098],[.028,.138],[0,.138]],16), brassMat)
    pivot.position.set(.205,0,-.143)
    const tonearm = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3([
      [.205,.131,-.143],[.189,.128,-.014],[.121,.121,.076],[.061,.105,.096],
    ].map(p => new THREE.Vector3(...p))), 12,.008,6), brassMat)
    const stylus = new THREE.Mesh(new RoundedBoxGeometry(.046,.021,.027,1,.006), aluMat)
    stylus.position.set(.061,.105,.096)
    stylus.rotation.y = .31
    vinylGroup.add(pivot,tonearm,stylus)
    registerHitbox(plinth, 'vinyl', '复古黑胶唱片机 · 点击切换旋转/暂停')
    registerHitbox(disc, 'vinyl', '复古黑胶唱片机 · 点击切换旋转/暂停')
    bookcase.add(vinylGroup)

    // 唱片机旁放一个雕塑感黄铜球摆件
    const orbSculpt = new THREE.Mesh(new THREE.TorusKnotGeometry(0.11, 0.022, 48, 8), brassMat)
    orbSculpt.position.set(0.68, 1.14, 0.04)
    const foot = new THREE.Mesh(turned([[0,.95],[.13,.95],[.13,.968],[.084,.983],[.071,1.031],[0,1.031]], 16), darkWalnutMat)
    foot.position.set(.68,0,.04)
    bookcase.add(foot,orbSculpt)

    room.add(bookcase)

    // =========================================================================
    // 7. 区域三（左前角）：奶油羊羔绒阅读休闲角 + 洞石边几香薰蜡烛 + 弧形落地灯 + 室内橄榄树
    // =========================================================================
    // 室内大盆栽橄榄树（后左角）
    const indoorTree = createWindowOlive()
    indoorTree.position.set(-3.55, .08, -2.75)
    room.add(indoorTree)

    // 奶油圆润软包单人沙发 + 玫瑰绒抱枕 + 搭毯 + 配套圆脚凳
    const {lounge: loungeGroup, pillow} = readingChair(boucleMat, darkWalnutMat)
    room.add(loungeGroup)
    let destroyed = false
    let roomDecor
    let lastDecor
    if (stateRef.current.studyPhase) {
      loadRoomDecor({
        desk: { parent: deskGroup, position: [1.41, 1.04, -.43] },
        rug: { parent: room, position: [-1.35, .097, .95] },
        window: { parent: room, position: [-4.05, 3.55, -1.35], rotation: Math.PI / 2 },
        cushion: { parent: loungeGroup, position: [-.14, .748, .025], rotation: .16 },
      }).then((models) => {
        if (destroyed) {
          models.dispose()
          return
        }
        roomDecor = models
        models.attach()
        decorStatusRef.current?.('ready')
      }).catch(() => {
        if (!destroyed) decorStatusRef.current?.('error')
      })
    }

    // 洞石圆柱边几 + 杂志 + 可交互香薰蜡烛（点击吹灭/点燃！）
    const sideTable = new THREE.Group()
    sideTable.position.set(-1.12, 0.08, 2.1)

    const stBase = new THREE.Mesh(
      turned([[0,-.28],[.205,-.28],[.22,-.255],[.19,-.21],[.122,-.11],[.119,.108],[.176,.244],[.178,.28],[0,.28]]),
      new THREE.MeshStandardMaterial({ color: 0xe6ded2, roughness: 0.72 })
    )
    stBase.position.y = 0.28
    stBase.castShadow = true
    sideTable.add(stBase)

    const stTop = new THREE.Mesh(turned([[0,-.023],[.437,-.023],[.46,-.008],[.46,.01],[.445,.023],[0,.023]]), marbleMat)
    stTop.position.y = 0.58
    stTop.castShadow = true
    stTop.receiveShadow = true
    sideTable.add(stTop)

    // 边几杂志
    const mag = new THREE.Mesh(
      new THREE.BoxGeometry(0.32, 0.025, 0.24),
      new THREE.MeshStandardMaterial({ color: 0xf4ece1, roughness: 0.7 })
    )
    mag.position.set(-0.1, 0.615, 0.08)
    mag.rotation.y = 0.4
    sideTable.add(mag)

    // Diptyque 风格透明杯香薰蜡烛
    const candleJar = new THREE.Mesh(
      turned([[0,-.065],[.061,-.065],[.066,-.051],[.068,.061],[.066,.065],[.061,.064],[.06,-.048],[0,-.048]],22),
      new THREE.MeshPhysicalMaterial({
        color: 0xfffaf2,
        transmission: 0.4,
        roughness: 0.2,
        transparent: true,
        opacity: 0.88,
      })
    )
    candleJar.position.set(0.16, 0.665, -0.08)
    candleJar.castShadow = true
    sideTable.add(candleJar)

    const wax = new THREE.Mesh(new THREE.CylinderGeometry(.058,.056,.083,16),
      new THREE.MeshStandardMaterial({ color: 0xffefcb, roughness: .87 }))
    wax.position.set(.16, .647, -.08)
    const wick = new THREE.Mesh(new THREE.CylinderGeometry(.005,.005,.044,7), darkWalnutMat)
    wick.position.set(.16,.709,-.08)
    sideTable.add(wax, wick)
    const candleFlameMat = new THREE.MeshBasicMaterial({ color: 0xffc266 })
    const candleFlame = new THREE.Mesh(new THREE.ConeGeometry(0.022, 0.065, 12), candleFlameMat)
    candleFlame.position.set(0.16, 0.76, -0.08)
    sideTable.add(candleFlame)
    registerHitbox(candleJar, 'candle', '法式香薰蜡烛 · 点击点燃/熄灭烛光')
    room.add(sideTable)

    // 优雅弧形拉丝黄铜落地灯（可点击开关！）
    const floorLamp = new THREE.Group()
    floorLamp.position.set(-3.45, 0.08, 2.45)
    floorLamp.rotation.y = -0.68

    const flBase = new THREE.Mesh(new THREE.CylinderGeometry(0.26, 0.28, 0.08, 28), marbleMat)
    flBase.position.y = 0.04
    flBase.castShadow = true
    floorLamp.add(flBase)

    const flCurve = new THREE.QuadraticBezierCurve3(
      new THREE.Vector3(0, 0.08, 0),
      new THREE.Vector3(0.05, 3.0, 0),
      new THREE.Vector3(1.45, 2.55, 0)
    )
    const flPole = new THREE.Mesh(new THREE.TubeGeometry(flCurve, 28, 0.022, 10, false), brassMat)
    flPole.castShadow = true
    floorLamp.add(flPole)

    const flDomeMat = new THREE.MeshStandardMaterial({
      color: 0xd6b07b,
      metalness: 0.85,
      roughness: 0.25,
      side: THREE.DoubleSide,
    })
    const flDome = new THREE.Mesh(
      new THREE.SphereGeometry(0.28, 24, 14, 0, Math.PI * 2, 0, Math.PI * 0.55),
      flDomeMat
    )
    flDome.position.set(1.45, 2.45, 0)
    flDome.castShadow = true
    floorLamp.add(flDome)

    const flBulbMat = new THREE.MeshStandardMaterial({
      color: 0xfff4dd,
      emissive: 0xffc67c,
      emissiveIntensity: 1.6,
    })
    const flBulb = new THREE.Mesh(new THREE.SphereGeometry(0.085, 16, 16), flBulbMat)
    flBulb.position.set(1.45, 2.38, 0)
    floorLamp.add(flBulb)
    registerHitbox(flDome, 'floorLamp', '弧形黄铜落地灯 · 点击开关休闲角氛围光')
    room.add(floorLamp)

    // =========================================================================
    // 8. 区域四（右侧）：高定大理石「4 座奖励玻璃罩展柜」
    // =========================================================================
    const cabinetGroup = new THREE.Group()
    cabinetGroup.position.set(3.32, 0.08, -0.08)

    // 胡桃木展柜
    const cabBody = new THREE.Mesh(new RoundedBoxGeometry(1.36, 0.9, 4.7, 2, .043), walnutMat)
    cabBody.position.y = 0.45
    cabBody.castShadow = true
    cabBody.receiveShadow = true
    cabinetGroup.add(cabBody)
    registerHitbox(cabBody,'wallet','珍藏柜 · 打开背包')

    // The open side of the dollhouse sees the back of the cabinet too.
    const mouldings = new THREE.Group()
    for (const x of [-.68,.68]) {
      for (const y of [.089,.85]) {
        const trim = new THREE.Mesh(new RoundedBoxGeometry(.058,.04,4.68,1,.014), brassMat)
        trim.position.set(x,y,0)
        mouldings.add(trim)
      }
      for (let i=0; i<4; i++) {
        const panel = new THREE.Mesh(new RoundedBoxGeometry(.048,.644,1.079,1,.022), darkWalnutMat)
        panel.position.set(x,.466,(i-1.5)*1.15)
        const inset = new THREE.Mesh(new RoundedBoxGeometry(.045,.578,1.018,1,.021),walnutMat)
        inset.position.set(x*1.022,.466,panel.position.z)
        mouldings.add(panel,inset)
        if (x < 0) {
          const hz = panel.position.z + (i % 2 ? -.404 : .404)
          const pull = new THREE.Mesh(new RoundedBoxGeometry(.036,.21,.031,1,.014), brassMat)
          pull.position.set(-.761,.474,hz)
          mouldings.add(pull)
          for (const y of [.395,.552]) {
            const stem = new THREE.Mesh(new THREE.CylinderGeometry(.021,.021,.059,10), brassMat)
            stem.position.set(-.735,y,hz)
            stem.rotation.z = Math.PI / 2
            mouldings.add(stem)
          }
        }
      }
    }
    batchPaint(mouldings)
    batchSurfaces(mouldings)
    cabinetGroup.add(mouldings)

    // 卡拉卡塔白金大理石台面
    const marbleTop = new THREE.Mesh(new RoundedBoxGeometry(1.46, 0.08, 4.82, 3, .029), marbleMat)
    marbleTop.position.y = 0.94
    marbleTop.castShadow = true
    marbleTop.receiveShadow = true
    cabinetGroup.add(marbleTop)

    // 展柜后缘极简黄铜拱形画廊灯架（3 盏暖光画廊射灯）
    const railL = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 1.85, 12), brassMat)
    railL.position.set(0.55, 1.88, -2.15)
    const railR = railL.clone()
    railR.position.z = 2.15
    const railTop = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 4.34, 12), brassMat)
    railTop.rotation.x = Math.PI / 2
    railTop.position.set(0.55, 2.8, 0)
    cabinetGroup.add(railL, railR, railTop)

    ;[-1.4, 0, 1.4].forEach((lz) => {
      const arm = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.02, 0.02), brassMat)
      arm.position.set(0.32, 2.78, lz)
      const hood = new THREE.Mesh(new THREE.CylinderGeometry(0.038, 0.07, 0.14, 16), brassMat)
      hood.position.set(0.1, 2.72, lz)
      hood.rotation.z = 0.15
      cabinetGroup.add(arm, hood)
    })

    // 4 个可解锁 3D 珍藏奖励展位（奶茶、小蛋糕、吧唧徽章、盲盒礼盒）
    const rewardSpecs = [
      { id: 'milk-tea', z: -1.68, label: '任意手摇奶茶礼券 · 点击查看/解锁', build: createMilkTeaModel },
      { id: 'little-cake', z: -0.56, label: '法式切片小蛋糕券 · 点击查看/解锁', build: createCakeModel },
      { id: 'baji-card', z: 0.56, label: '专属心愿吧唧 / 谷子券 · 点击查看/解锁', build: createBajiModel },
      { id: 'mystery-box', z: 1.68, label: '神秘盲盒礼遇券 · 点击查看/解锁', build: createMysteryBoxModel },
    ]

    const rewardNodes = {}
    rewardSpecs.forEach((spec) => {
      const slot = new THREE.Group()
      slot.position.set(0, 0.98, spec.z)
      slot.rotation.y = -1.28

      // 黄铜圆形展托
      const pedestal = new THREE.Mesh(turned([[0,-.022],[.415,-.022],[.44,-.014],[.438,-.004],[.41,.004],[.401,.022],[0,.022]],40), brassMat)
      pedestal.position.y = 0.022
      pedestal.receiveShadow = true
      slot.add(pedestal)

      const model = spec.build()
      model.position.y = 0.05
      slot.add(model)

      const cloche = createGlassCloche()
      cloche.position.y = 0.045
      slot.add(cloche)

      const hitMesh = new THREE.Mesh(
        new THREE.CylinderGeometry(0.44, 0.44, 1.05, 16),
        new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false })
      )
      hitMesh.position.y = 0.52
      hitMesh.visible = false
      registerHitbox(hitMesh, `reward:${spec.id}`, spec.label)
      slot.add(hitMesh)

      cabinetGroup.add(slot)
      rewardNodes[spec.id] = { slot, model, cloche, ring: cloche.getObjectByName('lockRing') }
    })

    room.add(cabinetGroup)
    if (economical) applyPaintedGlass(room)

    const teaSlot = rewardNodes['milk-tea'].slot
    const progressSegments = 64
    const progressGeo = new THREE.RingGeometry(0.34, 0.362, progressSegments)
    const progressMat = new THREE.MeshBasicMaterial({
      color: 0xffc47f,
      transparent: true,
      depthWrite: false,
      opacity: 0.95,
    })
    const progressTrack = new THREE.Mesh(progressGeo.clone(), new THREE.MeshBasicMaterial({
      color: 0x4b3329,
      transparent: true,
      depthWrite: false,
      opacity: 0.7,
    }))
    const progressArc = new THREE.Mesh(progressGeo, progressMat)
    progressTrack.rotation.x = progressArc.rotation.x = -Math.PI / 2
    progressTrack.position.y = 0.047
    progressArc.position.y = 0.049
    progressArc.rotation.z = -Math.PI / 2
    teaSlot.add(progressTrack, progressArc)

    // =========================================================================
    // 9. 氛围香槟金浮尘粒子 & 解锁爆发星尘粒子池
    // =========================================================================
    const dustCount = compact ? 45 : 95
    const dustPositions = new Float32Array(dustCount * 3)
    for (let i = 0; i < dustCount; i++) {
      dustPositions[i * 3] = (Math.random() - 0.5) * (ROOM_W + 3.5)
      dustPositions[i * 3 + 1] = Math.random() * 4.5 + 0.3
      dustPositions[i * 3 + 2] = (Math.random() - 0.5) * (ROOM_D + 3.0)
    }
    const dustGeo = new THREE.BufferGeometry()
    dustGeo.setAttribute('position', new THREE.BufferAttribute(dustPositions, 3))
    const dustMat = new THREE.PointsMaterial({
      color: 0xf0d7b0,
      size: 0.05,
      transparent: true,
      opacity: 0.5,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    })
    const dustPoints = new THREE.Points(dustGeo, dustMat)
    scene.add(dustPoints)

    const burstCount = compact ? 28 : 60
    const burstPos = new Float32Array(burstCount * 3)
    const burstVel = []
    for (let i = 0; i < burstCount; i++) {
      burstPos[i * 3 + 1] = -99
      const angle = Math.random() * Math.PI * 2
      const speed = 0.45 + Math.random() * 1.05
      burstVel.push({
        vx: Math.cos(angle) * speed,
        vy: 1.1 + Math.random() * 1.5,
        vz: Math.sin(angle) * speed,
      })
    }
    const burstGeo = new THREE.BufferGeometry()
    burstGeo.setAttribute('position', new THREE.BufferAttribute(burstPos, 3))
    const burstMat = new THREE.PointsMaterial({
      color: 0xffe0a3,
      size: 0.1,
      transparent: true,
      opacity: 0,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    })
    const burstPoints = new THREE.Points(burstGeo, burstMat)
    scene.add(burstPoints)

    // =========================================================================
    // 10. 鼠标交互 Raycaster
    // =========================================================================
    const raycaster = new THREE.Raycaster()
    const pointer = new THREE.Vector2()
    let downPos = { x: 0, y: 0 }
    const canInteract = ({ object }) => {
      const { visitorView: visiting, visitorCup: cup, hasMilkTeaCoupon: tea } = stateRef.current
      const { actionId } = object.userData
      if (visiting) return actionId === 'cat' || actionId === 'attic'
      if (object === teaHitbox) return tea
      return actionId !== 'visit-cup' || cup
    }

    const updatePointer = (e) => {
      const rect = renderer.domElement.getBoundingClientRect()
      pointer.x = ((e.clientX - rect.left) / rect.width) * 2 - 1
      pointer.y = -((e.clientY - rect.top) / rect.height) * 2 + 1
    }

    const beaconBox = exterior && new THREE.Box3().setFromCenterAndSize(
      new THREE.Vector3(exterior.beacon.x, .16, exterior.beacon.y), new THREE.Vector3(.91, 2.1, .91))
    function houseHit() {
      if (!connector) return null
      const { houseFloor: floor, coastStage: coast, atBreadWindow, breadRevealedAt, breadTaken, visitorView } = stateRef.current
      if (atBreadWindow) {
        if (breadRevealedAt === null) {
          return raycaster.intersectObject(breadWindow.cover, true).length ? 'bread-cover' : null
        }
        if (breadTaken !== null) return null
        const hit = raycaster.intersectObjects(breadWindow.pieces, true)[0]
        if (!hit) return null
        return hit.object.parent === breadWindow.pieces[0] ? 'bread-light' : 'bread-dark'
      }
      if (coast === 'shade') {
        return raycaster.intersectObject(exterior.cove.boat).length ? 'sail' : null
      }
      if (coast === 'lagoon') return lagoon.arrived() && lagoon.pick(raycaster) ? 'lagoon-water' : null
      if (coast === 'bench' || (!coast && floor === 'house')) {
        const tower = raycaster.ray.intersectsBox(beaconBox)
        const stones = raycaster.intersectObject(exterior.shore.pavers)[0]
        if (tower || lagoon.atBridge(raycaster)) return coast ? 'coast-jetty' : 'coast-walk'
        if (!coast && (stones || raycaster.intersectObject(exterior.bench, true).length)) return 'coast-walk'
      }
      if (coast === 'bench') {
        const seat = raycaster.intersectObject(exterior.bench, true)[0]
        const hut = raycaster.intersectObject(exterior.observatory.house, true)[0]
        if (seat && (!hut || seat.distance <= hut.distance)) return 'coast-seat'
        return hut ? 'coast-observatory' : null
      }
      if (coast === 'observatory') {
        return !stateRef.current.highTide && exterior.observatory.reef.visible
          && raycaster.intersectObject(exterior.observatory.crabTarget).length ? 'coast-crab' : null
      }
      if (coast) return null
      if (loft?.stairs.visible && raycaster.intersectObject(loft.stairs,true).length) return 'attic'
      if (loft?.entry.visible && raycaster.intersectObject(loft.entry,true).length) return 'attic'
      if (floor === 'house') {
        if (raycaster.intersectObjects([exterior.cove.shade, exterior.cove.boat]).length) return 'shade'
        if (!visitorView && raycaster.intersectObject(breadWindow.signBoard).length) return 'bread-window'
        const hit = raycaster.intersectObjects([loft.target, outdoor.terraceHit, connector.study, connector.greenhouse, ...connector.stairs], false)[0]
        return hit?.object.userData.houseTarget
      }
      if (floor === 'greenhouse') {
        if (raycaster.intersectObject(cat.group,true).length) return 'pet'
        const signal = stateRef.current.greenhouseChime
        if (signal?.enabled && (stateRef.current.visitorView || signal.unread)
          && raycaster.intersectObject(upper.chimeHitbox).length) return 'chime'
        if (upper.tideBottle && raycaster.intersectObject(upper.tideBottle.hitbox).length) return 'bottle-tide'
        if (raycaster.intersectObject(upper.planterTarget).length) return 'planter'
        if (raycaster.intersectObject(upper.sofa, true).length) return 'seat'
      }
      if (connector.supports.visible && stateRef.current.cameraView?.id !== 'terrace' && raycaster.intersectObjects(connector.stairs, false).length) return 'stairs'
      return null
    }

    const outline = new THREE.Mesh(deskPad.geometry,new THREE.MeshBasicMaterial({
      color:0xffdf91, side:THREE.BackSide, transparent:true, opacity:.65, depthWrite:false
    }))
    outline.visible=false
    scene.add(outline)
    const handlePointerMove = (e) => {
      outline.visible=false
      if (e.pointerType === 'touch') return
      updatePointer(e)
      raycaster.setFromCamera(pointer, camera)
      const roomTarget = houseHit()
      if (roomTarget === 'lagoon-water') {
        renderer.domElement.style.cursor = 'pointer'
        return
      }
      if (roomTarget) {
        const tips = { 'coast-walk': '沿石径走到灯塔长椅', 'coast-jetty': '沿木栈桥去看鳐鱼', planter: '共享花盆 · 切换远近', shade: '珊瑚伞 · 坐下看海', sail: '轻点小帆船 · 送一阵风', 'bread-window': '潮汐面包窗 · 走近看看', 'bread-cover': '揭开木罩', 'bread-light': '浅烤吐司', 'bread-dark': '深烤吐司', study: '去一楼书房', greenhouse: '去二楼花房', stairs: '楼梯 · 切换楼层', seat: '沙发 · 坐下看看天窗', 'bottle-tide': '窗边小海 · 走近看看', 'coast-seat': '长椅 · 坐下回望小屋', 'coast-observatory': '观察屋 · 走到木栈桥', 'coast-crab': '寄居蟹 · 轻点贝壳', chime: stateRef.current.visitorView ? '风铃 · 留下一声' : '风铃 · 听一下' }
        renderer.domElement.style.cursor = 'pointer'
        setHoveredTip({ actionId: roomTarget, tip: ({pet:'摸摸小猫',attic:'三楼 · 星空回忆阁楼',terrace:'露台 · 走到窗边'})[roomTarget] ?? tips[roomTarget] })
        return
      }
      if (stateRef.current.coastStage || stateRef.current.atBreadWindow) {
        renderer.domElement.style.cursor = ''
        setHoveredTip(null)
        return
      }
      if (stateRef.current.houseFloor === 'house' || stateRef.current.houseFloor === 'greenhouse') {
        renderer.domElement.style.cursor = 'grab'
        setHoveredTip(null)
        return
      }
      const hit = raycaster.intersectObjects(interactables, false).find(canInteract)
      if (hit) {
        renderer.domElement.style.cursor = 'pointer'
        const { actionId, tip } = hit.object.userData
        if (hit.object.material?.visible && hit.object.material.opacity > .1) {
          outline.geometry=hit.object.geometry
          hit.object.matrixWorld.decompose(outline.position,outline.quaternion,outline.scale)
          outline.scale.multiplyScalar(1.045)
          outline.visible=true
        }
        const arrivalTip = hit.object === lapLid && (stateRef.current.visitorActive || stateRef.current.visitorWaving)
        setHoveredTip({ actionId, tip: arrivalTip ? '电脑亮了 · 看看谁来了' : tip })
      } else {
        renderer.domElement.style.cursor = 'grab'
        setHoveredTip(null)
      }
    }

    const handlePointerDown = (e) => {
      outline.visible=false
      downPos = { x: e.clientX, y: e.clientY }
    }

    const handlePointerUp = (e) => {
      const dist = Math.hypot(e.clientX - downPos.x, e.clientY - downPos.y)
      if (dist > 6) return
      outline.visible=false
      if (!motion.matches) {
        const mark=document.createElement('i')
        mark.className='touch-glint'
        mark.style.cssText='left:'+e.clientX+'px;top:'+e.clientY+'px'
        container.append(mark)
        mark.onanimationend=()=>mark.remove()
      }
      updatePointer(e)
      raycaster.setFromCamera(pointer, camera)
      const roomTarget = houseHit()
      const floor = stateRef.current.houseFloor
      if(floor==='study' && !stateRef.current.coastStage && model.visible && pine.visible &&
        raycaster.intersectObjects(pine.children.filter(o=>o.visible)).length)return seasonRef.current.showWinter?.()
      if (roomTarget === 'coast-walk' || roomTarget === 'coast-jetty') {
        const next = roomTarget === 'coast-walk' ? 'walking' : 'lagoon'
        coastFocus.current = next
        return changeCoastStage(next)
      }
      if (stateRef.current.coastStage) {
        if (roomTarget === 'lagoon-water') lagoon.tapWater()
        if (roomTarget === 'sail') sail()
        if (roomTarget === 'coast-seat') changeCoastStage('seated')
        if (roomTarget === 'coast-observatory') enterObservatory()
        if (roomTarget === 'coast-crab') setCrabHidden(hidden => !hidden)
        return
      }
      if (roomTarget === 'shade') {
        coastFocus.current = 'shade'
        return changeCoastStage('shade')
      }
      if (roomTarget === 'bread-window') return openBreadWindow()
      if (roomTarget === 'bread-cover') return uncoverBread()
      if (roomTarget === 'bread-light' || roomTarget === 'bread-dark') return takeBread(Number(roomTarget === 'bread-dark'))
      if (stateRef.current.atBreadWindow) return
      if (roomTarget === 'pet') return cat.changePose()
      if (roomTarget === 'planter') {
        houseActions.current.onGreenhousePlanter?.()
        return houseActions.current.onOpenGarden?.()
      }
      if (roomTarget === 'seat') return houseActions.current.onGreenhouseSeat?.()
      if (roomTarget === 'chime') return houseActions.current.onGreenhouseChime?.()
      if (roomTarget === 'bottle-tide') return openBottleTide()
      if (roomTarget) {
        return houseActions.current.onHouseFloor?.(roomTarget === 'stairs'
          ? floor === 'greenhouse' ? 'study' : 'greenhouse'
          : roomTarget)
      }
      if (floor === 'house' || floor === 'greenhouse') return
      const hit = raycaster.intersectObjects(interactables, false).find(canInteract)
      if (hit) {
        const { actionId } = hit.object.userData
        if (actionId === 'attic') return houseActions.current.onHouseFloor('attic')
        if (actionId === 'cat') {
          if(seasonRef.current.winter?.ready)return seasonRef.current.showWinter?.()
          if (stateRef.current.notebookUnread && !stateRef.current.visitorView) return onInteractRef.current?.('notebook')
          cat.changePose()
          return
        }
        if (actionId === 'lamp' && !stateRef.current.studyPhase) setLampOn((p) => !p)
        else if (actionId === 'floorLamp') setFloorLampOn((p) => !p)
        else if (actionId === 'candle') setCandleOn((p) => !p)
        else if (actionId === 'vinyl') setVinylSpinning((p) => !p)
        if (onInteractRef.current) onInteractRef.current(actionId)
      }
    }

    renderer.domElement.addEventListener('pointermove', handlePointerMove)
    const clearPointerTip = () => { outline.visible=false; setHoveredTip(null) }
    renderer.domElement.addEventListener('pointerleave', clearPointerTip)
    renderer.domElement.addEventListener('pointerdown', handlePointerDown)
    renderer.domElement.addEventListener('pointerup', handlePointerUp)

    // =========================================================================
    // 11. 相机预设与主动画循环
    // =========================================================================
    const desiredCamPos = new THREE.Vector3(13.5, 11, 15)
    const desiredTarget = new THREE.Vector3(-.2, 1.42, .15)
    let userDragging = false
    controls.addEventListener('start', () => {
      userDragging = true
    })

    let lastView
    let lastFloor
    let changingFloor = false
    let lastCoastStage
    let lastBreadNear
    let breadReturnView
    let walkElapsed = 0
    const homeEye = new THREE.Vector3(), homeAim = new THREE.Vector3()
    const walkPoint = new THREE.Vector2()
    const floorGroups = { room, model, upper, connector }
    let lastPlant
    let desiredFov = camera.fov
    let lastUnlockTs = 0
    let cameraNeedsFit = true

    const nightFog = new THREE.Color(0x2b2948)
    const dawnFog = new THREE.Color(0xe6cfc2)
    const nightDir = new THREE.Color(0xa6bcff)
    const sunset = new THREE.Color(0xff975b)
    const dawnDir = new THREE.Color(0xffe1bc)
    const nightHemiSky = new THREE.Color(0xb1b9f8)
    const dawnHemiSky = new THREE.Color(0xffe9d8)

    // Avoid compiling a large set of specular shader variants on CPU-only
    // renderers. Keep live colours, transparency, painted glass and morphs.
    const flatPaints = new Map()
    function softwarePaint(source) {
      if (!source?.isMeshStandardMaterial) return source
      if (!flatPaints.has(source)) {
        const paint = new THREE.MeshLambertMaterial()
        for (const key of ['color','emissive','emissiveMap','map','side','transparent','opacity',
          'depthWrite','vertexColors','alphaTest','alphaMap','flatShading','visible','toneMapped']) {
          paint[key] = source[key]
        }
        flatPaints.set(source, paint)
      }
      return flatPaints.get(source)
    }
    function drawPaintedView() {
      const restored = []
      scene.traverseVisible(node => {
        if (node.isMesh && node.material.isMeshStandardMaterial) {
          restored.push([node, node.material])
          node.material = softwarePaint(node.material)
        } else if ((node.isSpotLight || node.isPointLight) &&
          ![upperLights[1], floorLampLight, deskLampLight, candleLight].includes(node)) {
          restored.push([node, null])
          node.visible = false
        }
      })
      for (const [source, paint] of flatPaints) {
        paint.emissiveIntensity = source.emissiveIntensity
        paint.opacity = source.opacity
      }
      renderer.render(scene, camera)
      for (const [node, original] of restored) {
        if (original) node.material = original
        else node.visible = true
      }
    }

    // Keep the browser responsive if the software GPU has a long draw queue.
    let drawFence
    let animFrame = 0
    let lastFrame = 0
    let elapsed = 0
    let inViewport = true
    let contextLost = false
    // Pin the envelope to the front left corner of the writing desk as the camera moves.
    const deskLetterPoint = deskGroup.localToWorld(new THREE.Vector3(-1.38, 1.12, .57))
    const windowPoint = new THREE.Vector3(-HALF_W + .28, 2.55, -1.1)
    const bookmarkPoints = [
      new THREE.Vector3(1.02, 1.02, -2.93),
      new THREE.Vector3(-2.88, .96, 1.62),
      new THREE.Vector3(1.55, 1.7, -2.93),
    ]
    const projected = new THREE.Vector3()

    function positionOverlay(element, point) {
      if (!element || !point) return
      projected.copy(point).project(camera)
      element.style.left = `${50 + projected.x * 50}%`
      element.style.top = `${50 - projected.y * 50}%`
      element.style.visibility = projected.z < -1 || projected.z > 1 ||
        Math.abs(projected.x) > .96 || Math.abs(projected.y) > .90 ? 'hidden' : 'visible'
    }

    let daylight = THREE.MathUtils.clamp(stateRef.current.goodScore / 100, 0, 1)
    let deskDim = 0
    let nightMix = 0
    let oldPoolIntensity = 0
    let catShadowParts = 0
    let drawnProgress = stateRef.current.milkTeaProgress / 100
    let lastHomeworkLeft
    let painted = false
    const burstOrigin = new THREE.Vector3()
    const showcaseEntries = Object.entries(rewardNodes)

    // ResizeObserver runs after frame callbacks. Changing the drawing buffer
    // there clears the just-rendered room before the browser presents it.
    let resizePending = false
    const handleResize = () => { resizePending = true }
    const fitDrawingBuffer = () => {
      resizePending = false
      const w = container.clientWidth
      const h = container.clientHeight
      if (!w || !h || (w === width && h === height)) return
      width = w
      height = h
      renderer.setSize(w, h, false)
      camera.aspect = w / h
      camera.updateProjectionMatrix()
      cameraNeedsFit = true
    }

    const animate = (now) => {
      animFrame = requestAnimationFrame(animate)
      const reduced = motion.matches
      const navigating = stateRef.current.houseFloor !== lastFloor || stateRef.current.cameraView !== lastView || stateRef.current.coastStage !== lastCoastStage
      const frameInterval = reduced ? (software ? 400 : 80) : software ? 80 : economical ? 31 : 0
      if (!navigating && lastFrame && now - lastFrame < frameInterval) return
      if (drawFence && !contextLost) {
        if (gl.clientWaitSync(drawFence, 0, 0) === gl.TIMEOUT_EXPIRED) return
        gl.deleteSync(drawFence)
        drawFence = null
      }
      if (resizePending) fitDrawingBuffer()
      const sinceFrame = lastFrame ? (now - lastFrame) / 1000 : 1 / 60
      const delta = Math.min(sinceFrame, .1)
      // A direct cut here avoids flying through the parasol and the slab.
      const cutToSea = stateRef.current.coastStage === 'shade' || lastCoastStage === 'shade'
      const throughWall = (stateRef.current.cameraView?.id === 'terrace') !== (lastView?.id === 'terrace')
      const cameraBlend = cutToSea || throughWall || reduced || software || !painted ? 1 : 1 - Math.exp(-10 * Math.min(sinceFrame, .28))
      lastFrame = now
      elapsed += delta
      const t = elapsed
      const ease = reduced || !painted ? 1 : 1 - Math.exp(-delta * 6)
      const {
        goodScore: score,
        isFocusMode: focusing,
        homeworkLeft: hwLeft,
        unlockedIds: unlocked,
        milkTeaProgress: teaProgress,
        hasMilkTeaCoupon: teaAvailable,
        lampOn: isLampOn,
        studyPhase: phase,
        floorLampOn: isFloorLampOn,
        candleOn: isCandleOn,
        vinylSpinning: isVinylSpinning,
        cameraView: view,
        houseFloor: floor,
        coastStage: coast, atBreadWindow: breadNear, breadRevealedAt, breadTaken,
        highTide: tideIsHigh,
        crabHidden: crabInShell,
        greenhousePlant: plant,
        greenhouseChime: chime,
      } = stateRef.current

      const festival=seasonRef.current.winter
      const worn=festival?.equipped
      cat.group.userData.scarf=worn?.includes('box-6')
      sleigh.visible=!!worn?.includes('box-5')
      chocolate.visible=!!worn?.includes('box-3')
      chocolate.position.set(teaAvailable ? .51 : 1.18,1.038,teaAvailable ? -.404 : .26)
      pine.visible=bulbs.visible=upperBulbs.visible=frosty.visible=blossom.visible=!!festival?.active
      if(pine.visible)pine.hang(festival.hung,reduced?0:t)
      cat.group.userData.festive=pine.visible
      cat.group.userData.delivery=!!festival?.ready
      const mail = festival?.ready || (stateRef.current.notebookUnread && !stateRef.current.notebookOpen && !focusing)
      letter.visible = mail && !festival?.ready
      const garden = floor === 'greenhouse'
      const catPerch = garden ? upper.group : focusing || mail || (phase && isLampOn) ? deskGroup : windowPerch
      const catMoved = cat.group.parent !== catPerch
      if (catMoved) {
        catPerch.add(cat.group)
        if (catPerch === deskGroup) {
          cat.group.position.set(DESK_CAT_REST.x, DESK_CAT_REST.y, DESK_CAT_REST.z)
          cat.group.scale.setScalar(0.78)
        } else {
          cat.group.position.set(-.3, -1.296, .12)
          cat.group.scale.setScalar(1)
        }
        renderer.shadowMap.needsUpdate = true
      }
      const walk = prowl(t, reduced || focusing || mail || view?.id === 'cat', garden ? 2.32 : .34, garden ? .32 : 0)
      if (garden) {
        cat.group.position.set(3.5 - walk.offset, .47 + walk.rise, 1.53 + Math.min(.51,walk.offset))
        cat.group.rotation.y = walk.reverse ? 0 : Math.PI + .17
      } else {
        cat.group.rotation.y = walk.reverse ? Math.PI : 0
        if (catPerch === deskGroup) cat.group.position.set(DESK_CAT_REST.x + walk.offset, DESK_CAT_REST.y + walk.rise, DESK_CAT_REST.z)
        else cat.group.position.set(-.34 + walk.offset, -1.296 + walk.rise, .12)
      }
      cat.update(focusing || walk.asleep, t, reduced, ease, walk.stride)
      const deskTeaChanged = deskTea.visible !== teaAvailable
      if (deskTeaChanged) renderer.shadowMap.needsUpdate = true
      deskTea.visible = teaAvailable
      mug.visible = mugHandle.visible = !teaAvailable && !chocolate.visible

      // 1. 昼夜室外与室内全局光影过渡
      const targetDaylight = phase ? stateRef.current.light * (1 - .21 * WEATHER[stateRef.current.weather].cover) : THREE.MathUtils.clamp(score / 100, 0, 1)
      deskDim += ((phase && isLampOn ? 1 : 0) - deskDim) * ease
      const roomLight = 1 - deskDim * .36
      const quietNight = phase === 'night' && isLampOn && (!floor || floor === 'study') && view?.id !== 'terrace' && !coast
      nightMix += ((quietNight ? 1 : 0) - nightMix) * ease
      if (nightMix < .001 && !quietNight) nightMix = 0
      const ambientLight = roomLight * (1 - .43 * nightMix)
      const secondaryLight = roomLight * (1 - .78 * nightMix)
      const shadeRefresh = catMoved || catShadowParts !== cat.group.children.length ||
        deskTeaChanged || hwLeft !== lastHomeworkLeft || !painted
      daylight += (targetDaylight - daylight) * ease
      const terraceWeather = view?.id === 'terrace' && (!floor || floor === 'study') && !coast
      const kind = stateRef.current.weather
      if (terraceWeather) outdoor.update(reduced ? 0 : t, daylight, connected ? WEATHER[kind].cover : 0)
      scene.fog.color.lerpColors(nightFog, dawnFog, daylight)
      dirLight.color.lerpColors(nightDir, dawnDir, daylight)
      dirLight.color.lerp(sunset, Math.max(0, 1 - Math.abs(daylight - .36) * 2.8))
      dirLight.intensity = (.87 + daylight * .94) * ambientLight
      hemiLight.color.lerpColors(nightHemiSky, dawnHemiSky, daylight)
      hemiLight.intensity = (.62 + daylight * .44) * ambientLight
      hemiLight.groundColor.setHex(0x77698a)
      scene.environmentIntensity = (.38 + daylight * .21) * roomLight * (1 - .37 * nightMix)
      if (coastFill) {
        const coastView = floor === 'house' || Boolean(coast)
        coastFill.visible = coastView
        if (coastView) {
          exterior.flowerPath.setLight(daylight)
          const twilight = 1 - daylight
          coastFill.intensity = .28 + twilight * .39
          dirLight.color.lerp(coastSunTint, .36)
          dirLight.intensity = software ? 1.42 + daylight * .96 : 1.23 + daylight * .66
          hemiLight.color.lerp(coastSkyTint, .56)
          hemiLight.groundColor.setHex(0xa58d95)
          hemiLight.intensity = software ? 1.14 + daylight * .84 : .75 + daylight * .34
          scene.environmentIntensity = .51 + daylight * .10
          const dimming = twilight * lagoon.progress()
          if (dimming) {
            // Keep the lighthouse lens warm against moonlit sand.
            coastFill.intensity *= 1 - .9 * dimming
            dirLight.intensity *= 1 - .72 * dimming
            hemiLight.intensity *= 1 - .5 * dimming
            scene.environmentIntensity *= 1 - .84 * dimming
          }
        }
      }
      weatherField?.update(kind, floor === 'house' || coast ? 'shore' : terraceWeather ? 'terrace' : floor,
        t, daylight, reduced, scene.fog, dirLight, hemiLight)
      const facingHome = floor === 'house' || Boolean(coast)
      windowWash.visible = (facingHome || isLampOn) && daylight < .7 && !terraceWeather
      windowWash.material.opacity = (facingHome ? .73 : .82) * (1 - daylight)
      westWash.visible = facingHome && windowWash.visible
      westWash.material.opacity = windowWash.material.opacity * .72
      if (exterior && facingHome) {
        breadWindow.update({ weather: kind, phase, daylight, time: t, now, delta, reduced, revealedAt: breadRevealedAt, taken: breadTaken })
      }
      if (lagoon && (facingHome || lastCoastStage)) {
        const arrived = lagoon.arrived()
        lagoon.update(sinceFrame, daylight, reduced, coast, pine.visible)
        if (coast === 'lagoon' && !arrived && lagoon.arrived()) setLanded(true)
        if (coast === 'from-jetty' && lagoon.atBench()) {
          coastFocus.current = 'lagoon-entry'
          onCoastStage?.(current => current === 'from-jetty' ? 'bench' : current)
        }
      }
      exterior?.cove.update(coast === 'shade', now, stateRef.current.gust, reduced)
      exterior?.observatory.update(coast === 'observatory' && tideIsHigh, crabInShell, t, ease, reduced)
      for (const sconce of sconces) sconce.intensity = (3.8 - daylight * 2.7) * secondaryLight
      accentGlass.emissiveIntensity = (1.13 - daylight * .77) * secondaryLight
      showcaseLightA.intensity = showcaseLightB.intensity = 2.4 * (1 - .93 * nightMix)
      if (upper) {
        for (const light of upperLights) light.intensity = 13 - daylight * 11
        upper.luminous.emissiveIntensity = 1.45 - daylight * 1.06
        upper.roundWindow.material.color.setHex(phase === 'night' ? 0x435e90 : phase === 'dusk' ? 0xc694a5 : 0xadcbd4)
        upper.tideBottle?.setLight(daylight)
      }
      if (upper?.group.visible) {
        upper.windChime.visible = Boolean(chime?.enabled)
        upper.chimeStar.visible = floor === 'greenhouse' && Boolean(chime?.unread)
        upper.chimeStar.scale.setScalar(reduced ? 1 : 1 + Math.sin(t * 2.15) * .15)
        const age = chime?.pulse ? Math.max(0, (Date.now() - chime.pulse) / 1000) : Infinity
        upper.chimePivot.rotation.z = !reduced && age < 2.1 ? Math.sin(age * 7.2) * .32 * Math.exp(-age * 1.65) : 0
      }
      if (upper && plant !== lastPlant) {
        lastPlant = plant
        upper.setPlant(plant?.species, plant?.level ?? 0, plant?.wet, plant?.variant)
        exterior.flowerPath.setBloom(plant?.level === 4 ? plant.species : null, plant?.variant)
        renderer.shadowMap.needsUpdate = true
      }
      upper?.grow(reduced)

      // 2. 室内三大交互灯源平滑过渡
      const targetDeskLamp = !phase && isLampOn ? (focusing ? 4.8 : 3.5) : 0.0
      oldPoolIntensity += ((phase && isLampOn ? 8.6 : 0) - oldPoolIntensity) * ease
      const useNightKey = nightMix > 0
      if (useNightKey && (!nightDeskKey.visible || shadeRefresh)) {
        nightDeskKey.shadow.needsUpdate = true
        renderer.shadowMap.needsUpdate = true
        catShadowParts = cat.group.children.length
      }
      nightDeskKey.visible = useNightKey
      nightDeskKey.intensity = 10.8 * nightMix
      deskBounce.intensity = .76 * nightMix
      windowMoon.intensity = 4.9 * nightMix
      lampPool.intensity = facingHome ? (1 - daylight) * 3.1 + deskDim * 2.6 : oldPoolIntensity * (1 - nightMix)
      deskLampLight.intensity += (targetDeskLamp - deskLampLight.intensity) * ease
      lampShadeMat.emissiveIntensity += ((isLampOn ? 0.95 : 0.05) - lampShadeMat.emissiveIntensity) * ease

      const targetFloorLamp = isFloorLampOn ? 3.65 * secondaryLight : 0.0
      floorLampLight.intensity += (targetFloorLamp - floorLampLight.intensity) * ease
      flBulbMat.emissiveIntensity += ((isFloorLampOn ? 1.65 * (1 - .78 * nightMix) : 0.08) - flBulbMat.emissiveIntensity) * ease

      candleFlame.visible = isCandleOn
      if (isCandleOn && !reduced) {
        candleFlame.scale.set(
          1 + Math.sin(t * 14) * 0.08,
          1 + Math.sin(t * 19 + 1) * 0.14,
          1 + Math.cos(t * 12) * 0.08
        )
        candleLight.intensity = (1.15 + Math.sin(t * 11) * 0.15) * secondaryLight
      } else {
        candleLight.intensity += ((isCandleOn ? 1.15 * (1 - .78 * nightMix) : 0) - candleLight.intensity) * ease
      }

      // 3. 黑胶唱片旋转 & 壁钟实时走时
      if (isVinylSpinning && !reduced) recordDisc.rotation.y -= delta * 1.5
      const wallTime = new Date()
      updateCalendar(new Date(wallTime.getTime()+28800000).toISOString().slice(0,10))
      const sec = wallTime.getSeconds() + (reduced ? 0 : wallTime.getMilliseconds() / 1000)
      const min = wallTime.getMinutes() + sec / 60
      const hr = (wallTime.getHours() % 12) + min / 60
      secHand.rotation.z = -(sec / 60) * Math.PI * 2
      minHand.rotation.z = -(min / 60) * Math.PI * 2
      hourHand.rotation.z = -(hr / 12) * Math.PI * 2

      // 4. 作业本堆随未完成数量动态整理
      bookMeshes.forEach((b, i) => {
        const messy = i < hwLeft
        const targetRot = messy ? (i % 2 === 0 ? 0.2 : -0.24) : 0.015 * (i - 2.5)
        const targetX = messy ? (i % 2 === 0 ? .03 : -.03) : 0
        b.rotation.y += (targetRot - b.rotation.y) * ease
        b.position.x += (targetX - b.position.x) * ease
      })

      // 5. 黄铜沙漏专注流沙与悬浮特效
      // Warm just the brass hourglass, independent of the reading lamp.
      hgGlassMat.emissiveIntensity += ((focusing ? .48 : 0) - hgGlassMat.emissiveIntensity) * ease
      sandStream.visible = focusing
      if (focusing && !reduced) {
        hourglassGroup.rotation.y = t * 1.1
        hourglassGroup.position.y = 1.07 + Math.sin(t * 2.5) * 0.03
        sandMat.emissiveIntensity = .86 + Math.sin(t * 1.3) * .08
      } else {
        hourglassGroup.position.y += (1.028 - hourglassGroup.position.y) * ease
        sandMat.emissiveIntensity += ((focusing ? 0.72 : 0.2) - sandMat.emissiveIntensity) * ease
      }

      // 6. 右侧 4 座奖励展柜：锁定封印光环 & 解锁玻璃罩升起消散动画
      drawnProgress += (teaProgress / 100 - drawnProgress) * ease
      progressGeo.setDrawRange(0, Math.round(drawnProgress * progressSegments) * 6)
      progressMat.opacity = teaProgress >= 100 && !reduced ? 0.82 + Math.sin(t * 2.7) * 0.17 : 0.9

      const activeUnlock = unlockAnimRef.current
      const unlockElapsed = activeUnlock.id ? (now - activeUnlock.startTime) / 1000 : 99
      const revealing = !reduced && unlockElapsed >= 0 && unlockElapsed < 2.5

      showcaseEntries.forEach(([id, node]) => {
        const isUnlocked = unlocked.includes(id)
        const isJustUnlocking = revealing && activeUnlock.id === id

        if (node.ring && !reduced) node.ring.rotation.z = t * (isJustUnlocking ? 5.5 : 0.65)

        if (isJustUnlocking) {
          const p = Math.min(1, unlockElapsed / 1.4)
          node.cloche.visible = p < 0.98
          node.cloche.position.y = 0.045 + p * 1.45
          node.cloche.scale.setScalar(1 + p * 0.16)
          node.model.position.y = 0.05 + Math.sin(Math.min(1, unlockElapsed / 2.3) * Math.PI) * 0.38
          node.model.rotation.y = unlockElapsed * 2.8
        } else if (isUnlocked) {
          node.cloche.visible = false
          node.model.position.y = reduced ? 0.06 : 0.06 + Math.sin(t * 2.0 + node.slot.position.z) * 0.025
          node.model.rotation.y = reduced ? 0 : t * 0.52
        } else {
          node.cloche.visible = true
          node.cloche.position.y = 0.045
          node.cloche.scale.setScalar(1)
          node.model.position.y = 0.05
          node.model.rotation.y = 0
        }
      })

      // 7. 解锁爆发星尘粒子动画
      burstPoints.visible = revealing && unlockElapsed < 2.3
      if (burstPoints.visible) {
        const targetNode = rewardNodes[activeUnlock.id]
        if (targetNode) {
          targetNode.slot.getWorldPosition(burstOrigin)
          const posAttr = burstGeo.attributes.position
          for (let i = 0; i < burstCount; i++) {
            const v = burstVel[i]
            posAttr.setXYZ(
              i,
              burstOrigin.x + v.vx * unlockElapsed * 0.7,
              burstOrigin.y + 0.25 + v.vy * unlockElapsed * 0.9 - 0.38 * unlockElapsed * unlockElapsed,
              burstOrigin.z + v.vz * unlockElapsed * 0.7
            )
          }
          posAttr.needsUpdate = true
          burstMat.opacity = Math.max(0, 1 - unlockElapsed / 2.2)
        }
      } else {
        burstMat.opacity = 0
      }

      // 8. 室内氛围浮尘轻盈上升
      dustPoints.visible = !reduced
      if (dustPoints.visible) {
        const dAttr = dustGeo.attributes.position
        for (let i = 0; i < dustCount; i++) {
          const y = dAttr.getY(i) + delta * 0.144
          dAttr.setY(i, y > 4.6 ? 0.3 : y)
        }
        dAttr.needsUpdate = true
      }

      const settings = stateRef.current
      const actualArrival = settings.visitorActive || settings.visitorWaving
      lapScreen.visible = !actualArrival
      arrivalScreen.visible = actualArrival
      arrivalScreen.material = settings.visitorWaving ? greeting : arrival
      screenGlow.intensity = THREE.MathUtils.lerp(screenGlow.intensity, actualArrival ? .55 : 0, ease)
      if (visitMug.visible !== settings.visitorCup) {
        visitMug.visible = settings.visitorCup
        renderer.shadowMap.needsUpdate = true
      }
      bookmark.visible = settings.notebookUnread
      pageSpine.rotation.z = motion.matches ? 0 : THREE.MathUtils.lerp(pageSpine.rotation.z, settings.notebookOpen ? Math.PI * .97 : 0, 1 - Math.exp(-delta * 10))
      if (roomDecor && lastDecor !== settings.decor) {
        lastDecor = settings.decor
        roomDecor.show(lastDecor)
        rug.visible = !lastDecor?.rug
        pillow.visible = !lastDecor?.cushion
        windowDrapes[0].visible = windowDrapes[1].visible = lastDecor?.window !== 'linen-curtain'
        renderer.shadowMap.needsUpdate = true
      }

      // 9. 相机预设平滑过渡
      if (view !== lastView || floor !== lastFloor || coast !== lastCoastStage || breadNear !== lastBreadNear || activeUnlock.startTime !== lastUnlockTs ||
        cameraNeedsFit || (view?.id === 'cat' && catMoved)) {
        const preset = view?.id ?? 'overview'
        const terrace = preset === 'terrace' && (!floor || floor === 'study') && !coast
        const overview = floor === 'house' && !coast && !breadNear
        outdoor.setVisible(terrace, overview)
        if (loft) {
          loft.group.visible = loft.stairs.visible = overview
          loft.entry.visible = overview || (floor==='greenhouse' && preset==='overview')
        }
        if (!upper) model.visible = !terrace
        controls.minDistance = preset === 'cat' ? 1.18 : preset === 'planter' ? 1.45 : 4.2
        controls.maxPolarAngle = preset === 'skylight' ? Math.PI * .73 : Math.PI / 2.08
        if (floor === 'house' || coast) lagoon?.prepare()
        if (exterior) exterior.group.visible = floor === 'house' || Boolean(coast)
        controls.enabled = !coast && !breadNear
        controls.maxDistance = floor === 'house' ? 62 : 60
        controls.enablePan = floor !== 'house'
        controls.minPolarAngle = floor === 'house' ? .62 : Math.PI / 8
        if (floor === 'house') {
          controls.minDistance = 13
          controls.maxPolarAngle = 1.37
        }
        desiredFov = preset === 'overview' || floor === 'house' ? 34 : 38
        renderer.shadowMap.needsUpdate = true
        const newUnlock = activeUnlock.startTime !== lastUnlockTs
        lastView = view
        if (floor !== lastFloor) { outline.visible=false; setHoveredTip(null); changingFloor = lastFloor !== undefined }
        lastFloor = floor
        if (coast === 'walking' && coast !== lastCoastStage) walkElapsed = 0
        if (coast === 'homeward' && lastCoastStage !== 'walking' && lastCoastStage !== 'homeward') walkElapsed = 1
        lastCoastStage = coast
        lastUnlockTs = activeUnlock.startTime
        cameraNeedsFit = false
        userDragging = false
        const returningFromBread = lastBreadNear && !breadNear && floor === 'house' && !coast
        if (breadNear && !lastBreadNear) {
          breadReturnView = { position: camera.position.clone(), target: controls.target.clone(), fov: camera.fov }
          // Finish any remaining orbit inertia before starting the close-up.
          controls.enableDamping = false
          controls.update()
          controls.enableDamping = true
        }
        lastBreadNear = breadNear

        if (breadNear) {
          desiredCamPos.copy(compact ? breadWindow.compactView : breadWindow.view)
          desiredTarget.copy(breadWindow.focus)
          desiredFov = Math.max(43, THREE.MathUtils.radToDeg(2 * Math.atan(.48 / camera.aspect)))
        } else if (returningFromBread && breadReturnView) {
          desiredCamPos.copy(breadReturnView.position)
          desiredTarget.copy(breadReturnView.target)
          desiredFov = breadReturnView.fov
        } else if (coast === 'shade') {
          desiredCamPos.copy(exterior.cove.view)
          desiredTarget.copy(exterior.cove.focus)
          desiredFov = Math.max(68, THREE.MathUtils.radToDeg(2 * Math.atan(.36 / camera.aspect)))
        } else if (coast === 'seated') {
          desiredCamPos.copy(exterior.seatedView)
          desiredTarget.set(1.12, 2.94, 1.35)
          desiredFov = Math.max(50, THREE.MathUtils.radToDeg(2 * Math.atan(.601 / camera.aspect)))
        } else if (coast === 'observatory') {
          desiredCamPos.copy(exterior.observatory.view)
          desiredTarget.copy(exterior.observatory.focus)
          desiredFov = Math.max(38, THREE.MathUtils.radToDeg(2 * Math.atan(.31 / camera.aspect)))
        } else if (coast) {
          desiredCamPos.copy(exterior.benchView)
          desiredTarget.copy(exterior.benchFocus)
          desiredFov = Math.max(49, THREE.MathUtils.radToDeg(2 * Math.atan(.411 / camera.aspect)))
        } else if (floor === 'house') {
          desiredFov = frameCoast(desiredCamPos, desiredTarget, camera.aspect)
        } else if (floor === 'greenhouse') {
          desiredFov = frameGreenhouse(desiredCamPos, desiredTarget, preset, UPPER_FLOOR_Y, camera.aspect)
        } else if (newUnlock && revealing) {
          const rewardZ = rewardNodes[activeUnlock.id].slot.position.z + cabinetGroup.position.z
          desiredCamPos.set(0, 2.8, rewardZ + 2.1)
          desiredTarget.set(3.25, 1.5, rewardZ)
        } else if (preset === 'desk') {
          desiredCamPos.set(1.53, 3.22, 2.24)
          desiredTarget.set(-1.49, compact ? 1.49 : 1.35, -2.05)
        } else if (preset === 'notebook') {
          desiredCamPos.set(.75, 2.7, .02)
          desiredTarget.set(-1.12, 1.19, -1.88)
        } else if (preset === 'cat') {
          cat.group.getWorldPosition(desiredTarget)
          desiredTarget.y += .19
          const atDesk = catPerch === deskGroup
          desiredCamPos.copy(desiredTarget)
          desiredCamPos.x += atDesk ? .80 : 2.08
          desiredCamPos.y += atDesk ? .485 : .68
          desiredCamPos.z += atDesk ? 1.74 : .81
        } else if (preset === 'decor-rug') {
          desiredCamPos.set(3.3, 5.6, 5.1)
          desiredTarget.set(-1.35, .56, .95)
        } else if (preset === 'decor-window') {
          desiredCamPos.set(.48, 3.45, .92)
          desiredTarget.set(-4.01, 2.44, -1.34)
        } else if (preset === 'decor-cushion') {
          desiredCamPos.set(.69, 2.3, 3.52)
          desiredTarget.set(-2.5, .78, 1.41)
        } else if (preset === 'showcase') {
          desiredCamPos.set(-1.91, 3.33, 1.82)
          desiredTarget.set(3.28, 1.44, .08)
          desiredFov = Math.max(40, THREE.MathUtils.radToDeg(2 * Math.atan(.426 / camera.aspect)))
        } else if (preset === 'terrace') {
          desiredCamPos.set(-4.97, 1.982, 4.32)
          desiredTarget.set(-5.96, .97, .09)
          desiredFov = 43
        } else {
          desiredCamPos.set(13.5, 11, 15)
          desiredTarget.set(-.23, compact ? 1.88 : 1.53, .15)
        }
        const fixedShot = (floor === 'greenhouse' && preset !== 'overview') || terrace || preset === 'showcase'
        const fitScale = floor === 'house' ? 1
          : fixedShot ? 1
          : preset === 'overview' ? THREE.MathUtils.clamp(1.08 / camera.aspect, 1.07, 2.65)
          : THREE.MathUtils.clamp(1.15 / camera.aspect, 1, 1.35)
        if (!coast && !breadNear && !returningFromBread) desiredCamPos.sub(desiredTarget).multiplyScalar(fitScale).add(desiredTarget)
      }

      if (coast === 'lagoon' || coast === 'from-jetty') {
        desiredFov = lagoon.frame(desiredCamPos, desiredTarget, camera.aspect)
      }
      if (coast === 'walking' || coast === 'homeward') {
        const back = coast === 'homeward'
        const step = sinceFrame / (back ? 4.9 : 6)
        walkElapsed = reduced ? Number(!back) : THREE.MathUtils.clamp(walkElapsed + (back ? -step : step), 0, 1)
        const start = THREE.MathUtils.smoothstep(walkElapsed, 0, .23)
        const end = THREE.MathUtils.smoothstep(walkElapsed, .59, 1)
        const overview = frameCoast(homeEye, homeAim, camera.aspect)
        exterior.walk.getPointAt(THREE.MathUtils.smoothstep(walkElapsed, .13, .93), walkPoint)
        desiredCamPos.set(walkPoint.x + 2.15, 3.6, walkPoint.y + 5.12)
          .lerp(homeEye, 1-start).lerp(exterior.benchView, end)
        desiredTarget.set(walkPoint.x + .74, .38, walkPoint.y - .42)
          .lerp(homeAim, 1-start).lerp(exterior.benchFocus, end)
        desiredFov = THREE.MathUtils.lerp(overview, Math.max(49, THREE.MathUtils.radToDeg(2*Math.atan(.411/camera.aspect))), start)
        if (back ? walkElapsed === 0 : walkElapsed === 1) {
          coastFocus.current = back ? 'home' : 'lagoon-entry'
          onCoastStage?.(current => current === coast ? (back ? null : 'bench') : current)
        }
      }
      if (!userDragging) {
        camera.position.lerp(desiredCamPos, cameraBlend)
        controls.target.lerp(desiredTarget, cameraBlend)
      }
      if (Math.abs(camera.fov - desiredFov) > .02) {
        camera.fov = THREE.MathUtils.lerp(camera.fov, desiredFov, cameraBlend)
        camera.updateProjectionMatrix()
      }
      if (upper) {
        // Panning or moving between close-ups on one floor must never
        // bring the other storey back into the scene.
        if (userDragging || controls.target.distanceToSquared(desiredTarget) < .024) changingFloor = false
        if (showFloors(floorGroups, floor, coast, terraceWeather, !changingFloor)) renderer.shadowMap.needsUpdate = true
      }
      if (lastHomeworkLeft !== hwLeft) {
        renderer.shadowMap.needsUpdate = true
        lastHomeworkLeft = hwLeft
      }

      if (coast || breadNear) camera.lookAt(controls.target)
      else controls.update()
      if (settings.windowOverlay || settings.bookmarkOverlay || deskEnvelopeRef.current) {
        camera.updateMatrixWorld()
        if (deskEnvelopeRef.current) positionOverlay(deskEnvelopeRef.current, deskLetterPoint)
        if (settings.windowOverlay) positionOverlay(windowOverlayRef.current, windowPoint)
        if (settings.bookmarkOverlay) positionOverlay(bookmarkOverlayRef.current, bookmarkPoints[settings.bookmarkSpot])
      }
      // Fixed world fog used to bleach the model at the long portrait
      // camera distance. Bound aerial perspective by the size of the shot,
      // leaving the terrace and the existing weather contrast intact.
      if (connected && !terraceWeather) {
        const haze = floor === 'house' || coast ? WEATHER[kind].cover : 0
        scene.fog.density = Math.min(scene.fog.density,
          (.105 + haze * .45) / Math.max(1, camera.position.distanceTo(controls.target)))
      }
      if (software) {
        drawPaintedView()
        drawFence = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0)
        gl.flush()
      } else renderer.render(scene, camera)
      if (!painted) {
        painted = true
        setModelReady(true)
      }
    }

    photoRef.current = () => {
      if (contextLost || !painted) return false
      if (software) drawPaintedView()
      else renderer.render(scene, camera)
      void souvenir(renderer.domElement, stateRef.current.light < .5)
      return true
    }
    const updateLoop = () => {
      const shouldRender = inViewport && !document.hidden && !contextLost && !renderPaused.current
      if (shouldRender && !animFrame) {
        lastFrame = 0
        animFrame = requestAnimationFrame(animate)
      } else if (!shouldRender && animFrame) {
        cancelAnimationFrame(animFrame)
        animFrame = 0
      }
    }

    const handleContextLost = (event) => {
      event.preventDefault()
      contextLost = true
      drawFence = null
      updateLoop()
      setSceneUnavailable(true)
      setModelReady(false)
      painted = false
    }
    const handleContextRestored = () => {
      const restoredEnvironment = new RoomEnvironment()
      environmentTarget?.dispose()
      environmentTarget = pmrem?.fromScene(restoredEnvironment, 0.04)
      scene.environment = environmentTarget?.texture ?? null
      restoredEnvironment.dispose()
      contextLost = false
      renderer.shadowMap.needsUpdate = true
      nightDeskKey.shadow.needsUpdate = true
      updateLoop()
      setSceneUnavailable(false)
    }
    const resizeObserver = new ResizeObserver(handleResize)
    const visibilityObserver = new IntersectionObserver(([entry]) => {
      inViewport = entry.isIntersecting
      updateLoop()
    })
    resizeObserver.observe(container)
    visibilityObserver.observe(container)
    document.addEventListener('visibilitychange', updateLoop)
    renderer.domElement.addEventListener('webglcontextlost', handleContextLost)
    renderer.domElement.addEventListener('webglcontextrestored', handleContextRestored)
    renderer.shadowMap.needsUpdate = true
    updateLoopRef.current = updateLoop
    updateLoop()

    return () => {
      photoRef.current = null
      updateLoopRef.current = null
      destroyed = true
      cat.dispose()
      cancelAnimationFrame(animFrame)
      resizeObserver.disconnect()
      visibilityObserver.disconnect()
      document.removeEventListener('visibilitychange', updateLoop)
      renderer.domElement.removeEventListener('webglcontextlost', handleContextLost)
      renderer.domElement.removeEventListener('webglcontextrestored', handleContextRestored)
      renderer.domElement.removeEventListener('pointermove', handlePointerMove)
      renderer.domElement.removeEventListener('pointerleave', clearPointerTip)
      renderer.domElement.removeEventListener('pointerdown', handlePointerDown)
      renderer.domElement.removeEventListener('pointerup', handlePointerUp)
      if (drawFence) gl.deleteSync(drawFence)
      controls.dispose()

      if (upper) {
        upper.dispose()
        scene.remove(upper.group)
      }
      lagoonRef.current = null
      lagoon?.dispose()
      loft?.dispose()
      exterior?.flowerPath.dispose()
      const resources = new Set()
      scene.traverse((object) => {
        if (object.geometry) resources.add(object.geometry)
        if (object.shadow) resources.add(object.shadow)
        if (object.isInstancedMesh) resources.add(object)
        if (!object.material) return
        for (const material of Array.isArray(object.material) ? object.material : [object.material]) {
          resources.add(material)
          for (const value of Object.values(material)) {
            if (value?.isTexture) resources.add(value)
          }
        }
      })
      resources.forEach((resource) => resource.dispose())
      for (const paint of flatPaints.values()) paint.dispose()
      for (const material of [arrival, greeting]) {
        if (!resources.has(material)) {
          material.map.dispose()
          material.dispose()
        }
      }
      environmentTarget?.dispose()
      pmrem?.dispose()
      renderer.dispose()
      if (container.contains(renderer.domElement)) {
        container.removeChild(renderer.domElement)
      }
    }
  }, [photoRef, sail, openBottleTide, changeCoastStage, enterObservatory, onCoastStage, openBreadWindow, uncoverBread, takeBread])

  const coastAction = {
    walking: [Footprints, '直接到长椅', 'bench'],
    bench: [Armchair, '坐下回望小屋', 'seated'],
    seated: [ArrowLeft, '起身回到长椅', 'bench'],
    'from-jetty': [Footprints, '直接到长椅', 'bench'],
    homeward: [House, '直接回家', null],
  }[coastStage] || [Footprints, '沿海散步', 'walking']
  const [CoastIcon, coastLabel, nextCoastStage] = coastAction
  const trailFlower = greenhousePlant?.level === 4 && FLOWERS[greenhousePlant.species]
  return (
    <div className="study-model relative w-full h-full select-none"
      data-bread={atBreadWindow ? '' : undefined} data-camera={cameraView?.id}
      onKeyDown={ atBreadWindow || resting || inLagoon ? (event) => {
        if (event.key === 'Escape') {
          event.stopPropagation()
          if (inLagoon) leaveLagoon()
          else if (resting) backToShore()
          else backFromBreadWindow()
        }
      } : undefined}
      data-floor={coastStage ? 'house' : houseFloor} data-coast={coastStage}
      data-tide={observing ? (highTide ? 'high' : 'low') : undefined}
      data-weather={houseFloor ? weather : undefined} data-light={visualPhase ?? (goodScore < 40 ? 'night' : 'day')}>
      {backdrop === 'paper' ? <HarbourSky /> : <BaySky light={Math.round(light*60)/60} weather={weather}/>}
      {houseFloor && <div className="coast-weather-sky" aria-hidden="true">
        {!outdoors && (weather === 'snow' || weather === 'rain') && <div className="window-precipitation" />}
      </div>}
      <div ref={containerRef} className="relative w-full h-full" role="region" aria-label={houseFloor ? '互动 3D 取寒小屋' : '互动 3D 书房'}
        data-webgl={modelReady ? 'ready' : undefined} />
      {sceneUnavailable && (
        <div data-lamp-lit={studyPhase && deskLamp ? true : undefined} className="room-fallback absolute inset-0 grid place-items-center px-6 text-center text-sm text-[#F4DCC4]">
          3D 场景暂不可用，手账、专注与兑换仍可使用。
        </div>
      )}

      {modelReady && !coastStage && !atBreadWindow && onCoastStage && (houseFloor === 'house' || houseFloor === 'study') && (
        <CoastRoutes key={houseFloor} trigger={routesRef} onChoose={chooseRoute} visitor={visitorView} />
      )}
      {modelReady && resting && (
        <section className="cove-pier" aria-label="伞下歇一会">
          <button type="button" ref={boatRef} className="coast-action" aria-disabled={gust != null} onClick={sail}>
            <Sailboat size={17} aria-hidden="true" />{gust == null ? '送一阵风' : '风吹过了'}
          </button>
          <button type="button" className="coast-action coast-action-quiet" onClick={backToShore}>
            <ArrowLeft size={16} aria-hidden="true"/>返回小屋
          </button>
        </section>
      )}
      {modelReady && inLagoon && (
        <section className="lagoon-controls" aria-label="鳐鱼浅湾">
          <button type="button" className="coast-action" onClick={leaveLagoon}>
            <ArrowLeft size={16} aria-hidden="true" />回到长椅
          </button>
          <button type="button" className="coast-action lagoon-touch" ref={coastActionRef}
            onClick={() => landed ? lagoonRef.current?.ripple() : lagoonRef.current?.skip()}>
            <Waves size={18} aria-hidden="true" />{landed ? '点点水面' : '直接到栈桥'}
          </button>
        </section>
      )}
      {modelReady && coastStage && !observing && !resting && !inLagoon && (
        <div className="absolute z-20 flex max-w-[calc(100%-1.5rem)] flex-wrap items-center justify-end gap-2 bottom-3 right-3 sm:bottom-5 sm:right-5">
          <span className="sr-only" role="status">
            {coastStage === 'homeward' ? '沿石径回家' : coastStage === 'from-jetty' ? '离开栈桥，沿路回到长椅' : coastStage === 'walking' ? '正沿着贝壳石径散步' : coastStage === 'bench' ? '到了灯塔旁的长椅' : coastStage === 'seated' ? '坐在长椅上回望小屋' : ''}
            {coastStage && trailFlower && `。路边开着${trailFlower.name}。`}
          </span>
          {coastStage === 'bench' && (
            <button type="button" ref={lagoonEntry} className="coast-action lagoon-touch" onClick={() => {
              coastFocus.current = 'lagoon'
              changeCoastStage('lagoon')
            }}>
              <Waves size={17} aria-hidden="true" />鳐鱼浅湾
            </button>
          )}
          {coastStage === 'bench' && (
            <button type="button" ref={observatoryEntry} className="coast-action tidepool-entry" onClick={enterObservatory}>
              <House className="size-4" aria-hidden="true" />去观察屋
            </button>
          )}
          <button type="button" ref={coastActionRef} className="coast-action" onClick={() => nextCoastStage ? changeCoastStage(nextCoastStage) : backToShore()}>
            <CoastIcon className="size-4" aria-hidden="true" />{coastLabel}
          </button>
          {['walking','bench','seated'].includes(coastStage) && (
            <button type="button" className="coast-action coast-action-quiet" onClick={() => {
              coastFocus.current = 'homeward'
              changeCoastStage('homeward')
            }}>沿石径回家</button>
          )}
        </div>
      )}

      {modelReady && atBreadWindow && (
          <section aria-label="潮汐面包窗" className="bread-window-controls">
            <div className="bread-window-choices">
              {breadRevealedAt === null ? (
                <button type="button" ref={breadStepRef} onClick={uncoverBread}>揭开木罩</button>
              ) : breadTaken === null ? (
                <>
                  <button type="button" ref={breadStepRef} onClick={() => takeBread(0)}>取浅烤吐司</button>
                  <button type="button" onClick={() => takeBread(1)}>取深烤吐司</button>
                </>
              ) : (
                <p ref={breadStepRef} tabIndex={-1}>盘里还留着一片{breadTaken === 0 ? '深' : '浅'}烤吐司。</p>
              )}
            </div>
            <button type="button" className="bread-window-back" onClick={backFromBreadWindow}>
              <ArrowLeft size={15} aria-hidden="true" />返回刚才的视角
            </button>
          </section>
      )}

      {modelReady && observing && (
        <section className="tidepool-panel" aria-labelledby="tidepool-heading">
          <div className="tidepool-panel-heading">
            <h2 id="tidepool-heading" ref={observatoryHeading} tabIndex={-1}>潮间带观察屋</h2>
            <button type="button" className="tidepool-back" onClick={leaveObservatory}>
              <ArrowLeft className="size-4" aria-hidden="true" />{routeFromSign ? '返回小屋' : '回到长椅'}
            </button>
          </div>
          <div className="tidepool-panel-actions">
            <div className="tidepool-level" role="group" aria-label="潮汐预览">
              <button type="button" aria-pressed={!highTide} onClick={() => setHighTide(false)}>退潮</button>
              <button type="button" aria-pressed={highTide} onClick={() => {
                setHighTide(true)
                setHoveredTip(null)
              }}>涨潮</button>
            </div>
            {!highTide && (
              <button type="button" className="tidepool-crab" onClick={toggleCrab}>
                {crabHidden ? '让寄居蟹探头' : '轻点寄居蟹'}
              </button>
            )}
          </div>
          <p role="status">{highTide ? '浪花拍到了木桩。' : crabHidden ? '寄居蟹缩回了壳里。' : '礁石露出水面，水洼边有一只寄居蟹。'}</p>
        </section>
      )}

      {houseFloor === 'greenhouse' && <BottleTideTrigger triggerRef={bottleTideTrigger} onClick={openBottleTide} />}
      {showBottleTide && <BottleTideDialog triggerRef={bottleTideTrigger} onClose={closeBottleTide} phase={studyPhase} />}

      {showDeskLetter && <button type="button" ref={deskEnvelopeRef} className="desk-inbox-letter"
        aria-label="打开桌边信封，查看收件箱" title="桌边有新信，打开收件箱" onClick={onOpenInbox}>
        <svg viewBox="0 0 44 32" aria-hidden="true">
          <path d="M3.5 5 Q3.5 3.5 5.5 3.5 H38 Q40 3.5 40 5.5 V26.5 Q40 28.5 38 28.5 H5.5 Q3.5 28.5 3.5 26.5Z" fill="#efd7ae" stroke="#846441" strokeWidth="1.4" />
          <path d="m5 26 13.3-11.4m20 11.4L25.7 14.7" fill="none" stroke="#c19e71" strokeWidth="1.1" />
          <path d="M4.4 4.9 20 17q2 1.5 4 0L39.4 4.9" fill="#fff0d2" stroke="#a7825c" strokeWidth="1.25" strokeLinejoin="round" />
          <path d="m22 13.4 2 .7 1.5 1.6-.1 2.1-1.2 1.6-2.3.8-2-.5-1.5-1.6.1-2.2 1.5-1.8Z" fill="#9e4e42" stroke="#824234" strokeWidth=".65" />
          <path d="m20.7 16.4 1 1.2 1.7-2" fill="none" stroke="#f3c6a1" strokeWidth=".8" />
        </svg>
      </button>}
      {windowOverlay && <div ref={windowOverlayRef} className="room-marker room-marker-window">{windowOverlay}</div>}
      {bookmarkOverlay && <div ref={bookmarkOverlayRef} className="room-marker room-marker-bookmark"
        data-spot={bookmarkSpot}>{bookmarkOverlay}</div>}

      {/* 3D 物体悬停优雅提示条 */}
      {hoveredTip && (hoveredTip.actionId !== 'desk-tea' || hasMilkTeaCoupon) && (
        <div className="pointer-events-none absolute bottom-16 left-1/2 -translate-x-1/2 z-20 animate-fade-up sm:bottom-[4.5rem]">
          <div className="px-4 py-2 rounded-full bg-[#18161F]/85 backdrop-blur-md border border-[#D6B07B]/40 text-[#F5EFE6] text-xs tracking-wide shadow-lg whitespace-nowrap">
            {hoveredTip.tip}
          </div>
        </div>
      )}
    </div>
  )
}

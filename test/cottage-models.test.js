import test from 'node:test'
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import * as T from 'three'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { batchPaint, batchSurfaces, applyPaintedGlass } from '../src/components/room3d/craft.js'
import { upholsteredBack } from '../src/components/room3d/furniture.js'
import { frameGreenhouse, showFloors } from '../src/components/room3d/houseView.js'
import { DRIFT_MS, makeSailCove } from '../src/components/room3d/sailCove.js'
import { createTidalBreadWindow } from '../src/components/room3d/tidalBreadWindow.js'
import { createTidepoolObservatory } from '../src/components/room3d/tidepoolObservatory.js'
import { UPPER_FLOOR_Y } from '../src/data/moonlightHouse.js'
import { atticCamera } from '../src/components/room3d/atticCamera.js'

test('loft orbit ignores jitter, releases drags without picking, and resets zoom and framing',()=>{
  const canvas=Object.assign(new EventTarget(),{clientWidth:900,clientHeight:700,setPointerCapture(){}})
  const reset=new EventTarget()
  const camera=new T.PerspectiveCamera(45,9/7,.05,50)
  let picks=0
  const controls=atticCamera(canvas,camera,reset,()=>picks++)
  const send=(type,x,id=1)=>canvas.dispatchEvent(Object.assign(new Event(type),{
    button:0,pointerId:id,clientX:x,clientY:120,
  }))
  controls.update(0)
  const start=camera.position.clone()
  send('pointerdown',100);send('pointerup',102)
  send('pointerdown',100);send('pointermove',280);send('pointerup',100)
  controls.update(0)
  assert.equal(picks,1)
  assert.ok(camera.position.distanceTo(start)>1)
  send('pointerdown',100);send('pointerdown',240,2);send('pointermove',330,2)
  send('pointerup',330,2);send('pointerup',100)
  controls.update(0)
  assert.equal(picks,1)
  assert.ok(camera.zoom>1)
  reset.dispatchEvent(new Event('click'))
  controls.update(0)
  assert.ok(camera.position.equals(start))
  assert.equal(camera.zoom,1)
  controls.dispose()
})

test('Blender loft retains open glazing, palette and independent interactive furniture', async () => {
  const { MeshoptDecoder } = await import('three/addons/libs/meshopt_decoder.module.js')
  const bytes = await readFile(new URL('../src/assets/moon-loft.glb', import.meta.url))
  const { scene } = await new GLTFLoader().setMeshoptDecoder(MeshoptDecoder)
    .parseAsync(bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.length), '')
  for (const name of ['Stair','Supports','Gallery','WindowGlow','Roof','Ceiling','Joinery','Settee','SetteeTrim','Prize']) {
    assert.ok(scene.getObjectByName(name)?.geometry.attributes.color, name)
  }
  scene.updateMatrixWorld(true)
  const stair=new T.Box3().setFromObject(scene.getObjectByName('Stair')).expandByObject(scene.getObjectByName('StairEntry'))
  assert.ok(stair.max.x>3 && stair.max.z>4 && stair.min.y< -3.45)
  const ray = new T.Raycaster(new T.Vector3(.41,4.38,0), new T.Vector3(0,0,-1))
  assert.equal(ray.intersectObject(scene.getObjectByName('Joinery')).length, 0)
  for (const [name,x,y] of [['Prize',2.95,2],['Settee',-3,.4]]) {
    ray.ray.origin.set(x,y,4)
    assert.ok(ray.intersectObject(scene.getObjectByName(name)).length, name)
  }
})

test('same-floor cuts keep the lamps, supports and plinth off the isolated greenhouse', () => {
  const room = new T.Group(), model = new T.Group()
  const upper = { group: new T.Group() }
  const connector = { structure: new T.Group(), supports: new T.Group(), cap: new T.Group() }
  const groups = { room, model, upper, connector }
  const visibility = () => [room, model, upper.group, connector.cap, connector.supports]
    .map(node => node.visible)
  showFloors(groups, 'study', null, false, true)
  assert.deepEqual(visibility(), [true, true, false, false, true])
  showFloors(groups, 'greenhouse', null, false, false)
  assert.ok(visibility().every(Boolean))
  showFloors(groups, 'greenhouse', null, false, true)
  const upstairs = [false, false, true, true, false]
  assert.deepEqual(visibility(), upstairs)
  model.visible = true
  assert.equal(showFloors(groups, 'greenhouse', null, false, true), true)
  assert.deepEqual(visibility(), upstairs)
  assert.equal(showFloors(groups, 'greenhouse', null, false, true), false)
  showFloors(groups, 'study', null, true, true)
  assert.equal(connector.structure.visible, false)
  assert.equal(model.visible, false)
  showFloors(groups, 'study', 'lagoon', false, true, true)
  assert.ok(visibility().every(value => !value))
  assert.equal(connector.structure.visible, false)
  showFloors(groups, 'study', 'bench', false, true)
  assert.equal(connector.structure.visible, true)
  assert.ok(visibility().every(Boolean))
  showFloors(groups, 'study', 'seated', false, true)
  assert.ok(visibility().every(Boolean))
})

test('roof ridge and pot rim fit the corresponding desktop and phone shots', () => {
  for (const aspect of [970 / 900, 390 / 388, 320 / 420]) {
    for (const view of ['skylight', 'planter']) {
      const target = new T.Vector3()
      const camera = new T.PerspectiveCamera(40, aspect, .05, 60)
      camera.fov = frameGreenhouse(camera.position, target, view, UPPER_FLOOR_Y, aspect)
      camera.lookAt(target)
      camera.updateMatrixWorld()
      camera.updateProjectionMatrix()
      const points = view === 'skylight' ? [[-2.39,4.52,-1.08],[-.15,3.2,-1.08]]
        : [[-2.86,1.36,-.28],[-1.69,1.36,-.28],[-2.25,.92,-.28]]
      for (const [x,y,z] of points) {
        const clip = new T.Vector3(x, UPPER_FLOOR_Y + y, z).project(camera)
        assert.ok(clip.toArray().every(n => Math.abs(n) < 1), view)
      }
      if (view === 'skylight') assert.ok(target.y > camera.position.y)
    }
  }
})

test('upholstered backs have inner and outer faces, a top roll and a closed underside', () => {
  const geometry = upholsteredBack(.389, .094, .57, Math.PI * .91, .027)
  const { position, normal } = geometry.attributes
  const directions = new Set()
  for (let i = 0; i < position.count; i++) {
    if (Math.abs(position.getX(i)) > .04) continue
    if (Math.abs(normal.getZ(i)) > .9) directions.add(normal.getZ(i) > 0 ? 'inside' : 'outside')
    if (Math.abs(normal.getY(i)) > .9) directions.add(normal.getY(i) > 0 ? 'top' : 'bottom')
  }
  assert.equal(directions.size, 4)
})

test('baking paint keeps the world pose, hidden pick proxies, glass and live textures', () => {
  const root = new T.Group()
  root.position.set(1, 2, -3)
  root.rotation.y = .3
  const box = new T.BoxGeometry()
  const solid = new T.Mesh(box, new T.MeshStandardMaterial({ color: 0xf14141 }))
  solid.position.set(2,1,0)
  const proxy = new T.Mesh(box, new T.MeshBasicMaterial({ visible: false }))
  solid.add(proxy)
  const glass = new T.Mesh(box, new T.MeshPhysicalMaterial({ transparent: true }))
  const wood = new T.MeshStandardMaterial({ map: new T.Texture() })
  root.add(solid, new T.Mesh(box, new T.MeshStandardMaterial()), glass, new T.Mesh(box, wood), new T.Mesh(box, wood))
  const before = proxy.getWorldPosition(new T.Vector3())
  batchPaint(root)
  batchSurfaces(root)
  assert.equal(root.children.length, 4)
  assert.equal(glass.parent, root)
  assert.equal(proxy.parent, root)
  assert.ok(proxy.getWorldPosition(new T.Vector3()).distanceTo(before) < .00001)
  assert.ok(root.children.some(node => node.material === wood && node.geometry.attributes.uv))
  assert.ok(root.children.some(node => node.material.vertexColors && node.geometry.attributes.color))
})

test('the jetty and two independently deformable rays survive Blender export', async () => {
  const data = await readFile(new URL('../src/assets/ray-lagoon.glb', import.meta.url))
  const { scene } = await new GLTFLoader().parseAsync(data.buffer.slice(data.byteOffset, data.byteOffset + data.byteLength), '')
  assert.ok(scene.getObjectByName('Jetty').isMesh)
  const adult = scene.getObjectByName('Adult'), calf = scene.getObjectByName('Calf')
  for (const ray of [adult, calf]) {
    assert.ok(ray.geometry.attributes.color)
    assert.deepEqual(ray.morphTargetDictionary, { Lift: 0, Follow: 1 })
  }
  adult.morphTargetInfluences[0] = 1
  assert.equal(calf.morphTargetInfluences[0], 0)
})

test('the sail, reflection and gust stay together and moor again on exit', () => {
  const cove = makeSailCove(-5.24, -.55, 5.92, 10.33, -1.15, -3.01)
  const { boat, shade } = cove
  const reflection = cove.group.getObjectByName('Painted waterline')
  const mooring = boat.position.clone()
  const base = reflection.position.clone()
  for (const mesh of [boat, shade, reflection]) {
    for (const attr of Object.values(mesh.geometry.attributes)) assert.ok(attr.array.every(Number.isFinite))
  }
  cove.update(true, DRIFT_MS / 2, 0, true)
  const idle = boat.position.clone()
  cove.update(true, DRIFT_MS / 2, 0, false)
  assert.ok(idle.distanceTo(boat.position) > 1)
  assert.equal(boat.position.x, reflection.position.x)
  assert.equal(boat.position.z, reflection.position.z)
  assert.equal(reflection.position.y, base.y)
  cove.update(false, DRIFT_MS / 2, 0, false)
  assert.ok(boat.position.equals(mooring))
  assert.ok(reflection.position.equals(base))
  assert.equal(reflection.scale.z, 1)
})

test('bread and crab retain independent interaction targets after batching', () => {
  const bakery = createTidalBreadWindow(0, 0, 0)
  const state = { weather:'sun', phase:'day', daylight:1, time:1, now:5, delta:.01, reduced:true }
  bakery.update({ ...state, revealedAt:null, taken:null })
  const closed = bakery.cover.position.clone()
  bakery.update({ ...state, revealedAt:1, taken:0 })
  assert.ok(!closed.equals(bakery.cover.position))
  assert.deepEqual(bakery.pieces.map(piece => piece.visible), [false, true])
  assert.ok(bakery.pieces.every(piece => piece.children.some(mesh => mesh.isMesh)))
  const pier = createTidepoolObservatory(8, -1, 2, () => 6)
  pier.update(true, true, 1, 1, true)
  assert.equal(pier.reef.visible, false)
  pier.update(false, false, 1, 1, true)
  assert.equal(pier.reef.visible, true)
  assert.ok(pier.reef.getObjectById(pier.crabTarget.id))
})

test('painted glass converts a shared transmissive material once and leaves opaque surfaces alone', () => {
  const group = new T.Group()
  const shared = new T.MeshPhysicalMaterial({ transmission:.75, opacity:.6, transparent:true })
  const paint = new T.MeshStandardMaterial({ color:0x2a4861 })
  const g = new T.BoxGeometry()
  for (const m of [shared, shared, paint]) group.add(new T.Mesh(g,m))
  applyPaintedGlass(group)
  assert.equal(shared.transmission, 0)
  assert.equal(shared.opacity, .6 * (1 - .75 * .78))
  assert.equal(shared.depthWrite, false)
  assert.equal(paint.opacity, 1)
  assert.equal(paint.depthWrite, true)
})

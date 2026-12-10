import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import daisyUrl from '../../assets/greenhouse-daisy.glb?url'
import hyacinthUrl from '../../assets/greenhouse-hyacinth.glb?url'

const bloomModels = { daisy: daisyUrl, hyacinth: hyacinthUrl }

export async function loadBloom(species) {
  if (!Object.hasOwn(bloomModels, species)) return null
  const { MeshoptDecoder } = await import('three/addons/libs/meshopt_decoder.module.js')
  const { scene } = await new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).loadAsync(bloomModels[species])
  return scene
}

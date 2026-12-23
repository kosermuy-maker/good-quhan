import { moonFlower } from './moonFlower'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import daisyUrl from '../../assets/greenhouse-daisy.glb?url'
import hyacinthUrl from '../../assets/greenhouse-hyacinth.glb?url'

const bloomModels = { daisy: daisyUrl, hyacinth: hyacinthUrl }

export async function loadBloom(species, variant = 0) {
  if (variant || !Object.hasOwn(bloomModels, species)) return moonFlower(species, 4, variant)
  const { MeshoptDecoder } = await import('three/addons/libs/meshopt_decoder.module.js')
  const { scene } = await new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).loadAsync(bloomModels[species])
  return scene
}

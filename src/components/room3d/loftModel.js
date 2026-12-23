import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import url from '../../assets/moon-loft.glb?url'

let source
function template() {
  // The two renderers keep separate scene trees but share one decoded asset.
  source ??= import('three/addons/libs/meshopt_decoder.module.js')
    .then(({MeshoptDecoder})=>new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).loadAsync(url))
    .then(({scene})=>scene)
    .catch(error=>{ source=undefined; throw error })
  return source
}

export function mountLoft(parent, overview, onReady, fallback, stairs, entry) {
  let disposed=false
  template().then(original=>{
    if(disposed)return
    const model=original.clone()
    const omit=overview ? ['Ceiling'] : ['Gallery','Roof','Stair','StairEntry','Supports','WindowGlow']
    for(const name of omit)model.getObjectByName(name)?.removeFromParent()
    if(overview){
      const stair=model.getObjectByName('Stair')
      stairs.add(stair)
      entry.add(model.getObjectByName('StairEntry'))
      parent.add(model.getObjectByName('Supports'))
      model.scale.set(.515,.63,.975)
      model.position.y=.15
    }
    parent.add(model)
    onReady(model)
  }).catch(error=>{
    if(disposed)return
    console.warn('阁楼模型加载失败，使用简化场景',error)
    fallback()
  })
  return ()=>{disposed=true}
}

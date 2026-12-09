import { createTideScene } from './scene.js'
import { CLOSE_BOTTLE_TIDE } from '../../src/data/bottleTide.js'

const embedded = window.parent !== window
if (embedded) {
  document.body.dataset.embed = 'true'
  window.addEventListener('keydown', (event) => {
    if (event.key !== 'Escape') return
    event.preventDefault()
    window.parent.postMessage(CLOSE_BOTTLE_TIDE, window.location.origin)
  })
}

const stage=document.querySelector('#stage')
const dispatch=document.querySelector('#dispatch-status')
const caption=document.querySelector('#scene-caption')
const letter=document.querySelector('#letter')
const letterTitle=document.querySelector('#letter-title')
const letterCopy=document.querySelector('#letter-copy')
const noteClose=document.querySelector('#close-letter')
const reset=document.querySelector('#reset')
const tip=document.querySelector('#viewer-tip')
const buttons=Object.fromEntries([...document.querySelectorAll('[data-action]')].map(button=>[button.dataset.action,button]))
const reduced=matchMedia('(prefers-reduced-motion: reduce)')
const state={night:new URLSearchParams(location.search).get('time')==='night',dive:false,lamp:false,opened:false,sailing:false}
let scene
let duskCaption=true
function tell(text){dispatch.textContent=text}
function showLetter(title,text){letterTitle.textContent=title;letterCopy.textContent=text;letter.hidden=false}
function syncCaption(){
  caption.textContent=state.dive ? '越过水线，去看潮水藏下的东西。'
    :state.night ? '天黑后，这片海也有自己的星星。'
      :duskCaption?'黄昏时，瓶口还留着一点太阳。':'小帆船靠岸了，窗里亮起一盏灯。'
}
function arrived() {
  if(!state.sailing)return
  state.sailing=false
  duskCaption=false
  buttons.boat.disabled=false
  buttons.boat.querySelector('strong').textContent='再寄一封'
  tell('帆船已靠岸，邮局的窗亮了。')
  showLetter('一张寄到岸上的明信片','收件人：今天的你。愿你忙完以后，还有一点时间听海。')
  syncCaption()
}
function action(type){
  if(type==='lamp'){
    state.lamp=!state.lamp
    scene?.setLamp(state.lamp)
    document.body.dataset.lamp=state.lamp
    buttons.lamp.setAttribute('aria-pressed',state.lamp)
    buttons.lamp.querySelector('strong').textContent=state.lamp?'熄灭灯塔':'点亮灯塔'
    tell(state.lamp?'灯塔亮了，海上有了回家的方向。':'灯塔熄了，海面安静下来。')
  }
  if(type==='boat'&&!state.sailing){
    const renderAvailable=scene && stage.dataset.ready==='true'
    if(renderAvailable&&!scene.launch())return
    state.sailing=true;buttons.boat.disabled=true
    buttons.boat.querySelector('strong').textContent='正在航行'
    document.body.dataset.launch='true'
    tell('信已折好，小船正在驶向码头。')
    if(!renderAvailable)window.setTimeout(arrived,reduced.matches?0:1400)
  }
  if(type==='chest'){
    state.opened=!state.opened
    scene?.setChest(state.opened)
    document.body.dataset.open=state.opened
    buttons.chest.setAttribute('aria-pressed',state.opened)
    buttons.chest.querySelector('strong').textContent=state.opened?'合上海底邮匣':'打开海底邮匣'
    if(state.opened) {
      tell('邮匣打开了，里面有一封未署名的信。')
      showLetter('一封潮水留下的信','不必总是往前赶。今天的潮水，也只是来这里住了一会儿。')
    } else tell('海底邮匣合上了。')
  }
}
for(const b of Object.values(buttons))b.addEventListener('click',()=>action(b.dataset.action))
const times=[...document.querySelectorAll('[data-time]')]
for(const b of times)b.addEventListener('click',()=>{
  state.night=b.dataset.time==='night';scene?.setNight(state.night);document.body.dataset.night=state.night
  for(const mode of times)mode.setAttribute('aria-pressed',mode===b)
  syncCaption()
})
document.body.dataset.night=state.night
for (const mode of times) mode.setAttribute('aria-pressed', (mode.dataset.time==='night')===state.night)
syncCaption()
const depths=[...document.querySelectorAll('[data-depth]')]
for(const b of depths)b.addEventListener('click',()=>{
  state.dive=b.dataset.depth==='floor';scene?.setDive(state.dive);document.body.dataset.dive=state.dive
  for(const mode of depths)mode.setAttribute('aria-pressed',mode===b)
  syncCaption()
})
noteClose.addEventListener('click',()=>{letter.hidden=true;buttons.chest.focus({preventScroll:true})})
reset.addEventListener('click',()=>scene?.reset())
function illustratedMode(){
  tip.textContent='插画模式 · 下方按钮仍可操作';reset.hidden=true
  if(state.sailing)window.setTimeout(arrived,350)
}
function renderedMode(){tip.textContent='拖动旋转 · 点击瓶里的物件';reset.hidden=false}
try {
  scene=createTideScene(stage,{embedded,onPick:action,onArrive:arrived,onLoad:renderedMode,onLost:illustratedMode})
  scene.setNight(state.night)
} catch (error) {
  console.warn('3D is unavailable; using illustrated mode.',error)
  stage.dataset.ready='false'
  stage.querySelector('canvas')?.remove()
  illustratedMode()
}

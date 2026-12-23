import {test} from 'node:test'
import assert from 'node:assert/strict'
import {getInitialState} from '../src/utils/storage.js'
import {christmas,start,end,season,ornaments,deck} from '../src/game/winter.js'
import {validLetter,winterAction} from '../server/winter.js'
import {studyView} from '../server/admin-view.js'

const first=()=>({...getInitialState(),points:300})
const step=(state,action,now=start,roll=10)=>winterAction(state,{day:season(state,now).day,...action},
  {now,id:crypto.randomUUID(),timeZone:'Asia/Shanghai',draw:(a,b)=>b===100?roll:a})
const letter={type:'winterLetter',previous:'',body:'private letter',at:christmas,coupon:'tea',surprise:'special',
  photo:'data:image/jpeg;base64,AAAA',audio:'data:audio/webm;codecs=opus;base64,AQAA'}
test('previously drawn winter items can be used together after the event, never cost points or turn a voucher into decor',()=>{
  const state={...first(),winter:{boxes:{a:{index:6},b:{index:11},c:{index:10}},souvenirs:[2]}}
  const wear=item=>({type:'winterEquip',item,wear:true})
  for(const item of ['box-0','box-11','snow-0','box-999','__proto__'])assert.ok(step(state,wear(item)).error)
  let s=state
  for(const item of ['box-6','box-6','snow-2','box-10'])s=step(s,wear(item),end+1).state
  assert.deepEqual(s.winter.equipped,['box-6','snow-2','box-10'])
  assert.deepEqual(studyView('admin',{state:s}).state.winter.equipped,s.winter.equipped)
  s=step(s,{...wear('box-6'),wear:false},end+1).state
  assert.deepEqual(s.winter.equipped,['snow-2','box-10'])
  assert.equal(s.points,state.points)
  assert.deepEqual(s.winter.boxes,state.winter.boxes)
})

test('winter tree costs 100, grants one tea and rejects stale prices, dates and repeat buys',()=>{
  let state=first()
  const buy={type:'winterTree',index:0,buy:true,wear:true,cost:5}
  assert.ok(step(state,{...buy,cost:3}).error)
  assert.ok(step(state,{...buy,cost:undefined}).error)
  assert.ok(step(state,{type:'winterLight'}).error)
  for(const now of [start-1,end])assert.ok(step(state,buy,now).error)
  assert.ok(step(state,{...buy,day:'2026-12-22'}).error)
  assert.ok(step({...state,heldPoints:298},buy).error)
  for(let i=0;i<ornaments.length;i++){
    assert.equal(state.coupons.length,0)
    state=step(state,{...buy,index:i,cost:ornaments[i][1]}).state
  }
  assert.equal(state.points,200)
  assert.equal(state.coupons.length,1)
  assert.equal(state.coupons[0].itemId,'milk-tea')
  assert.equal(state.coupons[0].redeemable,true)
  assert.equal(state.coupons[0].source,'winter-tree')
  assert.ok(step(state,buy).error)
  state=step(state,{...buy,buy:false,wear:false}).state
  assert.equal(state.winter.hung.length,7)
  assert.equal(state.winter.owned.length,8)
  assert.equal(season(state,end).owned.length,8)
  state=step(state,{...buy,buy:false}).state
  assert.equal(state.points,200)
  assert.equal(state.coupons.length,1)
  assert.ok(step(state,{type:'winterLight'}).error)
})
test('letter stays private through delivery until opened, attachments never in polling snapshots',()=>{
  assert.ok(validLetter(letter))
  assert.ok(!validLetter({...letter,photo:'data:text/html;base64,AAAA'}))
  assert.ok(!validLetter({...letter,at:christmas-1}))
  const {state}=step(first(),letter)
  assert.ok(step(state,letter).error)
  assert.ok(step(state,{type:'winterOpen'},christmas-1).error)
  assert.equal(season(state,christmas).ready,true)
  assert.ok(!JSON.stringify(studyView('owner',{state})).includes('private letter'))
  assert.equal(studyView('admin',{state}).state.winter.letter.body,letter.body)
  assert.equal(step(state,{...letter,previous:state.winter.letter.id},christmas).error.status,409)
  const opened=step(state,{type:'winterOpen'},end).state
  assert.equal(opened.coupons.length,1)
  assert.ok(step(opened,{type:'winterOpen'},end).error)
  const view=studyView('owner',{state:opened}).state.winter
  assert.equal(view.letter.body,letter.body)
  assert.equal(view.letter.audio,true)
  assert.equal(view.letter.photo,true)
})
test('one free box, 11 paid days, unique prizes and at most one real voucher',()=>{
  let {state}=step(first(),letter)
  for(let d=0;d<12;d++){
    const now=start+d*86400000
    const a={type:'winterBox',cost:d?20:0}
    if(d)assert.ok(step(state,{...a,cost:0},now).error)
    state=step(state,a,now,99).state
    assert.equal(state.points,300-20*d)
    assert.ok(step(state,a,now).error)
  }
  assert.equal(new Set(Object.values(state.winter.boxes).map(b=>b.index)).size,12)
  assert.equal(state.coupons.length,1)
  assert.equal(state.coupons[0].name,'special')
})
test('snow is earned from completed daily quests and cannot be double spent',()=>{
  const state=first(),day=season(state,start).day
  const claim={type:'winterSnow',index:0},trade={type:'winterTrade',index:0}
  assert.ok(step(state,claim).error)
  state.checkins.push(day)
  state.completedDailyTasks[day]=['focus-session']
  const one=step(state,claim).state
  assert.ok(step(one,claim).error)
  assert.ok(step(one,trade).error)
  const board=deck(day)
  const pairs=board.map((_,i)=>i).sort((a,b)=>board[a].localeCompare(board[b]))
  assert.ok(step(one,{...claim,index:3,pairs:Array(8).fill(1)}).error)
  const two=step(one,{...claim,index:3,pairs}).state
  const bought=step(two,trade).state
  assert.equal(bought.winter.snow,0)
  assert.ok(step(bought,trade).error)
  assert.equal(bought.points,300)
})

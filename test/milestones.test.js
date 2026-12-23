import { test } from 'node:test'
import assert from 'node:assert/strict'
import { achievements, duration, achievementBook } from '../src/game/milestones.js'
import { applyJournalAction } from '../src/utils/journal.js'
import { getInitialState } from '../src/utils/storage.js'

test('historical stars pay once, the sixteenth includes tea, later awards keep counting',()=>{
  const claim=state=>applyJournalAction(state,{type:'claimAchievements',points:999,tea:true})
  const fresh=getInitialState()
  assert.deepEqual(claim(fresh).achievementAward,{points:0,tea:false})
  const state={...fresh,focusStats:{totalSessions:300,totalMinutes:12000}}
  const a=claim(state)
  assert.equal(achievementBook(a.state).stars,15)
  assert.deepEqual(a.achievementAward,{points:36,tea:false})
  const b=claim({...a.state,checkins:['2026-12-01']})
  assert.equal(b.state.points,37)
  assert.deepEqual(b.achievementAward,{points:1,tea:true})
  assert.equal(b.state.coupons[0].itemId,'milk-tea')
  assert.equal(b.state.coupons[0].source,'achievement')
  const all=claim({...b.state,focusStats:{totalSessions:300,totalMinutes:30000},
    checkins:Array(365),completedDailyTasks:{history:Array(1000)}})
  assert.equal(all.state.points,80)
  assert.equal(all.state.totalEarned,80)
  assert.equal(all.state.coupons.length,1)
  assert.equal(achievementBook(all.state).stars,32)
  assert.equal(achievementBook(all.state).pending,false)
  assert.deepEqual(claim(all.state).state,all.state)
})

test('undoing and rechecking a task cannot farm its achievement',()=>{
  const run=(state,action)=>applyJournalAction(state,action,{now:1800000000000}).state
  const task={type:'setDailyTask',id:'eat-well',done:true}
  const claim={type:'claimAchievements'}
  const earned=run(run(getInitialState(),task),claim)
  const undone=run(earned,{...task,done:false})
  assert.equal(achievementBook(undone).stars,1)
  assert.equal(run(run(undone,task),claim).points,earned.points)
})

test('both roles share lifetime milestones, even when only seven daily rows are shared',()=>{
  const completedDailyTasks=Object.fromEntries(Array.from({length:12},(_,i)=>[i,['meal','focus']]))
  const focusStats={totalSessions:12,totalMinutes:720}
  const owner=achievements({focusStats,completedDailyTasks,checkins:Array(12)})
  const admin=achievements({focusStats,completedDailyTasks:Object.entries(completedDailyTasks).slice(0,7),taskTotal:24,checkins:{total:12}})
  assert.deepEqual(owner,admin)
  assert.equal(owner[0].earned,3)
  assert.equal(owner[1].next,30)
  assert.equal(owner[2].value,12)
  assert.equal(owner[3].value,12)
  assert.equal(duration(125),'2 小时 5 分钟')
})
test('milestones handle an empty journal and a completed track',()=>{
  assert.ok(achievements({}).every(t=>t.earned===0 && t.progress===0))
  const track=achievements({focusStats:{totalMinutes:30000}})[0]
  assert.equal(track.next,undefined)
  assert.equal(track.progress,1)
})

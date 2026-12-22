import { test } from 'node:test'
import assert from 'node:assert/strict'
import { achievements, duration } from '../src/game/milestones.js'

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

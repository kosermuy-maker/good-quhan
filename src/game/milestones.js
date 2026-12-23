export function completedCount(tasks = {}) {
  return Object.values(tasks).reduce((n, ids) => n + ids.length, 0)
}

export function achievements(state) {
  const stats = state.focusStats ?? {}
  const minutes = stats.totalMinutes ?? 0
  const tasks = state.taskTotal ?? completedCount(state.completedDailyTasks)
  const days = Array.isArray(state.checkins) ? state.checkins.length : state.checkins?.total ?? 0
  const sessions = stats.totalSessions ?? 0
  return [
    ['minutes','灯火长明','累计专注',minutes,'分钟',[60,300,600,1500,3000,6000,12000,30000]],
    ['tasks','一页一程','完成每日任务',tasks,'项',[1,5,10,30,100,300,500,1000]],
    ['days','星夜相伴','累计签到',days,'天',[1,3,7,14,30,60,100,365]],
    ['sessions','心无旁骛','完成专注',sessions,'次',[1,3,5,10,25,50,100,300]],
  ].map(([id,title,label,value,unit,steps])=>{
    const next = steps.find(n=>n>value)
    const earned = steps.filter(n=>value>=n).length
    return {id,title,label,value,unit,steps,next,earned,progress: next ? value/next : 1}
  })
}

export function duration(minutes) {
  const h=Math.floor(minutes/60), m=minutes%60
  return (h ? h+' 小时' : '') + (m || !h ? (h?' ':'')+m+' 分钟' : '')
}

export const STAR_POINTS = [1,1,2,2,3,3,4,4]
export const TEA_STARS = 16
const sum = values => values.reduce((a,b)=>a+b,0)

export function achievementBook(state) {
  const claimed=state.achievementClaims ?? {}
  const tracks=achievements(state).map(track=>{
    const paid=claimed[track.id] ?? 0
    // A daily task can be undone. Its star, once collected, is permanent.
    const lit=Math.max(paid,track.earned)
    const next=track.steps[lit]
    return {...track,paid,lit,next,progress:next ? track.value/next : 1,
      points:sum(STAR_POINTS.slice(paid,lit))}
  })
  const stars=sum(tracks.map(t=>t.lit))
  const teaReady=stars>=TEA_STARS && !claimed.tea
  const points=sum(tracks.map(t=>t.points))
  return {tracks,stars,points,teaReady,teaClaimed:Boolean(claimed.tea),
    total:sum(tracks.map(t=>t.steps.length)),
    paidPoints:sum(tracks.map(t=>sum(STAR_POINTS.slice(0,t.paid)))),
    pending:points>0 || teaReady}
}

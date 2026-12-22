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
    ['灯火长明','累计专注',minutes,'分钟',[60,300,600,1500,3000,6000,12000,30000]],
    ['一页一程','完成每日任务',tasks,'项',[1,5,10,30,100,300,500,1000]],
    ['星夜相伴','累计签到',days,'天',[1,3,7,14,30,60,100,365]],
    ['心无旁骛','完成专注',sessions,'次',[1,3,5,10,25,50,100,300]],
  ].map(([title,label,value,unit,steps])=>{
    const next = steps.find(n=>n>value)
    const earned = steps.filter(n=>value>=n).length
    return {title,label,value,unit,steps,next,earned,progress: next ? value/next : 1}
  })
}

export function duration(minutes) {
  const h=Math.floor(minutes/60), m=minutes%60
  return (h ? h+' 小时' : '') + (m || !h ? (h?' ':'')+m+' 分钟' : '')
}

export const start=Date.parse('2026-12-23T00:00:00+08:00')
export const christmas=Date.parse('2026-12-25T00:00:00+08:00')
export const end=Date.parse('2027-01-04T00:00:00+08:00')
export const ornaments=[
  ['铃铛',5,'🔔'],['糖杖',7,'🍬'],['蝴蝶结',8,'🎀'],['冰晶',10,'❄️'],
  ['小熊',12,'🧸'],['灯串',16,'💡'],['猫咪',20,'🐱'],['树顶星',22,'⭐'],
]
export const treeCost=ornaments.reduce((sum,[,price])=>sum+price,0)
export const prizes=[
  ['姜饼小屋','🍪'],['冬青邮票','🌿'],['初雪信笺','✉️'],['热可可','☕'],['平安果','🍎'],['雪橇','🛷'],
  ['绒球围巾','🧣'],['小鹿挂饰','🦌'],['圣诞袜','🧦'],['雪夜水晶球','🔮'],['极光夜空','🌌'],['守护者惊喜券','🎟️'],
  ['雪松邮戳','🌲'],
]
export const keepsakes=[['雪人贴纸',2,'☃️'],['松林明信片',4,'🏔️'],['极地星章',6,'💫']]
export const tasks=['今日签到','单次专注满 25 分钟','完成一项日常任务','姜饼翻翻乐']
export function deck(day){
  let seed=Number(day.replaceAll('-',''))
  const cards=['🍪','🎄','🧸','🔔','🍪','🎄','🧸','🔔']
  for(let i=cards.length-1;i>0;i--){
    seed=seed*16807%2147483647
    const j=seed%(i+1)
    ;[cards[i],cards[j]]=[cards[j],cards[i]]
  }
  return cards
}
export const boxCost=20
// Persist namespaced ids so box prizes and snow exchanges never overlap.
const places=[
  '阁楼矮桌','阁楼挂绳','阁楼挂绳','一楼书桌','阁楼矮桌','露台',
  '猫咪','阁楼梁上','阁楼梁上','阁楼矮桌','阁楼天窗','背包','阁楼挂绳',
]
export function winterCollection(w){
  return [
    ...Object.entries(w.boxes??{}).map(([date,{index}])=>{
      const [name,icon]=prizes[index]
      return {id:'box-'+index,name,icon,place:places[index],date:date.slice(5),voucher:index===11}
    }),
    ...(w.souvenirs??[]).map(index=>{
      const [name,,icon]=keepsakes[index]
      return {id:'snow-'+index,name,icon,place:'阁楼挂绳',date:'雪花兑换'}
    })
  ]
}
export function season(state,now,admin=false){
  const w=state.winter??{}
  const active=now>=start && now<end
  const day=new Date(now+28800000).toISOString().slice(0,10)
  const due=w.letter && now>=w.letter.at
  const quests=[Math.floor((now-start)/86400000)%3,3]
  const done=[state.checkins.includes(day),!!state.completedDailyTasks[day]?.includes('focus-session'),!!state.completedDailyTasks[day]?.length,!!w.claimed?.[day+3]]
  const {photo,audio,...letter}=w.letter??{}
  return {active,day,owned:w.owned??[],hung:w.hung??[],boxes:w.boxes??{},snow:w.snow??0,equipped:w.equipped??[],
    souvenirs:w.souvenirs??[],opened:w.opened,ready:!!due&&!w.opened,treeTea:!!w.treeTea,
    letter:w.letter && (admin||w.opened?{...letter,photo:!!photo,audio:!!audio}:undefined),
    surprise:admin?w.surprise:undefined, special:!!w.surprise,
    quests:active?quests.map(id=>({id,done:done[id],claimed:!!w.claimed?.[day+id]})):[]}
}

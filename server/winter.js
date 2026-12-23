import { season, ornaments, prizes, keepsakes, christmas, end, boxCost, deck, winterCollection } from '../src/game/winter.js'
import { changePoints, makeCoupon, formatJournalTime } from '../src/utils/journal.js'
import { DEFAULT_SHOP_ITEMS } from '../src/data/presets.js'
import { availablePoints } from '../src/utils/frost.js'

const valid=(value,max)=>typeof value==='string'&&value.length<=max
const attachment=(s,re)=>s==='' || (valid(s,90000)&&re.test(s))
export function validLetter(a){
  return valid(a.body,1000)&&a.body.trim().length>0&&valid(a.coupon,48)&&valid(a.surprise,48)&&
    Number.isSafeInteger(a.at)&&a.at>=christmas&&a.at<end&&
    attachment(a.photo,/^data:image\/jpeg;base64,[a-zA-Z0-9+/]+=*$/)&&
    attachment(a.audio,/^data:audio\/(webm|ogg|mp4)(;codecs=opus)?;base64,[a-zA-Z0-9+/]+=*$/)
}
export function winterAction(state,a,{id,now,draw,timeZone}){
  const w={...state.winter}
  const view=season(state,now,true)
  const {day,owned,hung,boxes,souvenirs,snow,quests}=view
  const entry={id,time:formatJournalTime(now,timeZone),timestamp:now}
  const fail=error=>({error:{status:409,error}})
  const finish=message=>({state:{...state,winter:w},details:{winterMessage:message}})
  const lightTree=()=>{
    const tea=DEFAULT_SHOP_ITEMS.find(item=>item.id==='milk-tea')
    const coupon=makeCoupon(state,{...tea,name:'圣诞限定奶茶券',enName:'CHRISTMAS MILK TEA',
      subtitle:'圣诞树点灯纪念 · 任意手摇奶茶一杯',tone:'gold'},entry,'winter-tree')
    state={...state,coupons:[coupon,...state.coupons]}
    w.treeTea=true
    return finish('圣诞树已点亮！一张圣诞限定奶茶券已放入背包。')
  }
  // Existing collections can light the whole tree without another purchase.
  if(a.type==='winterLight'){
    if(w.treeTea)return fail('这棵树的奶茶券已经发放。')
    if(!ornaments.every((_,i)=>owned.includes(i)))return fail('请先集齐八件装饰。')
    w.hung=ornaments.map((_,i)=>i)
    return lightTree()
  }
  const voucher=name=>{
    const c=makeCoupon(state,{id:'winter-'+id,name,subtitle:'冬日来信 · 守护者赠礼',icon:'gift',tone:'gold'},entry,'winter')
    state={...state,coupons:[c,...state.coupons]}
  }
  if(a.type==='winterLetter'){
    if(now>=end||w.opened||view.ready||a.at<=now)return fail('请选未来的时间，已送达的信不能修改。')
    if((w.letter?.id??'')!==a.previous)return fail('信件已更新，请重新打开工作台。')
    if(!Object.keys(boxes).length)w.surprise=a.surprise.trim()
    w.letter={id,body:a.body.trim(),at:a.at,coupon:a.coupon.trim(),photo:a.photo,audio:a.audio}
    return finish('已封好信，届时小猫会送到书桌。')
  }
  if(a.type==='winterOpen'){
    if(!view.ready)return fail('没有待拆的来信。')
    w.opened=now
    if(w.letter.coupon)voucher(w.letter.coupon)
    return finish(w.letter.coupon?'信已收藏，礼券已放入背包。':'信已收入阁楼。')
  }
  if(a.type==='winterEquip'){
    const item=winterCollection(w).find(p=>p.id===a.item&&!p.voucher)
    if(!item)return fail('尚未获得这件装饰。')
    const items=new Set(view.equipped)
    if(a.wear)items.add(item.id)
    else items.delete(item.id)
    w.equipped=[...items]
    return finish(!a.wear?item.name+'已收好':item.id==='box-6'?'小猫戴上了绒球围巾':item.name+'已布置到'+item.place)
  }
  if(!view.active||a.day!==day)return fail('日期已变化，请刷新活动。')
  const i=a.index
  if(a.type==='winterTree'&&ornaments[i]){
    const [name,cost]=ornaments[i]
    if(a.buy){
      if(owned.includes(i))return fail('已经收藏了这件装饰。')
      if(a.cost!==cost)return fail('装饰价格已更新，请刷新页面后重新确认。')
      if(availablePoints(state)<cost)return fail('可用积分不足。')
      state=changePoints(state,-cost,'冬日来信 · '+name,entry)
      w.owned=[...owned,i]
    }else if(!owned.includes(i))return fail('请先收藏装饰。')
    w.hung=a.buy||a.wear?[...new Set([...hung,i])]:hung.filter(v=>v!==i)
    if(!w.treeTea&&ornaments.every((_,n)=>w.owned.includes(n)&&w.hung.includes(n)))return lightTree()
    return finish(name+(w.hung.includes(i)?'已挂上':'已收好'))
  }
  if(a.type==='winterBox'){
    if(boxes[day])return fail('今天已经拆过了。')
    const prior=Object.values(boxes).map(b=>b.index)
    const cost=prior.length?boxCost:0
    if(a.cost!==cost||availablePoints(state)<cost)return fail('请确认价格和可用积分。')
    const roll=draw(1,100)
    const tier=roll<=50?0:roll<=80?1:roll<=95?2:3
    const pool=prizes.map((_,j)=>j).filter(j=>j!==11&&!prior.includes(j))
    const choices=pool.filter(j=>(j<6||j===12?0:j<9?1:2)===tier)
    const options=choices.length?choices:pool
    if(!pool.length)return fail('已经集齐全部常规礼物。')
    const index=tier===3&&w.surprise&&!prior.includes(11)?11:options[draw(0,options.length-1)]
    if(index==null)return fail('已集齐所有可领取的礼物。')
    if(cost)state=changePoints(state,-cost,'冬日礼物盒',entry)
    if(index===11)voucher(w.surprise)
    w.boxes={...boxes,[day]:{index}}
    return finish('拆到了「'+prizes[index][0]+'」'+(index===11?'，已放入背包':'，已收入阁楼'))
  }
  if(a.type==='winterSnow'){
    const board=deck(day),p=a.pairs
    const solved=i===3&&Array.isArray(p)&&p.length===board.length&&new Set(p).size===board.length&&
      p.every((v,k)=>Number.isInteger(v)&&v>=0&&v<board.length&&board[v]===board[p[k^1]])
    if(!quests.some(q=>q.id===i&&(q.done||solved)&&!q.claimed))return fail('任务未完成或已经领取。')
    w.claimed={...w.claimed,[day+i]:true}
    w.snow=snow+1
    return finish('收下了一片雪花')
  }
  if(a.type==='winterTrade'&&keepsakes[i]){
    const [name,cost]=keepsakes[i]
    if(snow<cost||souvenirs.includes(i))return fail('雪花不足或已经兑换。')
    w.souvenirs=[...souvenirs,i]
    w.snow=snow-cost
    return finish(name+'已收入阁楼')
  }
  return fail('请重新打开活动。')
}

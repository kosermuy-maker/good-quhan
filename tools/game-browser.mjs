// Isolated end-to-end verification. Never use the production config or real device keys.
import {build,preview} from 'vite'
import {createHash,randomBytes,randomInt} from 'node:crypto'
import {mkdir} from 'node:fs/promises'
import assert from 'node:assert/strict'
import {runLocalWorker} from '../server/local-runtime.js'
const {chromium}=await import(process.env.PLAYWRIGHT_MODULE || 'playwright-core')
const outDir='.quhan/game-browser/site'
await mkdir('.quhan/game-browser',{recursive:true})
const base='http://127.0.0.1:14374'
const bindings={QUHAN_FRONTEND_ORIGIN:base,QUHAN_TIME_ZONE:'Asia/Shanghai'}
const invites={}
for(const role of ['owner','admin']){
  const key='QUHAN_'+role.toUpperCase()
  invites[role]=randomBytes(32).toString('base64url')
  bindings[key+'_INVITE_SHA256']=createHash('sha256').update(invites[role]).digest('hex')
  bindings[key+'_ENTRY_CODE']=String(randomInt(1000,10000))
}
const worker=await runLocalWorker({bindings,port:19189})
let browser,site
const b=(p,name)=>p.getByRole('button',{name,exact:true}).first().click()
async function login(role='owner',width=1366,height=768){
  const p=await browser.newPage({viewport:{width,height},hasTouch:width<900,isMobile:width<900,reducedMotion:'reduce'})
  p.on('pageerror',e=>{process.exitCode=1;console.error('Page error',e.name)})
  p.on('console',m=>{if(m.type()==='error'&&!m.text().includes('ERR_FAILED')){process.exitCode=1;console.error('Browser console error')}})
  await p.route('https://**/*',r=>r.abort())
  p.setDefaultTimeout(90000)
  await p.goto(base)
  await p.locator('.moon-gate').waitFor()
  await p.evaluate(invite=>{location.hash='invite='+invite},invites[role])
  await p.locator('[name=code]').fill(bindings['QUHAN_'+role.toUpperCase()+'_ENTRY_CODE'])
  await b(p,'绑定并进入')
  return p
}
async function shot(p,name){
  await p.waitForTimeout(1500)
  await p.screenshot({path:'.quhan/game-browser/'+name+'.jpg',quality:90})
  const size=await p.evaluate(()=>[document.documentElement.scrollWidth,document.documentElement.scrollHeight])
  assert.deepEqual(size,Object.values(p.viewportSize()))
}
const close=p=>b(p,'关闭窗口')
const wait=(p,t)=>p.getByText(t,{exact:true}).first().waitFor({timeout:40000})
const fill=(p,key,v)=>p.locator('[name='+key+']').fill(v)
async function check(title,p,fn){
 p.setDefaultTimeout(45000)
 try{await fn();console.log('PASS',title)}
 catch(e){process.exitCode=1;console.log('FAIL',title,e.message.split('\n')[0]);await shot(p,'fail-'+title);if(await p.locator('.moon-window[open]').count())await p.keyboard.press('Escape')}
}
let a,o
try{
await worker.ready
process.env.VITE_QUHAN_API_URL='http://127.0.0.1:19189'
await build({build:{outDir,emptyOutDir:true}})
site=await preview({build:{outDir},preview:{host:'127.0.0.1',port:14374,strictPort:true}})
browser=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader','--mute-audio']})
a=await login('admin',390,844)
await a.locator('[data-webgl=ready]').waitFor()
await shot(a,'guardian')
await check('admin',a,async()=>{
 await b(a,'守护者手册')
 await fill(a,'points','520');await fill(a,'reason','本地验收');await b(a,'加分');await wait(a,'积分已调整。')
 await fill(a,'minimum','12');await fill(a,'message','星光');await b(a,'发红包');await wait(a,'红包已发出。')
 await fill(a,'name','海风券');await fill(a,'subtitle','出发');await fill(a,'cost','12');await b(a,'上架礼券');await wait(a,'定制礼券已上架。')
 await b(a,'晚安信');await a.locator('textarea').fill('月亮出来了');await b(a,'投递晚安信');await wait(a,'晚安信已投到小屋收件箱。')
 await close(a)
})
await check('visit',a,async()=>{
 await b(a,'探望');await wait(a,'来访中');await a.locator('input[placeholder=可以留空]').fill('海边见');await b(a,'留个马克杯')
 await wait(a,'马克杯已留在她桌上，会放一天。');await close(a)
})
await check('future',a,async()=>{
 await b(a,'双人手账')
 await a.getByText('未来信 · 预约投递').click()
 await a.locator('.study-notebook__draft').fill('写给明天')
 await a.locator('input[type=datetime-local]').fill(new Date(Date.now()+32*3600000).toISOString().slice(0,16))
 await b(a,'封好未来信')
 await a.getByText(/待寄 ·/).first().click();await b(a,'撤回这封信');await wait(a,'未来信已撤回。')
})
o=await login()
await o.locator('[data-webgl=ready]').waitFor()
const welcome=o.locator('[aria-label="关闭入场礼"]')
if(await welcome.isVisible())await welcome.click()
await check('sync',o,async()=>{
 await b(o,'双人手账')
 const msg='星光下的约定'+Date.now().toString().slice(-4)
 await o.locator('.study-notebook__draft').fill(msg);await b(o,'留下这页')
 const row=o.locator('.study-notebook li').filter({hasText:msg}).first()
 await row.getByText(/钉到双人/).click();await row.getByText(/取下回忆/).waitFor()
 await wait(a,msg);await close(o);await close(a)
})
await check('wall',a,async()=>{
 await b(a,'小屋菜单');await b(a,'回忆');await a.locator('.attic-tools button').first().click();await b(a,'时光日历')
 await shot(a,'calendar');await b(a,'阅读第1格');await a.locator('.attic-book article').waitFor();await b(a,'关闭')
 const download=a.waitForEvent('download');await b(a,'拍照');await (await download).saveAs('.quhan/game-browser/postcard.png')
})
await a.close()
await check('coast',o,async()=>{
 await b(o,'去海边');await b(o,'鳐鱼浅湾')
 await wait(o,'点点水面');await b(o,'点点水面');await shot(o,'ray-lagoon')
 await b(o,'回到长椅');await b(o,'去观察屋');await b(o,'涨潮');await b(o,'回到长椅')
 await b(o,'镜头');await b(o,'打开地图');await b(o,'瓶中潮汐')
 const sea=o.frameLocator('iframe[title="瓶中潮汐互动小海"]')
 await sea.locator('[data-action=chest]').click()
 await sea.locator('#letter-title').waitFor()
 await b(o,'回花房');await b(o,'地图');await b(o,'一楼书房')
})
await check('gift',o,async()=>{
 await b(o,'邮件');await o.getByText(/积分红包 ·/).first().click()
 await o.getByRole('button',{name:/拆开红包/}).first().click();await wait(o,'收到 12 积分');await close(o)
})
await check('checkin',o,async()=>{
 await o.locator('.agenda button').nth(1).click()
 const btn=o.getByRole('button',{name:/今日签到 ·/})
 if(await btn.count())await btn.click()
 await wait(o,'今日已完成签到');await shot(o,'daily');await close(o)
})
await check('focus',o,async()=>{
 const balance=await o.locator('[aria-label=积分]').textContent()
 await b(o,'专注');await o.locator('.folio details summary').first().click();await b(o,'10 秒体验 · 不计分');await wait(o,'体验结束');await close(o)
 assert.equal(await o.locator('[aria-label=积分]').textContent(),balance)
})
await check('draw',o,async()=>{
 await b(o,'抽卡');await o.getByRole('button',{name:/抽取立体闪卡/}).click()
 await o.getByLabel('关闭抽卡结果').click();await close(o)
})
await check('wallet',o,async()=>{
 await b(o,'背包');await shot(o,'wallet');await close(o)
 await b(o,'商城');await wait(o,'海风券');await b(o,'兑换奶茶券');await o.locator('dialog[aria-label="确认兑换礼券"] button').last().click();await o.locator('dialog[aria-label="确认兑换礼券"]').waitFor({state:'hidden'});await close(o)
 await b(o,'月卡');await o.locator('[aria-label=月卡拼图进度]').waitFor();await close(o)
})
await check('decor',o,async()=>{
 await b(o,'装扮');await o.locator('[aria-label^="3D 试摆"]').first().click()
 await o.getByText(/试摆中/).first().waitFor();await close(o)
})
await check('garden',o,async()=>{
 await b(o,'地图');await b(o,'二楼花房');await b(o,'花房')
 const plant=o.getByRole('button',{name:'种下这朵花'})
 await o.locator('.greenhouse-primary').first().waitFor()
 if(await plant.count()){await plant.click();await plant.waitFor({state:'hidden'})}
 const water=o.getByRole('button',{name:'浇一点水'})
 if(await water.count())await water.click()
 await wait(o,'今天已浇水');await close(o)
})
await check('sky',o,async()=>{
 await b(o,'天气与光线');await o.getByLabel('窗外远景').selectOption('bay');await o.getByLabel('室内光线').selectOption('day');await o.getByLabel('窗外天气').selectOption('rain');await close(o)
 await o.locator('[data-weather=rain]').waitFor();await b(o,'镜头');await b(o,'猫猫特写')
 await o.locator('[data-camera=cat]').waitFor();await shot(o,'cat')
 await o.mouse.move(668,396)
 await o.locator('.study-model').getByText(/小猫/).first().waitFor({timeout:7000})
 await o.mouse.click(668,396)
 await b(o,'纯净观景');await shot(o,'clean')
 const down=o.waitForEvent('download');await b(o,'拍照');await (await down).saveAs('.quhan/game-browser/photo.png')
 await o.mouse.move(940,454);await b(o,'恢复界面');await b(o,'个人档案');assert(await o.locator('.landscape[inert]').count())
 await o.goBack();await o.locator('.moon-window').waitFor({state:'hidden'})
})



}finally{
 await browser?.close()
 await site?.close()
 await worker.dispose()
}

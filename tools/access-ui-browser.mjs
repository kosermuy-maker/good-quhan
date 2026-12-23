// Run against an isolated temporary Worker and an intercepted same-origin Access
// surface. This is a UI wire-contract test, not verification of the JWT backend.
import {build,preview} from 'vite'
import {createHash,randomBytes,randomInt} from 'node:crypto'
import {mkdir} from 'node:fs/promises'
import assert from 'node:assert/strict'
import {runLocalWorker} from '../server/local-runtime.js'
const {chromium}=await import(process.env.PLAYWRIGHT_MODULE || 'playwright-core')
const base='http://127.0.0.1:23477'
const outDir='.quhan/access-ui/site'
const bindings={QUHAN_FRONTEND_ORIGIN:base,QUHAN_TIME_ZONE:'Asia/Shanghai'}
const invite=randomBytes(32).toString('base64url')
const pin=String(randomInt(7000,9999))
for(const role of ['owner','admin']){
  const key='QUHAN_'+role.toUpperCase()
  bindings[key+'_INVITE_SHA256']=createHash('sha256').update(role==='owner'?invite:randomBytes(32)).digest('hex')
  bindings[key+'_ENTRY_CODE']=pin
}
const worker=await runLocalWorker({bindings,port:23478})
let browser,site
try{
  await worker.ready
  const snapshot=await fetch('http://127.0.0.1:23478/unlock?focus=2',{
    method:'POST',headers:{'Content-Type':'application/json','Origin':base},body:JSON.stringify({invitation:invite,code:pin})
  }).then(r=>r.json())
  assert.equal(snapshot.role,'owner')
  delete snapshot.device
  process.env.VITE_QUHAN_API_URL='/api'
  await mkdir('.quhan/access-ui',{recursive:true})
  await build({build:{outDir,emptyOutDir:true}})
  site=await preview({build:{outDir},preview:{host:'127.0.0.1',port:23477,strictPort:true}})
  browser=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader','--mute-audio']})
  const context=await browser.newContext({reducedMotion:'reduce',viewport:{width:1280,height:720}})
  const legacyDevice='x'.repeat(43)
  await context.addInitScript(device=>localStorage.setItem('quhan_shared_device',device),legacyDevice)
  const requests=[]
  let mode='access', attempts=0, reject=false, forceCooldown=false
  await context.route('https://**/*',r=>r.abort())
  await context.route('**/api/**',async route=>{
    const req=route.request(),path=new URL(req.url()).pathname
    const reply=(object,status=200,headers={})=>route.fulfill({status,contentType:'application/json',headers,body:JSON.stringify(object)})
    if(path==='/api/identity'){
      if(mode==='bad')return route.fulfill({status:403,body:'Forbidden'})
      if(mode==='missing')return reply({error:'Not found'},404)
      return reply({mode,role:'owner'})
    }
    if(path==='/api/unlock'){
      const body=req.postDataJSON();requests.push(body)
      assert.equal(typeof body.code,'string')
      attempts++
      if(forceCooldown)return reply({error:'cooldown',retryAfter:3},429)
      if(body.code==='0000')return reply({error:'PIN incorrect'},401)
      return reply(reject?{...snapshot,role:'admin'}:snapshot)
    }
    if(path==='/api/lock')return reply({locked:true})
    if(path==='/api/study')return reply(snapshot)
    const actual=await fetch('http://127.0.0.1:23478'+path.slice(4)+new URL(req.url()).search,{method:req.method(),headers:await req.allHeaders(),body:req.method()==='POST'?req.postData()||undefined:undefined});return route.fulfill({status:actual.status,contentType:'application/json',body:await actual.text()})
  })
  const page=await context.newPage()
  page.on('pageerror',e=>console.error('PAGEERROR',e.message))
  page.setDefaultTimeout(14000)
  await page.goto(base+'/#invite='+legacyDevice)
  await page.getByText('邮箱身份已验证：主人。输入入口码进入书房。').waitFor()
  assert.deepEqual(requests,[])
  await page.locator('[name=code]').fill('0000')
  await page.getByRole('button',{name:'进入书房'}).click()
  await page.getByRole('alert').filter({hasText:'PIN incorrect'}).waitFor()
  assert.deepEqual(requests.at(-1),{code:'0000'})
  reject=true
  await page.locator('[name=code]').fill(pin)
  await page.getByRole('button',{name:'进入书房'}).click()
  await page.getByRole('alert').filter({hasText:'书房登录响应无效'}).waitFor()
  assert.equal(await page.locator('.moon-gate').count(),1)
  console.log('PASS first Access visit, wrong PIN, stale role rejected; no invite/device submitted')
  reject=false
  forceCooldown=true
  await page.locator('[name=code]').fill(pin)
  await page.getByRole('button',{name:'进入书房'}).click()
  await page.getByRole('button',{name:/秒后重试/}).waitFor()
  assert.equal(await page.locator('[name=code]').isDisabled(),true)
  await page.getByRole('button',{name:'进入书房'}).waitFor()
  forceCooldown=false
  await page.locator('[name=code]').fill(pin)
  await page.getByRole('button',{name:'进入书房'}).click()
  await page.locator('.moon-gate').waitFor({state:'detached'})
  assert.equal((await context.cookies()).length,0)
  assert.equal(await page.evaluate(()=>localStorage.getItem('quhan_shared_device')),legacyDevice)
  const before=attempts
  await page.reload()
  await page.getByRole('button',{name:'进入书房'}).waitFor()
  assert.equal(attempts,before)
  assert.deepEqual(requests.at(-1),{code:pin})
  console.log('PASS cooldown, PIN, refresh always requires manual PIN; no remembered cookie')
  // Explicitly trigger the lock button via visible application settings, not storage.
  await page.locator('[name=code]').fill(pin)
  await page.getByRole('button',{name:'进入书房'}).click()
  await page.locator('[data-webgl=ready]').first().waitFor({timeout:50000})
  await page.keyboard.press('Escape')
  const settings=page.getByRole('button',{name:'设置',exact:true})
  await settings.click()
  await page.getByRole('button',{name:'锁定小屋'}).click()
  await page.getByRole('button',{name:'进入书房'}).waitFor()
  await page.reload()
  await page.getByRole('button',{name:'进入书房'}).waitFor()
  console.log('PASS explicit lock returns to PIN form; reload still requires PIN')
  mode='bad';await page.reload()
  await page.getByRole('button',{name:'重新验证邮箱身份'}).waitFor()
  assert.equal(await page.locator('[name=code]').count(),0)
  mode='missing';await page.reload()
  await page.getByRole('button',{name:'重新验证邮箱身份'}).waitFor()
  assert.equal(await page.locator('[name=code]').count(),0)
  console.log('PASS same-origin Access gateway and unknown identity fail closed')
}finally{
  await browser?.close()
  await site?.httpServer?.close()
  await worker.dispose()
}

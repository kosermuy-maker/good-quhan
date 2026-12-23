import test from 'node:test'
import assert from 'node:assert/strict'
import {DatabaseSync} from 'node:sqlite'
import {createHash,generateKeyPairSync,randomBytes,randomUUID,sign} from 'node:crypto'
import {mkdtempSync,readdirSync,readFileSync,writeFileSync,rmSync,existsSync} from 'node:fs'
import {tmpdir} from 'node:os'
import {join,resolve,dirname} from 'node:path'
import {spawn,execFileSync} from 'node:child_process'
import {createServer as netServer} from 'node:net'
import {request as httpsRequest} from 'node:https'
import {once} from 'node:events'
import {setTimeout as delay} from 'node:timers/promises'
import {createStarterJournal} from '../src/utils/journal.js'
import {newRoomRewards} from '../server/room-rewards.js'

function openssl() {
  try { execFileSync('openssl',['version'],{stdio:'ignore'}); return 'openssl' } catch {}
  if(process.platform==='win32'){
    const git=execFileSync('where.exe',['git.exe'],{encoding:'utf8'}).trim().split(/\r?\n/)[0]
    const exe=resolve(dirname(git),'..','usr','bin','openssl.exe')
    if(existsSync(exe))return exe
  }
  throw new Error('OpenSSL is required to generate an ephemeral TLS test certificate')
}
async function freePort() {
  const s=netServer()
  s.listen(0,'127.0.0.1')
  await once(s,'listening')
  const port=s.address().port
  await new Promise((res,rej)=>s.close(e=>e?rej(e):res()))
  return port
}
async function fetchLocal(port, host, path, ca, {body, headers={}, method=body===undefined?'GET':'POST'}={}) {
  const data=body===undefined?null:JSON.stringify(body)
  return new Promise((res,rej)=>{
    const req=httpsRequest({host:'127.0.0.1',servername:'localhost',port,path,method,ca,agent:false,
      headers:{host,...(data===null?{}:{'content-type':'application/json','content-length':Buffer.byteLength(data)}),...headers}},
    reply=>{
      let text=''
      reply.setEncoding('utf8');reply.on('data',part=>text+=part)
      reply.on('end',()=>res({status:reply.statusCode,headers:reply.headers,body:text?JSON.parse(text):null}))
      reply.on('error',rej)
    })
    req.on('error',rej)
    req.setTimeout(3000,()=>req.destroy(new Error('local request timed out')))
    req.end(data??undefined)
  })
}

test('isolated HTTPS listeners enforce Access identity, PIN-only sessions and invite separation', {timeout:30000}, async()=>{
  const dir=mkdtempSync(join(tmpdir(),'quhan-access-https-'))
  let child
  try{
    const crt=join(dir,'cert'),key=join(dir,'key')
    execFileSync(openssl(),['req','-x509','-newkey','rsa:2048','-nodes','-days','1','-subj','/CN=localhost',
      '-keyout',key,'-out',crt],{stdio:'ignore'})
    writeFileSync(join(dir,'room-key'),readFileSync(key))
    writeFileSync(join(dir,'room-cert'),readFileSync(crt))
    const ca=readFileSync(crt)
    const db=new DatabaseSync(join(dir,'study.sqlite'))
    try{
      for(const f of readdirSync('server/migrations').filter(f=>f.endsWith('.sql')).sort())db.exec(readFileSync(join('server/migrations',f),'utf8'))
      const state={...createStarterJournal({timeZone:'Asia/Shanghai'}),roomRewards:newRoomRewards()}
      db.prepare('INSERT INTO journal(id,revision,data) VALUES(1,0,?)').run(JSON.stringify({state,gifts:[]}))
    }finally{db.close()}
    const signer=generateKeyPairSync('rsa',{modulusLength:2048})
    const issuer='https://fixture.cloudflareaccess.com',audience='fixture-app'
    const jwk={...signer.publicKey.export({format:'jwk'}),kid:'test-ephemeral'}
    const oldOrigin='https://preview.example.test',roomOrigin='https://room.example.test'
    const owner='owner@example.test',admin='admin@example.test'
    const ownerCode='3185',adminCode='8269'
    const oldInvite=randomBytes(32).toString('base64url')
    const hash=s=>createHash('sha256').update(s).digest('hex')
    writeFileSync(join(dir,'bindings'),JSON.stringify({
      QUHAN_FRONTEND_ORIGIN:oldOrigin,QUHAN_OWNER_INVITE_SHA256:hash(oldInvite),
      QUHAN_ADMIN_INVITE_SHA256:hash(randomBytes(32).toString('base64url')),
      QUHAN_OWNER_ENTRY_CODE:ownerCode,QUHAN_ADMIN_ENTRY_CODE:adminCode,
      access:{issuer,audience,keys:[jwk],emails:{owner,admin}},
      QUHAN_VERIFIED_ACCESS:{role:'admin',email:admin}
    }))
    const encode=value=>Buffer.from(JSON.stringify(value)).toString('base64url')
    function jwt(email,patch={}){
      const now=Math.floor(Date.now()/1000)
      const payload={iss:issuer,aud:[audience],email,sub:'subject-'+email,type:'app',exp:now+300,nbf:now-30,...patch}
      const data=encode({alg:'RS256',kid:jwk.kid})+'.'+encode(payload)
      return data+'.'+sign('RSA-SHA256',Buffer.from(data),signer.privateKey).toString('base64url')
    }
    const oldPort=await freePort()
    let roomPort=await freePort()
    while(roomPort===oldPort)roomPort=await freePort()
    child=spawn(process.execPath,['ops/aws/service.mjs'],{env:{...process.env,
      CREDENTIALS_DIRECTORY:dir,STATE_DIRECTORY:dir,PORT:String(oldPort),ROOM_PORT:String(roomPort),ROOM_ORIGIN:roomOrigin},
      stdio:['ignore','ignore','ignore'],windowsHide:true})
    const oldHost=new URL(oldOrigin).host,roomHost=new URL(roomOrigin).host
    const old=(path,options)=>fetchLocal(oldPort,oldHost,path,ca,options)
    const room=(path,options)=>fetchLocal(roomPort,roomHost,path,ca,options)
    let ready
    for(let i=0;i<60;i++){
      if(child.exitCode!==null)throw new Error('Isolated service exited before readiness')
      try{ready=await room('/api/health');break}catch{await delay(100)}
    }
    assert.equal(ready?.status,200)
    const token=jwt(owner)
    const headers={'cf-access-jwt-assertion':token,origin:roomOrigin}
    assert.equal((await room('/api/identity')).status,403)
    assert.equal((await room('/api/identity',{headers:{...headers,'cf-access-jwt-assertion':'bad.jwt.fake'}})).status,403)
    assert.equal((await room('/api/identity',{headers:{'cf-access-authenticated-user-email':owner}})).status,403)
    assert.equal((await room('/api/identity',{headers:{...headers,'cf-access-jwt-assertion':jwt('other@example.test')}})).status,403)
    assert.equal((await room('/api/identity',{headers:{...headers,'cf-access-jwt-assertion':jwt(owner,{exp:0})}})).status,403)
    assert.equal((await room('/api/identity',{headers:{...headers,host:oldHost}})).status,421)
    assert.equal((await room('/api/unlock',{headers:{...headers,origin:'https://evil.example.test'},body:{code:ownerCode}})).status,403)
    const identity=await room('/api/identity',{headers})
    assert.equal(identity.status,200);assert.equal(identity.body.mode,'access');assert.equal(identity.body.role,'owner')
    assert.equal((await room('/api/unlock',{headers,body:{}})).status,401)
    assert.equal((await room('/api/unlock',{headers,body:{code:adminCode}})).status,401)
    assert.equal((await room('/api/unlock',{headers,body:{code:ownerCode,role:'admin'}})).status,400)
    const login=await room('/api/unlock',{headers,body:{code:ownerCode}})
    assert.equal(login.status,200);assert.equal(login.body.role,'owner');assert.equal(typeof login.body.session,'string')
    assert.equal(login.headers['set-cookie'],undefined)
    assert.equal(login.body.device,undefined)
    const authenticated={...headers,authorization:'Bearer '+login.body.session}
    assert.equal((await room('/api/study',{headers:authenticated})).status,200)
    assert.equal((await room('/api/study',{headers:{authorization:authenticated.authorization}})).status,403)
    const mutation=await room('/api/action',{headers:authenticated,body:{action:{type:'toggleSound'},requestId:randomUUID()}})
    assert.equal(mutation.status,200)
    assert.equal((await room('/api/action',{headers:authenticated,body:{action:{type:'adjustPoints',delta:1,reason:'fixture'},requestId:randomUUID()}})).status,403)
    const repeated=await room('/api/unlock',{headers:authenticated,body:{}})
    assert.equal(repeated.status,401)
    assert.equal(repeated.headers['set-cookie'],undefined)
    assert.equal((await room('/api/unlock',{headers:{...headers,cookie:'__Host-quhan_device=invalid'},body:{}})).status,401)
    const other={...headers,'cf-access-jwt-assertion':jwt(admin)}
    const changedSubject={...authenticated,'cf-access-jwt-assertion':jwt(owner,{sub:'different-subject'})}
    assert.equal((await room('/api/study',{headers:changedSubject})).status,401)
    assert.equal((await room('/api/unlock',{headers:other,body:{code:ownerCode}})).status,401)
    assert.equal((await room('/api/study',{headers:{...other,authorization:authenticated.authorization}})).status,401)
    const issuedAfter=Date.now()
    const adminLogin=await room('/api/unlock',{headers:other,body:{code:adminCode}})
    const issuedBefore=Date.now()
    assert.equal(adminLogin.status,200);assert.equal(adminLogin.body.role,'admin')
    assert.equal(adminLogin.headers['set-cookie'],undefined)
    const adminAuth={...other,authorization:'Bearer '+adminLogin.body.session}
    assert.equal((await room('/api/study',{headers:adminAuth})).status,200)
    assert.equal((await room('/api/study',{headers:{...headers,authorization:adminAuth.authorization}})).status,401)
    const lock=await room('/api/lock',{headers:authenticated,body:{}})
    assert.equal(lock.status,200);assert.equal(lock.headers['set-cookie'],undefined)
    assert.equal((await room('/api/study',{headers:authenticated})).status,401)
    assert.equal((await room('/api/unlock',{headers,body:{}})).status,401)
    assert.equal((await room('/api/study',{headers:adminAuth})).status,200)
    // Change only the known synthetic session row in this disposable test DB.
    const expiryDb=new DatabaseSync(join(dir,'study.sqlite'))
    try{
      const adminSessionHash=hash(adminLogin.body.session)
      const record=expiryDb.prepare('SELECT expires FROM sessions WHERE token=?').get(adminSessionHash)
      const fourHours=4*60*60*1000
      assert.ok(record.expires>=issuedAfter+fourHours && record.expires<=issuedBefore+fourHours)
      assert.equal(expiryDb.prepare('UPDATE sessions SET expires=? WHERE token=?')
        .run(Date.now()-1000,adminSessionHash).changes,1)
    }finally{expiryDb.close()}
    assert.equal((await room('/api/study',{headers:adminAuth})).status,401)
    const oldIdentity=await old('/api/identity',{headers:{'cf-access-jwt-assertion':token,'quhan-verified-access':'owner'}})
    assert.equal(oldIdentity.status,200);assert.equal(oldIdentity.body.mode,'invite')
    assert.equal((await old('/api/unlock',{headers:{'cf-access-jwt-assertion':token},body:{code:ownerCode}})).status,401)
    const oldLogin=await old('/api/unlock',{body:{invitation:oldInvite,code:ownerCode}})
    assert.equal(oldLogin.status,200);assert.equal(oldLogin.body.role,'owner')
    assert.equal((await room('/api/study',{headers:{...headers,authorization:'Bearer '+oldLogin.body.session}})).status,401)
  }finally{
    if(child?.exitCode===null){
      const closed=once(child,'exit')
      child.kill()
      await closed
    }
    rmSync(dir,{recursive:true,force:true})
  }
})

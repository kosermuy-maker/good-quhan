import {DatabaseSync} from 'node:sqlite'
import {createServer} from 'node:https'
import {timingSafeEqual} from 'node:crypto'
import {readFileSync,statSync,createReadStream} from 'node:fs'
import {resolve,extname} from 'node:path'
import worker from '../../server/worker.js'
import {framePolicy} from './policy.mjs'
import {accessRoles,validAccessPins,verifyAccessIdentity,listenerEnvironment,workerHeaders} from './access.mjs'
import {openAccessStore} from './access-store.mjs'

const dir=process.env.CREDENTIALS_DIRECTORY
const secret=name=>readFileSync(dir+'/'+name)
const config=JSON.parse(secret('bindings'))
const origin=config.QUHAN_FRONTEND_ORIGIN
const port=Number(process.env.PORT||19443)
if(!origin || !origin.startsWith('https://') || new URL(origin).origin!==origin) throw Error('Invalid origin')
const file=process.env.STATE_DIRECTORY+'/study.sqlite'
if(!statSync(file).size) throw Error('Empty database')
const db=new DatabaseSync(file)
db.exec('PRAGMA foreign_keys=ON; PRAGMA busy_timeout=3000; PRAGMA journal_mode=WAL; PRAGMA synchronous=FULL; PRAGMA trusted_schema=OFF')
if(!db.prepare('SELECT 1 FROM journal WHERE id=1 AND json_valid(data)').get())throw Error('No journal')
// Worker runtime exposes this method on SubtleCrypto.
if(!crypto.subtle.timingSafeEqual)crypto.subtle.timingSafeEqual=(a,b)=>a.byteLength===b.byteLength&&timingSafeEqual(a,b)
function prepare(sql,args=[]){
  const statement=db.prepare(sql)
  const run=()=>{
    if(statement.columns().length) return {results:statement.all(...args),meta:{changes:0},success:true}
    const {changes,lastInsertRowid}=statement.run(...args)
    return {results:[],meta:{changes,last_row_id:lastInsertRowid},success:true}
  }
  return {bind:(...params)=>prepare(sql,params.map(v=>typeof v==='boolean'?Number(v):v)),
    first:()=>statement.get(...args)??null,all:run,run}
}
function batch(statements){
  db.exec('BEGIN IMMEDIATE')
  try{
    const results=statements.map(s=>s.run())
    db.exec('COMMIT')
    return results
  }catch(e){db.exec('ROLLBACK');throw e}
}
const version=resolve('.').split('/').pop()
const roomOrigin=process.env.ROOM_ORIGIN
if(roomOrigin && (!roomOrigin.startsWith('https://') || new URL(roomOrigin).origin!==roomOrigin || roomOrigin===origin || !accessRoles(config.access) || !validAccessPins(config.QUHAN_OWNER_ENTRY_CODE,config.QUHAN_ADMIN_ENTRY_CODE))) throw Error('Invalid room Access configuration')
const accessStore=roomOrigin ? openAccessStore(process.env.STATE_DIRECTORY+'/access.sqlite') : undefined
const web=resolve('dist')
const types={'.html':'text/html; charset=utf-8','.js':'text/javascript','.css':'text/css','.svg':'image/svg+xml','.png':'image/png','.jpg':'image/jpeg','.webp':'image/webp','.glb':'model/gltf-binary','.woff2':'font/woff2','.json':'application/json','.mp3':'audio/mpeg','.ico':'image/x-icon'}
function listen(origin,port,prefix=''){
const env={...config,QUHAN_FRONTEND_ORIGIN:origin,STUDY_DB:{prepare,batch}}
const server=createServer({key:secret(prefix+'key'),cert:secret(prefix+'cert'),requestTimeout:20000,headersTimeout:10000},async(req,res)=>{
  const fail=code=>{res.statusCode=code;res.end()}
  res.setHeader('Cache-Control','no-store')
  res.setHeader('X-Content-Type-Options','nosniff')
  res.setHeader('Referrer-Policy','no-referrer')
  res.setHeader('X-Frame-Options','DENY')
  try{
    if(req.headers.host!==new URL(origin).host)return fail(421)
    if(req.headers.origin&&req.headers.origin!==origin&&!req.url.startsWith('/api/'))return fail(403)
    if(!req.url.startsWith('/')||req.url.startsWith('//'))return fail(400)
    const url=new URL(req.url,origin)
    if(url.origin!==origin)return fail(400)
    const isHealth=url.pathname==='/api/health' && req.method==='GET'
    if(isHealth)res.setHeader('X-Quhan-Version',version)
    const identity=prefix && !isHealth ? verifyAccessIdentity(req.headers['cf-access-jwt-assertion'],config.access) : undefined
    if(prefix && !isHealth && !identity)return fail(403)
    if(url.pathname.startsWith('/api/')){
      if(!['POST','GET','OPTIONS'].includes(req.method))return fail(405)
      const parts=[]
      let size=0
      for await(const part of req){
        size+=part.length
        if(size>(url.pathname==='/api/winter'?192:16)*1024)return fail(413)
        parts.push(part)
      }
      const request=new Request(origin+url.pathname.slice(4)+url.search,{method:req.method,headers:workerHeaders(req.headers),body:req.method==='POST'?Buffer.concat(parts):undefined})
      const response=await worker.fetch(request,listenerEnvironment(env,Boolean(prefix),identity,accessStore))
      res.writeHead(response.status,Object.fromEntries(response.headers))
      res.end(Buffer.from(await response.arrayBuffer()))
      return
    }
    if(!['HEAD','GET'].includes(req.method))return fail(405)
    let name=decodeURIComponent(url.pathname)
    if(name.endsWith('/'))name+='index.html'
    res.setHeader('X-Frame-Options',framePolicy(name))
    const path=resolve(web,'.'+name)
    if(!path.startsWith(web+'/')||!statSync(path,{throwIfNoEntry:false})?.isFile())return fail(404)
    res.setHeader('Content-Type',types[extname(path)]||'application/octet-stream')
    if(req.method==='HEAD')return res.end()
    createReadStream(path).on('error',()=>res.destroy()).pipe(res)
  }catch{if(!res.headersSent)fail(500);else res.destroy()}
})
server.listen(port,'127.0.0.1')
return server
}
const servers=[listen(origin,port)]
// Only the local connector may reach this socket. It must validate the Access JWT
// against the configured team and audience before forwarding a request.
if(roomOrigin)servers.push(listen(roomOrigin,Number(process.env.ROOM_PORT||19444),'room-'))
process.on('SIGTERM',async()=>{
  await Promise.all(servers.map(server=>new Promise(done=>server.close(done))))
  accessStore?.close()
  db.close()
  process.exit(0)
})

import { studyView } from './admin-view.js'
import { accessCredentials } from './access-credentials.js'
import { digest, studyCredentials } from './credentials.js'
import { studyDatabase } from './database.js'
import { studyGreenhouse } from './greenhouse.js'
import { studyVisits } from './visits.js'

async function readBody(req,maximum=16*1024) {
  if (req.headers.get('content-type')?.split(';')[0] !== 'application/json') {
    throw Object.assign(new Error(), { status: 415 })
  }
  const reader = req.body?.getReader()
  if (!reader) throw new SyntaxError()
  const bytes = new Uint8Array(maximum)
  let size = 0
  while (true) {
    const { value, done } = await reader.read()
    if (done) break
    if (size + value.length > maximum) {
      await reader.cancel()
      throw Object.assign(new Error(), { status: 413 })
    }
    bytes.set(value, size)
    size += value.length
  }
  const data = JSON.parse(new TextDecoder().decode(bytes.subarray(0, size)))
  if (!data || typeof data !== 'object' || Array.isArray(data)) throw new SyntaxError()
  return data
}

export default {
  async fetch(req, env) {
    const origin = req.headers.get('origin')
    const headers = new Headers({
      'Cache-Control': 'no-store',
      'X-Content-Type-Options': 'nosniff',
      Vary: 'Origin',
    })
    const reply = ({ status = 200, ...body }) => Response.json(body, { headers, status })
    if (origin && origin !== env.QUHAN_FRONTEND_ORIGIN) {
      return reply({ status: 403, error: '此站点无法连接书房。' })
    }
    if (origin && origin === env.QUHAN_FRONTEND_ORIGIN) {
      headers.set('Access-Control-Allow-Origin', origin)
      headers.set('Access-Control-Allow-Methods', 'GET, POST, OPTIONS')
      headers.set('Access-Control-Allow-Headers', 'Authorization, Content-Type')
      headers.set('Access-Control-Max-Age', '600')
    }
    if (req.method === 'OPTIONS') return new Response(null, { status: 204, headers })

    const timeZone = env.QUHAN_TIME_ZONE || 'Asia/Shanghai'
    const url = new URL(req.url)
    const route = `${req.method} ${url.pathname}`
    const supportsFocusPause = url.searchParams.get('focus') === '2'
    const invites = { owner: env.QUHAN_OWNER_INVITE_SHA256, admin: env.QUHAN_ADMIN_INVITE_SHA256 }
    const entryCodes = { owner: env.QUHAN_OWNER_ENTRY_CODE, admin: env.QUHAN_ADMIN_ENTRY_CODE }
    const accessMode = Boolean(env.QUHAN_ACCESS_STORE)
    // Any listener configured for Access must fail closed, even on an incomplete internal context.
    if (accessMode && !env.QUHAN_VERIFIED_ACCESS && route !== 'GET /health') return reply({status:403,error:'未验证的访问身份。'})
    const credentials = accessMode && env.QUHAN_VERIFIED_ACCESS
      ? accessCredentials(env,entryCodes,headers) : studyCredentials(env.STUDY_DB, invites, entryCodes)
    const database = studyDatabase(env.STUDY_DB, timeZone)
    const visits = studyVisits(env.STUDY_DB)
    const greenhouse = studyGreenhouse(env.STUDY_DB)
    const locked = () => reply({ status: 401, error: '书房已锁定，请重新输入入口码。' })

    try {
      if (route === 'GET /health') {
        if (!entryCodes.owner || !entryCodes.admin) return reply({ status: 503, ready: false })
        await env.STUDY_DB.batch([
          env.STUDY_DB.prepare('SELECT 1 FROM journal LIMIT 1'),
          env.STUDY_DB.prepare('SELECT 1 FROM study_notes LIMIT 1'),
          env.STUDY_DB.prepare('SELECT 1 FROM memory_wall LIMIT 1'),
          env.STUDY_DB.prepare('SELECT 1 FROM future_letters LIMIT 1'),
          env.STUDY_DB.prepare('SELECT 1 FROM study_notes_read LIMIT 1'),
          env.STUDY_DB.prepare('SELECT 1 FROM study_lamp_notes LIMIT 1'),
          env.STUDY_DB.prepare('SELECT 1 FROM study_goal LIMIT 1'),
          env.STUDY_DB.prepare('SELECT 1 FROM study_note_details LIMIT 1'),
          env.STUDY_DB.prepare('SELECT 1 FROM study_admin_notes_read LIMIT 1'),
          env.STUDY_DB.prepare('SELECT 1 FROM study_visits LIMIT 1'),
          env.STUDY_DB.prepare('SELECT 1 FROM study_visit_cup LIMIT 1'),
          env.STUDY_DB.prepare('SELECT 1 FROM study_visit_effects LIMIT 1'),
          env.STUDY_DB.prepare('SELECT 1 FROM garden_seeds LIMIT 1'),
          env.STUDY_DB.prepare('SELECT 1 FROM greenhouse_plant LIMIT 1'),
          env.STUDY_DB.prepare('SELECT 1 FROM greenhouse_care LIMIT 1'),
          env.STUDY_DB.prepare('SELECT 1 FROM greenhouse_window LIMIT 1'),
          env.STUDY_DB.prepare('SELECT 1 FROM greenhouse_strokes LIMIT 1'),
          env.STUDY_DB.prepare('SELECT 1 FROM greenhouse_mosaic LIMIT 1'),
          env.STUDY_DB.prepare('SELECT 1 FROM greenhouse_flower_marks LIMIT 1'),
          env.STUDY_DB.prepare('SELECT 1 FROM greenhouse_wind_chime LIMIT 1'),
        ])
        return reply({ ready: true })
      }
      if (route === 'GET /identity') return reply(accessMode ? {mode:'access',role:env.QUHAN_VERIFIED_ACCESS.role} : {mode:'invite'})
      if (accessMode && route === 'POST /lock') {
        await credentials.lock(req.headers.get('authorization')?.match(/^Bearer ([\w-]{43})$/)?.[1])
        return reply({locked:true})
      }
      if (route === 'POST /unlock') {
        const login = await credentials.unlock(await readBody(req))
        if (login.status) return reply(login)
        let snapshot = await database.snapshot(login.role)
        if (login.role === 'owner' && snapshot.state.roomRewards?.freeWeek == null) {
          const reward = await database.mutate('owner', { type: 'syncRoomRewards' }, crypto.randomUUID(), await digest(login.session))
          if (reward.status) return reply(reward)
          snapshot = await database.snapshot('owner')
        }
        return reply(studyView(login.role, { ...login, ...snapshot, timeZone }, supportsFocusPause))
      }
      const secret = req.headers.get('authorization')?.match(/^Bearer ([\w-]{43})$/)?.[1]
      const role = await credentials.authenticate(secret)
      if (!role) return locked()

      switch (route) {
        case 'GET /winter': {
          const {state}=await database.snapshot(role)
          const w=state.winter
          if(!w?.letter || (role!=='admin'&&!w.opened))return reply({status:403,error:'未拆封'})
          return reply({photo:w.letter.photo,audio:w.letter.audio,id:w.letter.id})
        }
        case 'POST /winter': {
          if(role!=='admin')return reply({status:403,error:'仅守护者可写信'})
          const {action,requestId}=await readBody(req,192*1024)
          if(action?.type!=='winterLetter')return reply({status:400,error:'请检查信件'})
          return reply(studyView(role,await database.mutate(role,action,requestId,await digest(secret)),supportsFocusPause))
        }
        case 'GET /study':
          return reply(studyView(role, await database.snapshot(role), supportsFocusPause))
        case 'GET /notes':
          return reply(await database.olderNotes(Number(new URL(req.url).searchParams.get('before'))))
        case 'GET /greenhouse':
          return reply(await greenhouse.snapshot(role))
        case 'POST /greenhouse':
          return reply(await greenhouse.update(role, await readBody(req), await digest(secret)))
        case 'GET /visit':
          return reply(await visits.snapshot(role))
        case 'POST /visit':
          if (role !== 'admin') return reply({ status: 403, error: '此账号不能通过后台来访。' })
          return reply(await visits.update(await readBody(req), await digest(secret)))
        case 'POST /action': {
          const { action, requestId } = await readBody(req)
          if (!await credentials.authenticate(secret)) return locked()
          return reply(studyView(role, await database.mutate(role, action, requestId, await digest(secret)), supportsFocusPause))
        }
        case 'POST /lock':
          await credentials.lock(secret)
          return reply({ locked: true })
        default:
          return reply({ status: 404, error: '没有找到此页面。' })
      }
    } catch (error) {
      const status = error.status ?? (error instanceof SyntaxError ? 400 : 500)
      if (status === 500) console.error('Shared study request failed')
      return reply({ status, error: status === 500 ? '书房暂时无法保存，请稍后再试。' : '请求格式有误或内容过大。' })
    }
  },
}

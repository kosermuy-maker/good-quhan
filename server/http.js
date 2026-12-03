import { createServer } from 'node:http'

const maxBody = 2 * 1024 * 1024

async function readBody(req) {
  if (req.headers['content-type']?.split(';')[0] !== 'application/json') {
    throw Object.assign(new Error(), { status: 415 })
  }
  const chunks = []
  let bytes = 0
  for await (const chunk of req.iterator({ destroyOnReturn: false })) {
    bytes += chunk.length
    if (bytes > maxBody) throw Object.assign(new Error(), { status: 413 })
    chunks.push(chunk)
  }
  const data = JSON.parse(Buffer.concat(chunks).toString('utf8'))
  if (!data || typeof data !== 'object' || Array.isArray(data)) throw new SyntaxError()
  return data
}

export function createStudyServer(database, frontendOrigin) {
  return createServer(async (req, res) => {
    const origin = req.headers.origin
    res.setHeader('Cache-Control', 'no-store')
    res.setHeader('X-Content-Type-Options', 'nosniff')
    res.setHeader('Content-Type', 'application/json; charset=utf-8')
    res.setHeader('Vary', 'Origin')
    const reply = (data) => {
      const { status = 200, ...body } = data
      res.writeHead(status)
      res.end(JSON.stringify(body))
    }

    if (origin && origin !== frontendOrigin) {
      return reply({ status: 403, error: '此站点无法连接书房。' })
    }
    if (origin === frontendOrigin) {
      res.setHeader('Access-Control-Allow-Origin', frontendOrigin)
      res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS')
      res.setHeader('Access-Control-Allow-Headers', 'Authorization, Content-Type')
    }
    if (req.method === 'OPTIONS') {
      res.writeHead(204).end()
      return
    }

    const route = `${req.method} ${req.url}`
    try {
      if (route === 'GET /health') return reply({ ready: true })
      if (route === 'POST /unlock') return reply(database.unlock(await readBody(req)))
      const secret = req.headers.authorization?.match(/^Bearer ([\w-]{43})$/)?.[1]
      const role = database.authenticate(secret)
      if (!role) return reply({ status: 401, error: '书房已锁定，请重新输入入口码。' })

      switch (route) {
        case 'GET /study':
          return reply(database.snapshot())
        case 'POST /action': {
          const { action, requestId } = await readBody(req)
          // The body can arrive after a parallel lock request. Re-check the session before writing.
          if (!database.authenticate(secret)) return reply({ status: 401, error: '书房已锁定，请重新输入入口码。' })
          return reply(database.mutate(role, action, requestId))
        }
        case 'POST /lock':
          database.lock(secret)
          return reply({ locked: true })
        default:
          return reply({ status: 404, error: '没有找到此页面。' })
      }
    } catch (error) {
      const status = error.status ?? (error instanceof SyntaxError ? 400 : 500)
      if (status === 500) console.error('Shared study request failed', error.code ?? error.name)
      return reply({ status, error: status === 500 ? '书房暂时无法保存，请稍后再试。' : '请求格式有误或内容过大。' })
    }
  })
}

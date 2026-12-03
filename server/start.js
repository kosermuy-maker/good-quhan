import { dirname } from 'node:path'
import { mkdirSync } from 'node:fs'
import { openStudyDatabase } from './database.js'
import { createStudyServer } from './http.js'

const {
  QUHAN_FRONTEND_ORIGIN: origin,
  QUHAN_OWNER_INVITE_SHA256: owner = '',
  QUHAN_ADMIN_INVITE_SHA256: admin = '',
  QUHAN_DB_PATH: path,
  PORT = 8787,
  HOST = '127.0.0.1',
} = process.env

if (!path || !origin || new URL(origin).origin !== origin
  || !(owner || admin) || [owner, admin].some((value) => value && !/^[a-f0-9]{64}$/.test(value))
  || owner === admin) {
  throw new Error('Set QUHAN_DB_PATH, QUHAN_FRONTEND_ORIGIN, and separate invite digests. See README.')
}

process.umask(0o077)
mkdirSync(dirname(path), { recursive: true })
const database = openStudyDatabase(path, { owner, admin })
const server = createStudyServer(database, origin)
server.listen(Number(PORT), HOST, () => console.log(`QUHAN server listening on ${HOST}:${PORT}`))
for (const signal of ['SIGINT', 'SIGTERM']) {
  process.once(signal, () => server.close(() => database.close()))
}

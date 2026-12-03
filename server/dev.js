import { runLocalWorker } from './local-runtime.js'

const {
  QUHAN_FRONTEND_ORIGIN = 'http://127.0.0.1:5173',
  QUHAN_TIME_ZONE = 'Asia/Shanghai',
  QUHAN_OWNER_INVITE_SHA256 = '',
  QUHAN_ADMIN_INVITE_SHA256 = '',
  QUHAN_OWNER_ENTRY_CODE = '',
  QUHAN_ADMIN_ENTRY_CODE = '',
  QUHAN_D1_LOCAL_PATH = '.quhan/d1',
  PORT = 8787,
} = process.env

if (!QUHAN_OWNER_INVITE_SHA256 || !QUHAN_ADMIN_INVITE_SHA256 || !QUHAN_OWNER_ENTRY_CODE || !QUHAN_ADMIN_ENTRY_CODE) {
  throw new Error('Set local invite digests and entry codes before running the Worker. See README.')
}

const runtime = await runLocalWorker({
  bindings: {
    QUHAN_FRONTEND_ORIGIN, QUHAN_TIME_ZONE, QUHAN_OWNER_INVITE_SHA256, QUHAN_ADMIN_INVITE_SHA256,
    QUHAN_OWNER_ENTRY_CODE, QUHAN_ADMIN_ENTRY_CODE,
  },
  d1Persist: QUHAN_D1_LOCAL_PATH,
  port: Number(PORT),
})

console.log(`QUHAN Workers local runtime listening at ${await runtime.ready}`)
for (const signal of ['SIGINT', 'SIGTERM']) process.once(signal, () => runtime.dispose())

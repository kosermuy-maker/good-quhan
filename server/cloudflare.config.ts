import { bindings, defineConfig } from 'cf/config'

const databaseId = process.env.QUHAN_D1_DATABASE_ID
const workerName = process.env.QUHAN_WORKER_NAME

if (!databaseId || !workerName) {
  throw new Error('Set QUHAN_D1_DATABASE_ID and QUHAN_WORKER_NAME before building for Cloudflare.')
}

export default defineConfig({
  worker: {
    name: workerName,
    entrypoint: './worker.js',
    compatibilityDate: '2026-12-03',
    workersDev: true,
    previewUrls: false,
    env: {
      STUDY_DB: bindings.d1({ id: databaseId }),
      QUHAN_FRONTEND_ORIGIN: bindings.text(process.env.QUHAN_FRONTEND_ORIGIN || 'https://kosermuy-maker.github.io'),
      QUHAN_TIME_ZONE: bindings.text(process.env.QUHAN_TIME_ZONE || 'Asia/Shanghai'),
    },
    observability: {
      enabled: true,
      logs: { enabled: true, invocationLogs: false },
      traces: { enabled: true, headSamplingRate: 0.1 },
    },
  },
})

import { readFile, readdir } from 'node:fs/promises'
import { fileURLToPath } from 'node:url'
import { build } from 'esbuild'
import { Miniflare } from 'miniflare'

const compatibilityDate = '2026-12-03'

export async function runLocalWorker({ bindings, d1Persist = false, port = 0 }) {
  const entry = new URL('./worker.js', import.meta.url)
  const { outputFiles } = await build({
    entryPoints: [fileURLToPath(entry)],
    bundle: true,
    format: 'esm',
    write: false,
  })
  const env = Object.fromEntries(Object.entries(bindings).map(([name, value]) => [name, { type: 'text', value }]))
  const runtime = new Miniflare({
    workers: [{
      config: {
        name: 'quhan-local-study',
        compatibilityDate,
        manifest: {
          mainModule: 'worker.js',
          modules: { 'worker.js': { type: 'esm', contents: outputFiles[0].text } },
        },
        env: { ...env, STUDY_DB: { type: 'd1', id: 'quhan-local-study' } },
      },
    }],
    resourcePersistencePath: d1Persist || undefined,
    host: '127.0.0.1',
    port,
    cf: false,
    enableDevRegistry: false,
    telemetry: { enabled: false },
    logRequests: false,
  })
  try {
    const database = await runtime.getD1Database('STUDY_DB')
    const migrations = new URL('./migrations/', import.meta.url)
    const files = (await readdir(migrations)).filter((name) => name.endsWith('.sql')).sort()
    for (const file of files) {
      const schema = await readFile(new URL(file, migrations), 'utf8')
      await database.batch(schema.split(';').map((sql) => sql.trim()).filter(Boolean).map((sql) => database.prepare(sql)))
    }
    return runtime
  } catch (error) {
    await runtime.dispose()
    throw error
  }
}

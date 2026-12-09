import { defineConfig, loadEnv } from 'vite'
import { fileURLToPath } from 'node:url'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import production from './config/production.json' with { type: 'json' }

function productionApiOrigin() {
  if (production.apiUrl === '') return ''
  const url = new URL(production.apiUrl)
  if (url.protocol !== 'https:' || url.username || url.password || url.pathname !== '/' || url.search || url.hash) {
    throw new Error('config/production.json must contain a bare public HTTPS API origin.')
  }
  return url.origin
}

export default defineConfig(({ command, mode }) => {
  const env = loadEnv(mode, process.cwd(), 'VITE_')
  const apiUrl = env.VITE_QUHAN_API_URL?.trim()
    || (command === 'build' && mode === 'production' ? productionApiOrigin() : '')

  return {
    define: { 'import.meta.env.VITE_QUHAN_API_URL': JSON.stringify(apiUrl || null) },
    base: './',
    plugins: [react(), tailwindcss()],
    build: {
      rolldownOptions: {
        input: {
          cottage: fileURLToPath(new URL('./index.html', import.meta.url)),
          bottleTide: fileURLToPath(new URL('./experiences/bottle-tide/index.html', import.meta.url)),
        },
        output: {
          codeSplitting: {
            groups: [{ name: 'three-core', test: /three[\\/]build[\\/]three\.core\.js$/ }],
          },
        },
      },
    },
  }
})

import { writeFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { defineConfig, loadEnv } from 'vite'
import react from '@vitejs/plugin-react'
import { youtubeDownloadPlugin } from './scripts/youtubeDownload.mjs'
import { sitemapPlugin } from './scripts/writeSitemap.mjs'

function studioCloud() {
  return {
    name: 'studio-cloud',
    configResolved(config) {
      const fileEnv = loadEnv(config.mode, config.root, 'VITE_')
      const url = (process.env.VITE_SUPABASE_URL || fileEnv.VITE_SUPABASE_URL || '').trim()
      const anon = (process.env.VITE_SUPABASE_ANON_KEY || fileEnv.VITE_SUPABASE_ANON_KEY || '').trim()
      writeFileSync(resolve(config.root, 'public/studio/cloud-config.json'), JSON.stringify({ url, anon }))
    },
  }
}

export default defineConfig({
  plugins: [react(), studioCloud(), youtubeDownloadPlugin(), sitemapPlugin()],
  server: { port: 5173, host: '127.0.0.1' },
  build: {
    rollupOptions: {
      input: {
        main: resolve('index.html'),
        admin: resolve('admin.html'),
      },
      output: {
        manualChunks(id) {
          if (id.includes('node_modules/react') || id.includes('node_modules/scheduler')) return 'react'
          if (id.includes('node_modules/@supabase')) return 'supabase'
        },
      },
    },
  },
})

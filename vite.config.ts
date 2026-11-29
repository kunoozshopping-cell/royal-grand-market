import { existsSync, renameSync, writeFileSync } from 'node:fs'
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

/**
 * Serve the SPA shell as /app.html so Vercel can rewrite "/" to api/render-home.
 * Static dist/index.html would otherwise win over rewrites and skip the SSR homepage.
 */
function spaAsAppHtml() {
  return {
    name: 'spa-as-app-html',
    transformIndexHtml(html) {
      // Defer heavy chunks — only the main module should block first paint.
      return html
        .replace(/<link rel="modulepreload"[^>]*href="[^"]*supabase[^"]*"[^>]*>\s*/gi, '')
        .replace(/<link rel="modulepreload"[^>]*href="[^"]*legal[^"]*"[^>]*>\s*/gi, '')
        .replace(/<link rel="modulepreload"[^>]*href="[^"]*react[^"]*"[^>]*>\s*/gi, '')
    },
    closeBundle() {
      const from = resolve('dist/index.html')
      const to = resolve('dist/app.html')
      if (existsSync(from)) renameSync(from, to)
    },
  }
}

/** Keep in sync with src/admin/deskPath.ts → DESK_HTML */
const DESK_HTML = 'ops-vx9m2q7p.html'

export default defineConfig({
  plugins: [react(), studioCloud(), youtubeDownloadPlugin(), sitemapPlugin(), spaAsAppHtml()],
  server: { port: 5173, host: '127.0.0.1' },
  build: {
    rollupOptions: {
      input: {
        main: resolve('index.html'),
        admin: resolve(DESK_HTML),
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

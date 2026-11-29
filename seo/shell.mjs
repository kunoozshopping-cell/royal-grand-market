import { existsSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { CACHE_ERROR, RETRY_AFTER_SEC } from './config.mjs'
import { homeHead } from './head.mjs'

const SEO_BLOCK = /<!--\s*rgm:seo:start\s*-->[\s\S]*?<!--\s*rgm:seo:end\s*-->/i
const ROOT_BLOCK = /<div id="root"[^>]*>[\s\S]*?<\/div>/i

let shellCache = { at: 0, html: '', host: '' }

export function requestOrigin(req) {
  const host = String(req.headers?.['x-forwarded-host'] || req.headers?.host || 'royalgrandmarket.com')
    .split(',')[0]
    .trim()
  const proto = String(req.headers?.['x-forwarded-proto'] || 'https').split(',')[0].trim() || 'https'
  return { origin: `${proto}://${host}`, host }
}

function shellFromDisk() {
  const roots = [process.cwd(), join(process.cwd(), 'dist'), join(process.cwd(), '..')]
  for (const root of roots) {
    for (const name of ['app.html', 'index.html']) {
      const path = join(root, name)
      if (existsSync(path)) {
        try {
          return readFileSync(path, 'utf8')
        } catch {
          /* try next */
        }
      }
    }
  }
  return ''
}

export async function getShell(req) {
  const { origin, host } = requestOrigin(req)
  const now = Date.now()
  if (shellCache.html && shellCache.host === host && now - shellCache.at < 5 * 60_000) {
    return shellCache.html
  }
  const local = shellFromDisk()
  if (local) {
    shellCache = { at: now, html: local, host }
    return local
  }
  // Prefer /app.html (prod SPA shell). Fall back to /index.html for local Vite.
  let response = await fetch(`${origin}/app.html`, { headers: { Accept: 'text/html' } })
  if (!response.ok) {
    response = await fetch(`${origin}/index.html`, { headers: { Accept: 'text/html' } })
  }
  if (!response.ok) throw new Error(`shell ${response.status}`)
  const html = await response.text()
  shellCache = { at: now, html, host }
  return html
}

export function inject(shell, { head, body = '', status = 200 } = {}) {
  let html = String(shell || '')
  const headBlock = `<!-- rgm:seo:start -->\n${head || homeHead()}\n    <!-- rgm:seo:end -->`
  if (SEO_BLOCK.test(html)) html = html.replace(SEO_BLOCK, headBlock)
  else if (/<\/head>/i.test(html)) html = html.replace(/<\/head>/i, `${headBlock}\n  </head>`)

  if (body) {
    const root = `<div id="root">${body}</div>`
    if (ROOT_BLOCK.test(html)) html = html.replace(ROOT_BLOCK, root)
    else html = html.replace(/<body[^>]*>/i, (open) => `${open}\n${root}`)
  }

  return { html, status }
}

export function withNoIndex(shell, body = '') {
  let html = String(shell || '')
  if (!/name=["']robots["']/i.test(html)) {
    html = html.replace(/<\/head>/i, '    <meta name="robots" content="noindex" />\n  </head>')
  }
  if (body) {
    const root = `<div id="root">${body}</div>`
    if (ROOT_BLOCK.test(html)) html = html.replace(ROOT_BLOCK, root)
  }
  return html
}

export function sendHtml(res, status, html, cache, extraHeaders = {}) {
  res.statusCode = status
  res.setHeader('Content-Type', 'text/html; charset=utf-8')
  res.setHeader('Cache-Control', cache)
  for (const [key, value] of Object.entries(extraHeaders)) {
    if (value != null && value !== '') res.setHeader(key, String(value))
  }
  res.end(html)
}

/** 503 page for desk/upstream failure — keep homepage canonical when falling back on /. */
export function sendServiceUnavailable(res, shell, { head, body } = {}) {
  const { html } = inject(shell, {
    head: head || homeHead(),
    body:
      body ||
      '<main class="seo-fallback"><h1>Temporarily unavailable</h1><p>Please try again in a minute.</p><p><a href="/">Royal Grand Market</a></p></main>',
    status: 503,
  })
  sendHtml(res, 503, html, CACHE_ERROR, { 'Retry-After': RETRY_AFTER_SEC })
}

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

export async function getShell(req) {
  const { origin, host } = requestOrigin(req)
  const now = Date.now()
  if (shellCache.html && shellCache.host === host && now - shellCache.at < 5 * 60_000) {
    return shellCache.html
  }
  const response = await fetch(`${origin}/index.html`, { headers: { Accept: 'text/html' } })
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

export function sendHtml(res, status, html, cache) {
  res.statusCode = status
  res.setHeader('Content-Type', 'text/html; charset=utf-8')
  res.setHeader('Cache-Control', cache)
  res.end(html)
}

import {
  headFor,
  injectSeo,
  publicListings,
  readDesk,
  safeId,
  withNoIndex,
} from '../scripts/seoShared.mjs'

const CACHE = 'public, s-maxage=300, stale-while-revalidate=86400'

function env(name) {
  return String(process.env[name] || '').trim()
}

function requestOrigin(req) {
  const host = String(req.headers['x-forwarded-host'] || req.headers.host || 'royalgrandmarket.com')
    .split(',')[0]
    .trim()
  const proto = String(req.headers['x-forwarded-proto'] || 'https').split(',')[0].trim() || 'https'
  return `${proto}://${host}`
}

async function fetchShell(origin) {
  const response = await fetch(`${origin}/index.html`, {
    headers: { Accept: 'text/html' },
  })
  if (!response.ok) throw new Error(`shell ${response.status}`)
  return response.text()
}

function send(res, status, html) {
  res.statusCode = status
  res.setHeader('Content-Type', 'text/html; charset=utf-8')
  res.setHeader('Cache-Control', CACHE)
  res.end(html)
}

export default async function handler(req, res) {
  const origin = requestOrigin(req)
  let shell = ''
  try {
    shell = await fetchShell(origin)
  } catch {
    send(res, 200, '<!doctype html><html><head><title>RGM</title></head><body></body></html>')
    return
  }

  const id = safeId(req.query?.id)
  if (!id) {
    send(res, 404, withNoIndex(shell))
    return
  }

  const base = env('VITE_SUPABASE_URL')
  const anon = env('VITE_SUPABASE_ANON_KEY')
  if (!base || !anon) {
    send(res, 200, shell)
    return
  }

  try {
    const docs = await readDesk(base, anon)
    const { items } = publicListings(docs)
    const item = items.find((row) => row.id === id)
    if (!item) {
      send(res, 404, withNoIndex(shell))
      return
    }
    send(res, 200, injectSeo(shell, headFor(item, { origin: 'https://royalgrandmarket.com' })))
  } catch {
    send(res, 200, shell)
  }
}

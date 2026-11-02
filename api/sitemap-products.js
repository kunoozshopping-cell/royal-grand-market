import { ORIGIN, publicListings, readDesk, safeId } from '../scripts/seoShared.mjs'

const CACHE = 'public, s-maxage=300, stale-while-revalidate=86400'

function env(name) {
  return String(process.env[name] || '').trim()
}

function xmlEscape(value) {
  return String(value)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;')
}

function day(value) {
  const stamp = Date.parse(String(value || ''))
  if (!Number.isFinite(stamp)) return new Date().toISOString().slice(0, 10)
  return new Date(stamp).toISOString().slice(0, 10)
}

export default async function handler(req, res) {
  res.setHeader('Content-Type', 'application/xml; charset=utf-8')
  res.setHeader('Cache-Control', CACHE)

  const empty = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
</urlset>
`

  const base = env('VITE_SUPABASE_URL')
  const anon = env('VITE_SUPABASE_ANON_KEY')
  if (!base || !anon) {
    res.statusCode = 200
    res.end(empty)
    return
  }

  try {
    const docs = await readDesk(base, anon)
    const { items, listingsUpdatedAt } = publicListings(docs)
    const lastmod = day(listingsUpdatedAt)
    const body = items
      .map((item) => {
        const id = safeId(item.id)
        if (!id) return ''
        return `  <url>
    <loc>${xmlEscape(`${ORIGIN}/item/${encodeURIComponent(id)}`)}</loc>
    <lastmod>${xmlEscape(lastmod)}</lastmod>
    <changefreq>weekly</changefreq>
    <priority>0.8</priority>
  </url>`
      })
      .filter(Boolean)
      .join('\n')

    res.statusCode = 200
    res.end(`<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${body}
</urlset>
`)
  } catch {
    res.statusCode = 200
    res.end(empty)
  }
}

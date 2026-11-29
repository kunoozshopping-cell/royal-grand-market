import { existsSync, readdirSync, readFileSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..')
const ORIGIN = 'https://royalgrandmarket.com'
const TODAY = new Date().toISOString().slice(0, 10)

const SAMPLE_IDS = new Set([
  'house-long',
  'house-short',
  'wedding-suite',
  'logo-system',
  'story-frames',
  'supper-menu',
  'atelier-resume',
  'evening-cards',
  'perfume-labels',
  'market-posts',
  'faceless-broll',
  'official-card',
  'official-prompt',
  'official-brand',
  'official-app',
])

function readDotEnv() {
  const bag = {}
  for (const name of ['.env.local', '.env']) {
    const file = join(ROOT, name)
    if (!existsSync(file)) continue
    for (const line of readFileSync(file, 'utf8').split(/\r?\n/)) {
      const trimmed = line.trim()
      if (!trimmed || trimmed.startsWith('#')) continue
      const cut = trimmed.indexOf('=')
      if (cut < 1) continue
      const key = trimmed.slice(0, cut).trim()
      let value = trimmed.slice(cut + 1).trim()
      if ((value.startsWith('"') && value.endsWith('"')) || (value.startsWith("'") && value.endsWith("'"))) {
        value = value.slice(1, -1)
      }
      if (key && bag[key] == null) bag[key] = value
    }
  }
  return bag
}

function xmlEscape(value) {
  return String(value)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;')
}

function loc(path) {
  const clean = path.startsWith('/') ? path : `/${path}`
  return `${ORIGIN}${clean}`
}

function sampleId(id) {
  return !id || SAMPLE_IDS.has(id) || id.startsWith('sale-window-') || id.startsWith('sale-hana-')
}

function asRows(value) {
  return Array.isArray(value) ? value : []
}

function day(value) {
  const stamp = Date.parse(String(value || ''))
  if (!Number.isFinite(stamp)) return TODAY
  return new Date(stamp).toISOString().slice(0, 10)
}

async function pullDesk(base, key, anon) {
  const href = `${base}/rest/v1/desk_documents?key=eq.${encodeURIComponent(key)}&select=payload,updated_at`
  const response = await fetch(href, {
    headers: {
      apikey: anon,
      Authorization: `Bearer ${anon}`,
      Accept: 'application/json',
    },
  })
  if (!response.ok) return { payload: null, updatedAt: '' }
  const rows = await response.json()
  const row = Array.isArray(rows) ? rows[0] : null
  return { payload: row?.payload ?? null, updatedAt: typeof row?.updated_at === 'string' ? row.updated_at : '' }
}

function staticPages() {
  const pages = [
    { path: '/', changefreq: 'daily', priority: '1.0' },
    { path: '/about', changefreq: 'yearly', priority: '0.4' },
    { path: '/contact', changefreq: 'yearly', priority: '0.4' },
    { path: '/license', changefreq: 'yearly', priority: '0.4' },
    { path: '/privacy', changefreq: 'yearly', priority: '0.3' },
    { path: '/terms', changefreq: 'yearly', priority: '0.3' },
    { path: '/refund', changefreq: 'yearly', priority: '0.3' },
    { path: '/sell', changefreq: 'monthly', priority: '0.5' },
    { path: '/builder', changefreq: 'weekly', priority: '0.5' },
    { path: '/studio/', changefreq: 'weekly', priority: '0.5' },
  ]
  const publicDir = join(ROOT, 'public')
  if (existsSync(publicDir)) {
    for (const name of readdirSync(publicDir)) {
      if (!name.endsWith('.html')) continue
      if (name.startsWith('google')) continue
      pages.push({ path: `/${name}`, changefreq: 'monthly', priority: '0.4' })
    }
  }
  return pages
}

function productPaths(docs) {
  const assets = asRows(docs.assets)
  const sellers = asRows(docs.sellers)
  const shops = asRows(docs.shops)
  const copyrights = asRows(docs.copyrights)
  const catalog = docs.catalog && typeof docs.catalog === 'object' && !Array.isArray(docs.catalog) ? docs.catalog : {}
  const holds = new Set(asRows(docs.holds).map((item) => String(item)))
  const blocked = new Set(
    copyrights.filter((item) => item && item.status === 'copyright' && item.id).map((item) => String(item.id)),
  )
  const approved = new Set(
    shops
      .filter((shop) => shop && shop.status === 'approved' && typeof shop.name === 'string' && shop.name.trim())
      .map((shop) => shop.name.trim().toLowerCase()),
  )
  approved.add('rgm official')

  const paths = []
  const seen = new Set()

  function addItem(id, stamp) {
    const key = String(id || '').trim()
    if (!key || sampleId(key) || blocked.has(key) || holds.has(key)) return
    const hidden = catalog[key]?.hidden
    if (hidden) return
    if (seen.has(key)) return
    seen.add(key)
    paths.push({ path: `/item/${encodeURIComponent(key)}`, lastmod: day(stamp), changefreq: 'weekly', priority: '0.8' })
  }

  for (const asset of assets) {
    if (!asset || typeof asset !== 'object') continue
    const fileUrl = typeof asset.fileUrl === 'string' ? asset.fileUrl.trim() : ''
    if (!fileUrl) continue
    addItem(asset.id, docs.assetsAt)
  }

  for (const item of sellers) {
    if (!item || typeof item !== 'object') continue
    const seller = typeof item.seller === 'string' ? item.seller.trim().toLowerCase() : ''
    const fileUrl = typeof item.fileUrl === 'string' ? item.fileUrl.trim() : ''
    if (!seller || !approved.has(seller) || !fileUrl) continue
    addItem(item.id, docs.sellersAt)
  }

  for (const shop of shops) {
    if (!shop || shop.status !== 'approved') continue
    const name = typeof shop.name === 'string' ? shop.name.trim() : ''
    if (!name || name.toLowerCase() === 'rgm official') continue
    paths.push({
      path: `/shop/${encodeURIComponent(name)}`,
      lastmod: day(docs.shopsAt),
      changefreq: 'weekly',
      priority: '0.6',
    })
  }

  return paths
}

function render(urls) {
  const body = urls
    .map(
      (row) => `  <url>
    <loc>${xmlEscape(loc(row.path))}</loc>
    <lastmod>${xmlEscape(row.lastmod || TODAY)}</lastmod>
    <changefreq>${xmlEscape(row.changefreq || 'weekly')}</changefreq>
    <priority>${xmlEscape(row.priority || '0.5')}</priority>
  </url>`,
    )
    .join('\n')
  return `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${body}
</urlset>
`
}

export async function writeSitemap() {
  const fileEnv = readDotEnv()
  const base = (process.env.VITE_SUPABASE_URL || fileEnv.VITE_SUPABASE_URL || '').replace(/\/$/, '')
  const anon = process.env.VITE_SUPABASE_ANON_KEY || fileEnv.VITE_SUPABASE_ANON_KEY || ''
  const docs = {
    assets: [],
    sellers: [],
    shops: [],
    copyrights: [],
    catalog: {},
    holds: [],
    assetsAt: TODAY,
    sellersAt: TODAY,
    shopsAt: TODAY,
  }

  if (base && anon) {
    try {
      const [assets, sellers, shops, copyrights, catalog, holds] = await Promise.all([
        pullDesk(base, 'rgm-official-assets', anon),
        pullDesk(base, 'rgm-seller-listings', anon),
        pullDesk(base, 'rgm-shops', anon),
        pullDesk(base, 'rgm-copyright', anon),
        pullDesk(base, 'rgm-catalog', anon),
        pullDesk(base, 'rgm-seller-holds', anon),
      ])
      docs.assets = asRows(assets.payload)
      docs.sellers = asRows(sellers.payload)
      docs.shops = asRows(shops.payload)
      docs.copyrights = asRows(copyrights.payload)
      docs.catalog = catalog.payload && typeof catalog.payload === 'object' ? catalog.payload : {}
      docs.holds = asRows(holds.payload)
      docs.assetsAt = assets.updatedAt || TODAY
      docs.sellersAt = sellers.updatedAt || TODAY
      docs.shopsAt = shops.updatedAt || TODAY
    } catch {
      /* static URLs still write so Search Console can read the file */
    }
  }

  // Live product/shop/video sitemaps are api/*. Trust pages stay static (Hobby function limit).
  // Do not write a static public/sitemap.xml — /sitemap.xml 301s to /sitemap-index.xml.
  const trustSlugs = ['about', 'contact', 'license', 'privacy', 'terms', 'refund', 'sell']
  writeFileSync(
    join(ROOT, 'public', 'sitemap-pages.xml'),
    `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${trustSlugs
  .map(
    (slug) => `  <url>
    <loc>${ORIGIN}/${slug}</loc>
    <lastmod>${TODAY}</lastmod>
    <changefreq>monthly</changefreq>
    <priority>0.4</priority>
  </url>`,
  )
  .join('\n')}
</urlset>
`,
  )
  writeFileSync(
    join(ROOT, 'public', 'robots.txt'),
    `User-agent: *
Allow: /
Disallow: /api/

Sitemap: ${ORIGIN}/sitemap-index.xml
Sitemap: ${ORIGIN}/sitemap-products.xml
Sitemap: ${ORIGIN}/sitemap-categories.xml
Sitemap: ${ORIGIN}/sitemap-shops.xml
Sitemap: ${ORIGIN}/sitemap-videos.xml
Sitemap: ${ORIGIN}/sitemap-pages.xml
`,
  )
  const seen = new Set()
  let count = 0
  for (const row of [...staticPages().map((item) => ({ ...item, lastmod: TODAY })), ...productPaths(docs)]) {
    if (seen.has(row.path)) continue
    seen.add(row.path)
    count += 1
  }
  return count
}

export function sitemapPlugin() {
  return {
    name: 'rgm-sitemap',
    async buildStart() {
      await writeSitemap()
    },
  }
}

const startedDirectly = process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href
if (startedDirectly) {
  writeSitemap()
    .then((count) => {
      console.log(`robots.txt refreshed; live sitemap URLs counted ${count}`)
    })
    .catch((error) => {
      console.error(error instanceof Error ? error.message : error)
      process.exitCode = 1
    })
}

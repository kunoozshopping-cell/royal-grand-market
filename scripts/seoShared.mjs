/**
 * Shared product SEO helpers for build scripts and Vercel /api functions.
 * Shelf rules match Buy: approved shops, catalog hide/price, holds, blocked shops, copyright.
 */

export const ORIGIN = 'https://royalgrandmarket.com'
export const OG_DEFAULT = `${ORIGIN}/og-default.png`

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

const DESK_KEYS = [
  'rgm-official-assets',
  'rgm-seller-listings',
  'rgm-shops',
  'rgm-copyright',
  'rgm-catalog',
  'rgm-seller-holds',
]

export function esc(value) {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;')
}

/** Strip every http(s) URL and collapse whitespace for meta / schema text. */
export function seoText(value, max = 0) {
  let text = String(value ?? '')
    .replace(/https?:\/\/\S+/gi, ' ')
    .replace(/\s+/g, ' ')
    .trim()
  if (max > 0 && text.length > max) {
    const cut = text.slice(0, max)
    const at = cut.lastIndexOf(' ')
    text = (at > 40 ? cut.slice(0, at) : cut).trim()
    if (!/[.!?]$/.test(text)) text = `${text}…`
  }
  return text
}

export function safeId(value) {
  const id = String(value ?? '').trim()
  if (!id || id.length > 120) return ''
  if (!/^[A-Za-z0-9][A-Za-z0-9._-]*$/.test(id)) return ''
  return id
}

function asRows(value) {
  return Array.isArray(value) ? value : []
}

function sampleId(id) {
  return !id || SAMPLE_IDS.has(id) || id.startsWith('sale-window-') || id.startsWith('sale-hana-')
}

function firstSentence(text) {
  const clean = seoText(text)
  if (!clean) return ''
  const match = clean.match(/^(.+?[.!?])(\s|$)/)
  return match ? match[1].trim() : clean
}

function trimTitleAtWord(title, max) {
  if (title.length <= max) return title
  const cut = title.slice(0, max)
  const at = cut.lastIndexOf(' ')
  return (at > 20 ? cut.slice(0, at) : cut).trim()
}

/** Title-first document title. Keep identical to src/seo.ts listingTitle(). */
export function listingTitle(item) {
  const raw = seoText(item?.title || 'Product') || 'Product'
  const free = Number(item?.price) === 0
  const suffix = free ? ' — Free download' : ''
  const brand = ' | Royal Grand Market'
  let full = `${raw}${suffix}${brand}`
  if (full.length <= 65) return full
  full = `${raw}${suffix}`
  if (full.length <= 65) return full
  const budget = Math.max(20, 65 - suffix.length)
  return `${trimTitleAtWord(raw, budget)}${suffix}`
}

/** Meta description. Keep identical to src/seo.ts listingDescription(). */
export function listingDescription(item) {
  const category = seoText(item?.category || item?.market || 'digital file') || 'digital file'
  const seller = seoText(item?.seller || 'RGM') || 'RGM'
  const kind = Number(item?.price) === 0 ? 'Free' : 'Digital'
  const tail = `${kind} ${category} by ${seller}. Instant download on RGM.`
  const lead = firstSentence(item?.description || item?.blurb || '')
  let text = lead ? `${lead} ${tail}` : tail
  if (text.length > 155) text = seoText(text, 155)
  return text
}

function httpsImage(url) {
  const src = String(url || '').trim()
  if (/^https:\/\//i.test(src)) return src
  return OG_DEFAULT
}

/**
 * Read desk_documents keys with the anon key only (READ ONLY).
 * @returns {Promise<Record<string, { payload: unknown, updatedAt: string }>>}
 */
export async function readDesk(base, anon, keys = DESK_KEYS) {
  const root = String(base || '').replace(/\/$/, '')
  const key = String(anon || '')
  const bag = {}
  if (!root || !key) {
    for (const name of keys) bag[name] = { payload: null, updatedAt: '' }
    return bag
  }
  await Promise.all(
    keys.map(async (name) => {
      try {
        const href = `${root}/rest/v1/desk_documents?key=eq.${encodeURIComponent(name)}&select=payload,updated_at`
        const response = await fetch(href, {
          headers: {
            apikey: key,
            Authorization: `Bearer ${key}`,
            Accept: 'application/json',
          },
        })
        if (!response.ok) {
          bag[name] = { payload: null, updatedAt: '' }
          return
        }
        const rows = await response.json()
        const row = Array.isArray(rows) ? rows[0] : null
        bag[name] = {
          payload: row?.payload ?? null,
          updatedAt: typeof row?.updated_at === 'string' ? row.updated_at : '',
        }
      } catch {
        bag[name] = { payload: null, updatedAt: '' }
      }
    }),
  )
  return bag
}

/**
 * Public Buy-shelf listings with catalog price overrides applied.
 * @returns {{ items: object[], listingsUpdatedAt: string }}
 */
export function publicListings(docs) {
  const assets = asRows(docs['rgm-official-assets']?.payload)
  const sellers = asRows(docs['rgm-seller-listings']?.payload)
  const shops = asRows(docs['rgm-shops']?.payload)
  const copyrights = asRows(docs['rgm-copyright']?.payload)
  const catalogRaw = docs['rgm-catalog']?.payload
  const catalog = catalogRaw && typeof catalogRaw === 'object' && !Array.isArray(catalogRaw) ? catalogRaw : {}
  const holds = new Set(asRows(docs['rgm-seller-holds']?.payload).map((item) => String(item).toLowerCase()))

  const blockedIds = new Set(
    copyrights.filter((item) => item && item.status === 'copyright' && item.id).map((item) => String(item.id)),
  )

  const closedSellers = new Set(
    shops
      .filter(
        (shop) =>
          shop &&
          typeof shop.name === 'string' &&
          shop.name.trim().toLowerCase() !== 'rgm official' &&
          (shop.status === 'blocked' || shop.status === 'rejected' || shop.status === 'flagged'),
      )
      .map((shop) => shop.name.trim().toLowerCase()),
  )

  const approved = new Set(
    shops
      .filter((shop) => shop && shop.status === 'approved' && typeof shop.name === 'string' && shop.name.trim())
      .map((shop) => shop.name.trim().toLowerCase()),
  )
  approved.add('rgm official')

  const listingsUpdatedAt =
    docs['rgm-official-assets']?.updatedAt ||
    docs['rgm-seller-listings']?.updatedAt ||
    docs['rgm-catalog']?.updatedAt ||
    new Date().toISOString()

  const items = []
  const seen = new Set()

  function pushItem(raw) {
    const id = safeId(raw.id)
    if (!id || sampleId(id) || seen.has(id) || blockedIds.has(id)) return
    if (catalog[id]?.hidden) return
    const seller = String(raw.seller || '').trim()
    if (!seller) return
    const sellerKey = seller.toLowerCase()
    if (holds.has(sellerKey) || closedSellers.has(sellerKey)) return
    if (!approved.has(sellerKey)) return
    const fileUrl = typeof raw.fileUrl === 'string' ? raw.fileUrl.trim() : ''
    if (!fileUrl) return

    let price = Number(raw.price)
    if (!Number.isFinite(price) || price < 0) price = 0
    const override = catalog[id]?.price
    if (typeof override === 'number' && Number.isFinite(override) && override >= 0) price = override

    const images = (Array.isArray(raw.images) ? raw.images : [])
      .map((src) => String(src || '').trim())
      .filter((src) => /^https:\/\//i.test(src))
    const image = httpsImage(raw.image || images[0] || '')

    seen.add(id)
    items.push({
      id,
      title: String(raw.title || 'Product').trim() || 'Product',
      description: String(raw.description || raw.blurb || '').trim(),
      blurb: String(raw.blurb || raw.description || '').trim(),
      price,
      seller,
      category: String(raw.category || raw.market || 'Digital file').trim() || 'Digital file',
      market: String(raw.market || raw.category || '').trim(),
      tags: Array.isArray(raw.tags) ? raw.tags.map((tag) => String(tag)).filter(Boolean).slice(0, 12) : [],
      image,
      images: images.length ? images : [image],
    })
  }

  for (const asset of assets) {
    if (!asset || typeof asset !== 'object') continue
    const thumbs = Array.isArray(asset.thumbs) ? asset.thumbs : []
    const cover = asset.thumbnailUrl || thumbs[0] || ''
    pushItem({
      id: asset.id,
      title: asset.title,
      description: asset.blurb,
      blurb: asset.blurb,
      price: asset.price,
      seller: 'RGM Official',
      category: asset.category || 'Digital file',
      tags: asset.tags,
      image: cover,
      images: [cover, ...thumbs].filter(Boolean),
      fileUrl: asset.fileUrl,
    })
  }

  for (const item of sellers) {
    if (!item || typeof item !== 'object') continue
    const thumbs = Array.isArray(item.thumbs) ? item.thumbs : []
    pushItem({
      id: item.id,
      title: item.title,
      description: item.description,
      blurb: item.description,
      price: item.price,
      seller: item.seller,
      category: item.category || item.market || 'Digital file',
      market: item.market,
      tags: item.tags,
      image: thumbs[0] || '',
      images: thumbs,
      fileUrl: item.fileUrl,
    })
  }

  return { items, listingsUpdatedAt }
}

export function headFor(item, options = {}) {
  const origin = options.origin || ORIGIN
  const id = safeId(item.id)
  const url = `${origin}/item/${encodeURIComponent(id)}`
  const title = listingTitle(item)
  const description = listingDescription(item)
  const image = httpsImage(item.image || item.images?.[0])
  const price = Number(item.price)
  const amount = Number.isFinite(price) && price >= 0 ? price.toFixed(2) : '0.00'
  const keywords = (item.tags || []).map((tag) => seoText(tag)).filter(Boolean).join(', ')

  const schema = {
    '@context': 'https://schema.org',
    '@type': 'Product',
    name: seoText(item.title) || 'Product',
    description,
    image: [image],
    sku: id,
    category: seoText(item.category || 'Digital file'),
    brand: { '@type': 'Brand', name: seoText(item.seller) || 'RGM' },
    offers: {
      '@type': 'Offer',
      url,
      price: amount,
      priceCurrency: 'USD',
      availability: 'https://schema.org/InStock',
    },
  }
  if (keywords) schema.keywords = keywords

  return `    <title>${esc(title)}</title>
    <meta name="description" content="${esc(description)}" />
    <link rel="canonical" href="${esc(url)}" />
    <meta property="og:type" content="product" />
    <meta property="og:site_name" content="Royal Grand Market" />
    <meta property="og:title" content="${esc(title)}" />
    <meta property="og:description" content="${esc(description)}" />
    <meta property="og:url" content="${esc(url)}" />
    <meta property="og:image" content="${esc(image)}" />
    <meta name="twitter:card" content="summary_large_image" />
    <meta name="twitter:title" content="${esc(title)}" />
    <meta name="twitter:description" content="${esc(description)}" />
    <meta name="twitter:image" content="${esc(image)}" />
    <script type="application/ld+json">${JSON.stringify(schema).replace(/</g, '\\u003c')}</script>`
}

export function defaultHead(origin = ORIGIN) {
  const title = 'RGM — Royal Grand Market'
  const description =
    'Templates with a price. Films in two lengths. Buy digital files from RGM Official and approved sellers.'
  return `    <title>${esc(title)}</title>
    <meta name="description" content="${esc(description)}" />
    <link rel="canonical" href="${esc(origin + '/')}" />
    <meta property="og:type" content="website" />
    <meta property="og:site_name" content="Royal Grand Market" />
    <meta property="og:title" content="${esc(title)}" />
    <meta property="og:description" content="${esc(description)}" />
    <meta property="og:url" content="${esc(origin + '/')}" />
    <meta property="og:image" content="${esc(OG_DEFAULT)}" />
    <meta name="twitter:card" content="summary_large_image" />
    <meta name="twitter:title" content="${esc(title)}" />
    <meta name="twitter:description" content="${esc(description)}" />
    <meta name="twitter:image" content="${esc(OG_DEFAULT)}" />`
}

const SEO_BLOCK =
  /<!--\s*rgm:seo:start\s*-->[\s\S]*?<!--\s*rgm:seo:end\s*-->/i

export function injectSeo(shell, headInner) {
  const block = `<!-- rgm:seo:start -->\n${headInner}\n    <!-- rgm:seo:end -->`
  if (SEO_BLOCK.test(shell)) return shell.replace(SEO_BLOCK, block)
  if (/<\/head>/i.test(shell)) return shell.replace(/<\/head>/i, `${block}\n  </head>`)
  return `${block}\n${shell}`
}

export function withNoIndex(shell) {
  if (/name=["']robots["']/i.test(shell)) return shell
  if (/<\/head>/i.test(shell)) {
    return shell.replace(/<\/head>/i, '    <meta name="robots" content="noindex" />\n  </head>')
  }
  return shell
}

/** Full HTML document for a product (optional static writer). */
export function pageFor(item, shell) {
  return injectSeo(shell, headFor(item))
}

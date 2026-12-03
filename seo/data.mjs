import { categoryByMarket, marketToSlug, normalizeMarket } from './categories.mjs'
import { cleanTitle, parseCreatedAt, safeId, seoText } from './text.mjs'

const DESK_KEYS = [
  'rgm-seller-listings',
  'rgm-official-assets',
  'rgm-shops',
  'rgm-catalog',
  'rgm-seller-holds',
  'rgm-copyright',
  'rgm-listing-redirects',
  'rgm-amazon-affiliate',
]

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

let cache = { at: 0, desk: null }

function asRows(value) {
  return Array.isArray(value) ? value : []
}

function sampleId(id) {
  return !id || SAMPLE_IDS.has(id) || id.startsWith('sale-window-') || id.startsWith('sale-hana-')
}

function httpsOnly(url) {
  const src = String(url || '').trim()
  return /^https:\/\//i.test(src) ? src : ''
}

function env(name) {
  return String(process.env[name] || '').trim()
}

/** One-request desk read with 60s in-memory cache. Anon key only. */
export async function readDesk() {
  const now = Date.now()
  if (cache.desk && now - cache.at < 60_000) return cache.desk

  const base = env('VITE_SUPABASE_URL').replace(/\/$/, '')
  const anon = env('VITE_SUPABASE_ANON_KEY')
  if (!base || !anon) {
    const empty = Object.fromEntries(DESK_KEYS.map((key) => [key, { payload: null, updatedAt: '' }]))
    return empty
  }

  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), 4000)
  try {
    const inList = DESK_KEYS.map((key) => `"${key}"`).join(',')
    const href = `${base}/rest/v1/desk_documents?select=key,payload,updated_at&key=in.(${inList})`
    const response = await fetch(href, {
      headers: {
        apikey: anon,
        Authorization: `Bearer ${anon}`,
        Accept: 'application/json',
      },
      signal: controller.signal,
    })
    if (!response.ok) throw new Error(`desk ${response.status}`)
    const rows = await response.json()
    const desk = Object.fromEntries(DESK_KEYS.map((key) => [key, { payload: null, updatedAt: '' }]))
    for (const row of asRows(rows)) {
      if (!row || typeof row.key !== 'string') continue
      desk[row.key] = {
        payload: row.payload ?? null,
        updatedAt: typeof row.updated_at === 'string' ? row.updated_at : '',
      }
    }
    cache = { at: now, desk }
    return desk
  } finally {
    clearTimeout(timer)
  }
}

export function clearDeskCache() {
  cache = { at: 0, desk: null }
}

function listingImages(raw) {
  const pool = []
  if (Array.isArray(raw.images)) pool.push(...raw.images)
  if (Array.isArray(raw.thumbs)) pool.push(...raw.thumbs)
  if (raw.image) pool.push(raw.image)
  if (raw.thumbnailUrl) pool.push(raw.thumbnailUrl)
  const out = []
  const seen = new Set()
  for (const src of pool) {
    const https = httpsOnly(src)
    if (!https || seen.has(https)) continue
    seen.add(https)
    out.push(https)
    if (out.length >= 5) break
  }
  // Prefer optimized WebP covers (unique timestamp paths) for og:image + Product image.
  out.sort((a, b) => {
    const score = (url) => {
      let n = 0
      if (/\.webp(\?|$)/i.test(url)) n += 2
      if (/\/thumbnails\//i.test(url) || /\/covers\//i.test(url)) n += 1
      if (/rgm-media/i.test(url)) n += 1
      return n
    }
    return score(b) - score(a)
  })
  return out
}

/**
 * Public Buy-shelf listings with catalog overrides.
 * Never includes fileUrl / fileKey.
 */
export function publicListings(desk) {
  const assets = asRows(desk['rgm-official-assets']?.payload)
  const sellers = asRows(desk['rgm-seller-listings']?.payload)
  const shops = asRows(desk['rgm-shops']?.payload)
  const copyrights = asRows(desk['rgm-copyright']?.payload)
  const catalogRaw = desk['rgm-catalog']?.payload
  const catalog = catalogRaw && typeof catalogRaw === 'object' && !Array.isArray(catalogRaw) ? catalogRaw : {}
  const holds = new Set(asRows(desk['rgm-seller-holds']?.payload).map((item) => String(item).toLowerCase()))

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

  const updatedAt =
    desk['rgm-seller-listings']?.updatedAt ||
    desk['rgm-official-assets']?.updatedAt ||
    desk['rgm-catalog']?.updatedAt ||
    new Date().toISOString()

  const items = []
  const seen = new Set()
  /** Same rule as Buy (listingTwin.ts): seller | title — one product once. */
  const twinSeen = new Map()
  /** Same deliverable file basename — one SEO page even across sellers. */
  const fileSeen = new Map()
  /** id of a hidden duplicate -> id of the copy buyers actually see */
  const twins = new Map()

  function fileBase(url) {
    const raw = String(url || '').trim()
    if (!raw) return ''
    try {
      const path = new URL(raw).pathname
      const base = path.split('/').filter(Boolean).pop() || ''
      return decodeURIComponent(base).toLowerCase()
    } catch {
      const base = raw.split('?')[0].split('#')[0].split('/').filter(Boolean).pop() || ''
      return decodeURIComponent(base).toLowerCase()
    }
  }

  function push(raw) {
    const id = safeId(raw.id)
    if (!id || sampleId(id) || seen.has(id)) return
    const seller = String(raw.seller || '').trim()
    if (!seller) return
    const sellerKey = seller.toLowerCase()
    if (!approved.has(sellerKey)) return
    const fileUrl = typeof raw.fileUrl === 'string' ? raw.fileUrl.trim() : ''
    const twinTitle = String(raw.title || '').toLowerCase().replace(/\s+/g, ' ').trim()
    const twinKey = twinTitle ? `${sellerKey}|${twinTitle}` : `${sellerKey}|${id}`
    const fileKey = fileBase(fileUrl)
    const keeper = twinSeen.get(twinKey) || (fileKey ? fileSeen.get(fileKey) : '')
    if (keeper) {
      twins.set(id, keeper)
      return
    }
    twinSeen.set(twinKey, id)
    if (fileKey) fileSeen.set(fileKey, id)
    seen.add(id)
    if (blockedIds.has(id)) return
    if (catalog[id]?.hidden) return
    if (holds.has(sellerKey) || closedSellers.has(sellerKey)) return
    if (!fileUrl) return

    let price = Number(raw.price)
    if (!Number.isFinite(price) || price < 0) price = 0
    const override = catalog[id]?.price
    if (typeof override === 'number' && Number.isFinite(override) && override >= 0) price = override

    const category = normalizeMarket(raw.category || raw.market || '')
    const cat = categoryByMarket(category)
    const images = listingImages(raw)
    const demoUrl = httpsOnly(raw.demoUrl || raw.demo || raw.previewVideo)
    const title = cleanTitle(raw.title) || 'Product'
    const createdAt = parseCreatedAt(id, updatedAt)
    const formats = []
    if (Array.isArray(raw.formats)) {
      for (const part of raw.formats) {
        const label = String(part || '').trim()
        if (label && formats.length < 8) formats.push(label)
      }
    } else if (typeof raw.files === 'string' && raw.files.trim()) {
      for (const part of raw.files.split(/[,/|]+/)) {
        const label = part.trim()
        if (label && formats.length < 8) formats.push(label)
      }
    } else if (typeof raw.fileName === 'string' && raw.fileName.includes('.')) {
      const ext = raw.fileName.split('.').pop()
      if (ext) formats.push(ext.toUpperCase())
    }
    const pagesRaw = Number(raw.pages)
    const pages = Number.isFinite(pagesRaw) && pagesRaw > 0 ? Math.floor(pagesRaw) : null
    const pageSize = String(raw.pageSize || raw.paperSize || '').trim()

    items.push({
      id,
      title,
      seller,
      price,
      free: price === 0,
      category,
      categorySlug: cat?.slug || marketToSlug(category),
      subcategory: String(raw.subcategory || '').trim(),
      tags: Array.isArray(raw.tags) ? raw.tags.map((tag) => String(tag)).filter(Boolean).slice(0, 12) : [],
      description: seoText(raw.description || raw.blurb || ''),
      images,
      demoUrl,
      isVideo: category === 'Faceless video & B-roll',
      formats,
      pages,
      pageSize,
      license: String(raw.license || '').trim(),
      longDescription: seoText(raw.longDescription || ''),
      useCases: Array.isArray(raw.useCases)
        ? raw.useCases.map((row) => String(row || '').trim()).filter(Boolean).slice(0, 8)
        : String(raw.useCases || '')
            .split(/\n+/)
            .map((row) => row.trim())
            .filter(Boolean)
            .slice(0, 8),
      includes: Array.isArray(raw.includes)
        ? raw.includes.map((row) => String(row || '').trim()).filter(Boolean).slice(0, 12)
        : [],
      delivery: raw.delivery === 'custom' ? 'custom' : 'instant',
      deliveryDays: String(raw.deliveryDays || '').trim(),
      duration: raw.duration || raw.videoDuration || '',
      createdAt,
      updatedAt,
    })
  }

  for (const asset of assets) {
    if (!asset || typeof asset !== 'object') continue
    push({
      id: asset.id,
      title: asset.title,
      seller: 'RGM Official',
      price: asset.price,
      category: asset.category,
      subcategory: asset.subcategory,
      tags: asset.tags,
      description: asset.blurb,
      blurb: asset.blurb,
      longDescription: asset.longDescription,
      useCases: asset.useCases,
      includes: asset.includes,
      thumbs: asset.thumbs,
      thumbnailUrl: asset.thumbnailUrl,
      demoUrl: asset.demoUrl,
      fileUrl: asset.fileUrl,
      files: asset.files,
      fileName: asset.fileName,
      formats: asset.formats,
      pages: asset.pages,
      pageSize: asset.pageSize || asset.paperSize,
      license: asset.license || 'Personal License (Single use)',
      duration: asset.duration,
    })
  }

  for (const item of sellers) {
    if (!item || typeof item !== 'object') continue
    push({
      id: item.id,
      title: item.title,
      seller: item.seller,
      price: item.price,
      category: item.category || item.market,
      market: item.market,
      subcategory: item.subcategory,
      tags: item.tags,
      description: item.description,
      blurb: item.description,
      longDescription: item.longDescription,
      useCases: item.useCases,
      includes: item.includes,
      thumbs: item.thumbs,
      demo: item.demo,
      fileUrl: item.fileUrl,
      files: item.files,
      fileName: item.fileName,
      formats: item.formats,
      pages: item.pages,
      pageSize: item.pageSize || item.paperSize,
      license: item.license,
      delivery: item.delivery,
      deliveryDays: item.deliveryDays,
      duration: item.duration,
    })
  }

  items.sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt))
  return { items, updatedAt, twins }
}

/** Approved shops that can appear on /shop/:slug (name is the slug, URL-encoded). */
export function shopsPublic(desk, items = null) {
  const shops = asRows(desk['rgm-shops']?.payload)
  const list = items || publicListings(desk).items
  const counts = new Map()
  for (const item of list) {
    const key = item.seller.toLowerCase()
    counts.set(key, (counts.get(key) || 0) + 1)
  }

  // Include every approved shop that has ≥1 public listing (including RGM Official).
  // Previously RGM Official was excluded, which left sitemap-shops.xml empty when
  // only the house shop had live files.
  const rows = shops
    .filter(
      (shop) =>
        shop &&
        shop.status === 'approved' &&
        typeof shop.name === 'string' &&
        shop.name.trim() &&
        (counts.get(shop.name.trim().toLowerCase()) || 0) > 0,
    )
    .map((shop) => {
      const name = shop.name.trim()
      return {
        id: String(shop.id || name),
        name,
        slug: name,
        owner: String(shop.owner || name),
        verified: Boolean(shop.verified),
        count: counts.get(name.toLowerCase()) || 0,
      }
    })

  // Ensure the house shop appears when it has listings even if desk shops row is missing.
  const hasOfficial = rows.some((row) => row.name.toLowerCase() === 'rgm official')
  const officialCount = counts.get('rgm official') || 0
  if (!hasOfficial && officialCount > 0) {
    rows.unshift({
      id: 'rgm-official',
      name: 'RGM Official',
      slug: 'RGM Official',
      owner: 'RGM Official',
      verified: true,
      count: officialCount,
    })
  }
  return rows
}

export function relatedItems(items, item, limit = 8) {
  return items
    .filter((row) => row.id !== item.id && row.categorySlug === item.categorySlug)
    .slice(0, limit)
}

/** For a hidden duplicate id, the id of the visible copy (or ''). */
export function twinTarget(twins, items, id) {
  const key = safeId(id)
  if (!key || !twins || typeof twins.get !== 'function') return ''
  const target = twins.get(key)
  return target && items.some((row) => row.id === target) ? target : ''
}

/**
 * Persistent SEO redirects when a twin was replaced and the old id left the shelf.
 * Desk payload: { [oldId]: keeperId }
 */
export function listingRedirectTarget(desk, items, id) {
  const key = safeId(id)
  if (!key) return ''
  const raw = desk?.['rgm-listing-redirects']?.payload
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return ''
  let hop = safeId(raw[key])
  const seen = new Set([key])
  while (hop && !seen.has(hop)) {
    seen.add(hop)
    if (items.some((row) => row.id === hop)) return hop
    hop = safeId(raw[hop])
  }
  return hop && items.some((row) => row.id === hop) ? hop : ''
}

export function findItem(items, id) {
  const key = safeId(id)
  if (!key) return null
  return items.find((row) => row.id === key) || null
}

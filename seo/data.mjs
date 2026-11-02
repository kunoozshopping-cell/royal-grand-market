import { categoryByMarket, marketToSlug, normalizeMarket } from './categories.mjs'
import { cleanTitle, parseCreatedAt, safeId, seoText } from './text.mjs'

const DESK_KEYS = [
  'rgm-seller-listings',
  'rgm-official-assets',
  'rgm-shops',
  'rgm-catalog',
  'rgm-seller-holds',
  'rgm-copyright',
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

  function push(raw) {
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

    const category = normalizeMarket(raw.category || raw.market || '')
    const cat = categoryByMarket(category)
    const images = listingImages(raw)
    const demoUrl = httpsOnly(raw.demoUrl || raw.demo || raw.previewVideo)
    const title = cleanTitle(raw.title) || 'Product'
    const createdAt = parseCreatedAt(id, updatedAt)

    seen.add(id)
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
      thumbs: asset.thumbs,
      thumbnailUrl: asset.thumbnailUrl,
      demoUrl: asset.demoUrl,
      fileUrl: asset.fileUrl,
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
      thumbs: item.thumbs,
      demo: item.demo,
      fileUrl: item.fileUrl,
    })
  }

  items.sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt))
  return { items, updatedAt }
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

  return shops
    .filter(
      (shop) =>
        shop &&
        shop.status === 'approved' &&
        typeof shop.name === 'string' &&
        shop.name.trim() &&
        shop.name.trim().toLowerCase() !== 'rgm official' &&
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
}

export function relatedItems(items, item, limit = 8) {
  return items
    .filter((row) => row.id !== item.id && row.categorySlug === item.categorySlug)
    .slice(0, limit)
}

export function findItem(items, id) {
  const key = safeId(id)
  if (!key) return null
  return items.find((row) => row.id === key) || null
}

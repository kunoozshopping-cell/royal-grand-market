import { ORIGIN } from './config.mjs'
import { listingNotifyUrls, filterIndexNowUrls, INDEXNOW_ENDPOINT, indexNowPayload } from './indexnow.mjs'

const SELLER_KEY = 'rgm-seller-listings'
const REDIRECTS_KEY = 'rgm-listing-redirects'

function env(name) {
  return String(process.env[name] || '').trim()
}

function httpsOnly(url) {
  const src = String(url || '').trim()
  return /^https:\/\//i.test(src) ? src : ''
}

function normalizeTitle(title) {
  return String(title || '')
    .toLowerCase()
    .replace(/\s+/g, ' ')
    .trim()
}

function fileFingerprint(fileUrl) {
  const raw = String(fileUrl || '').trim()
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

function twinKey(item) {
  const seller = String(item.seller || '')
    .toLowerCase()
    .trim()
  const title = normalizeTitle(item.title)
  if (title) return `${seller}|${title}`
  const file = fileFingerprint(item.fileUrl)
  return `${seller}|${file || item.id}`
}

function fileKey(item) {
  const file = fileFingerprint(item.fileUrl)
  return file ? `file|${file}` : ''
}

export function ownerAgentConfigured() {
  return Boolean(env('RGM_OWNER_AGENT_SECRET') && env('VITE_SUPABASE_URL') && env('SUPABASE_SERVICE_ROLE_KEY'))
}

export function ownerSecretOk(headerValue) {
  const expected = env('RGM_OWNER_AGENT_SECRET')
  const got = String(headerValue || '').trim()
  if (!expected || !got || expected.length !== got.length) return false
  let diff = 0
  for (let i = 0; i < expected.length; i += 1) diff |= expected.charCodeAt(i) ^ got.charCodeAt(i)
  return diff === 0
}

function supabaseHeaders() {
  const key = env('SUPABASE_SERVICE_ROLE_KEY')
  return {
    apikey: key,
    Authorization: `Bearer ${key}`,
    'Content-Type': 'application/json',
    Prefer: 'resolution=merge-duplicates,return=minimal',
  }
}

function deskUrl(key) {
  const base = env('VITE_SUPABASE_URL').replace(/\/$/, '')
  return `${base}/rest/v1/desk_documents?key=eq.${encodeURIComponent(key)}&select=payload`
}

async function readDeskPayload(key) {
  const response = await fetch(deskUrl(key), { headers: supabaseHeaders() })
  if (!response.ok) throw new Error(`desk read failed (${response.status})`)
  const rows = await response.json()
  return rows?.[0]?.payload
}

async function writeDeskPayload(key, payload) {
  const base = env('VITE_SUPABASE_URL').replace(/\/$/, '')
  const response = await fetch(`${base}/rest/v1/desk_documents`, {
    method: 'POST',
    headers: supabaseHeaders(),
    body: JSON.stringify({
      key,
      payload,
      updated_at: new Date().toISOString(),
    }),
  })
  if (!response.ok) throw new Error(`desk write failed (${response.status})`)
}

async function pingIndexNow(urls) {
  const key = env('INDEXNOW_KEY')
  const list = filterIndexNowUrls(urls)
  if (!key || !list.length) return { ok: true, count: 0, skipped: true }
  const response = await fetch(INDEXNOW_ENDPOINT, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json; charset=utf-8' },
    body: JSON.stringify(indexNowPayload(key, list)),
  })
  return { ok: response.ok || response.status === 202, status: response.status, count: list.length }
}

function asListing(input) {
  const id = String(input.id || `rgm-ai-${Date.now().toString(36)}`).trim()
  const title = String(input.title || '').trim()
  const seller = String(input.seller || 'RGM Official').trim() || 'RGM Official'
  const fileUrl = httpsOnly(input.fileUrl || input.file_url)
  const thumbs = (Array.isArray(input.thumbs) ? input.thumbs : Array.isArray(input.images) ? input.images : [])
    .map((src) => httpsOnly(src))
    .filter(Boolean)
    .slice(0, 5)
  const price = Number(input.price)
  return {
    id,
    title,
    seller,
    description: String(input.description || title).trim(),
    category: String(input.category || 'Print').trim() || 'Print',
    subcategory: String(input.subcategory || '').trim(),
    tags: (Array.isArray(input.tags) ? input.tags : []).map((tag) => String(tag || '').trim()).filter(Boolean).slice(0, 12),
    thumbs,
    demo: httpsOnly(input.demo || input.demoUrl || input.previewVideo),
    fileName: String(input.fileName || input.file_name || 'file.bin').trim() || 'file.bin',
    fileKey: String(input.fileKey || '').trim(),
    fileUrl,
    license: String(input.license || 'Personal use').trim() || 'Personal use',
    version: String(input.version || '1.0').trim() || '1.0',
    formats: (Array.isArray(input.formats) ? input.formats : []).map((part) => String(part || '').trim()).filter(Boolean).slice(0, 8),
    includes: (Array.isArray(input.includes) ? input.includes : []).map((part) => String(part || '').trim()).filter(Boolean).slice(0, 12),
    price: Number.isFinite(price) && price >= 0 ? price : 0,
    months: Math.max(1, Number(input.months) || 1),
    views: 0,
    impressions: 0,
    rating: 0,
    reviews: 0,
    market: String(input.market || input.category || 'Print').trim() || 'Print',
    delivery: input.delivery === 'custom' ? 'custom' : 'instant',
  }
}

export async function ownerListProduct(input) {
  const listing = asListing(input || {})
  if (!listing.title) throw new Error('title is required')
  if (!listing.fileUrl) throw new Error('fileUrl must be a public https URL')

  const raw = await readDeskPayload(SELLER_KEY)
  const base = Array.isArray(raw) ? raw : []
  const twin = twinKey(listing)
  const file = fileKey(listing)
  const replaced = []
  const seen = new Set()
  const next = [listing, ...base].filter((row) => {
    if (!row?.id || seen.has(row.id)) return false
    if (row.id !== listing.id) {
      const sameTwin = twinKey(row) === twin
      const sameFile = Boolean(file && fileKey(row) === file)
      if (sameTwin || sameFile) {
        replaced.push(row.id)
        return false
      }
    }
    seen.add(row.id)
    return true
  })

  await writeDeskPayload(SELLER_KEY, next)

  if (replaced.length) {
    const redirects = (await readDeskPayload(REDIRECTS_KEY)) || {}
    const map = redirects && typeof redirects === 'object' && !Array.isArray(redirects) ? { ...redirects } : {}
    for (const oldId of replaced) map[oldId] = listing.id
    await writeDeskPayload(REDIRECTS_KEY, map)
  }

  const seoUrls = listingNotifyUrls(listing.id, listing.category)
  const seo = await pingIndexNow(seoUrls)
  return {
    ok: true,
    id: listing.id,
    page: `${ORIGIN}/item/${encodeURIComponent(listing.id)}`,
    replaced,
    seo,
  }
}

export async function ownerUnlistProduct(id) {
  const target = String(id || '').trim()
  if (!target) throw new Error('id is required')
  const raw = await readDeskPayload(SELLER_KEY)
  const base = Array.isArray(raw) ? raw : []
  const next = base.filter((row) => row?.id !== target)
  await writeDeskPayload(SELLER_KEY, next)
  const seo = await pingIndexNow([`${ORIGIN}/item/${encodeURIComponent(target)}`, `${ORIGIN}/`])
  return { ok: true, id: target, removed: base.length - next.length, seo }
}

export async function ownerSeoPing(urls) {
  const seo = await pingIndexNow(Array.isArray(urls) ? urls : [])
  return { ok: seo.ok, ...seo }
}

export function ownerAgentTools() {
  return {
    name: 'rgm-owner-agent',
    description: 'Owner-only RGM tools for Anthropic Claude: list products, unlist, and ping SEO/IndexNow.',
    endpoint: `${ORIGIN}/api/owner-agent`,
    note: 'Rewrites to /api/indexnow?owner=1 (Hobby function limit). Auth is x-rgm-owner-secret only.',
    auth_header: 'x-rgm-owner-secret',
    tools: [
      {
        name: 'list_product',
        description: 'Publish one digital product on RGM Buy + create /item/:id SEO page. Replaces duplicate title/file twins.',
        input: {
          title: 'string (required)',
          fileUrl: 'https URL (required)',
          description: 'string',
          price: 'number (0 = free)',
          category: 'string',
          seller: 'string (default RGM Official)',
          thumbs: 'https image URL array (max 5)',
          tags: 'string array',
          license: 'string',
          id: 'optional stable id',
        },
      },
      {
        name: 'unlist_product',
        description: 'Remove a listing by id from the public shelf.',
        input: { id: 'string (required)' },
      },
      {
        name: 'seo_ping',
        description: 'Ping IndexNow for specific RGM URLs.',
        input: { urls: 'string array of https://royalgrandmarket.com/... URLs' },
      },
    ],
  }
}

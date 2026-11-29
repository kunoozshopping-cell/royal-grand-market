import { freshLocalIds, readJson, writeJson } from './control'
import { marketForListingCategory } from './catalogTaxonomy'
import { toneFor, type Listing, type MarketCategory } from './data'
import { listingIndexUrls, notifyIndexNow } from './admin/notifyIndexNow'
import { listingFileKey, listingTwinKey } from './listingTwin'
import { recordListingRedirects } from './listingRedirects'
import { deletePublicFile } from './mediaSync'
import { supabase } from './supabaseClient'

const dbName = 'rgm-sale-files'
const storeName = 'files'

export const sellerListingsKey = 'rgm-seller-listings'

export type SellerFileListing = {
  id: string
  title: string
  seller: string
  description: string
  category: string
  subcategory?: string
  tags: string[]
  thumbs: string[]
  demo: string
  fileName: string
  fileKey: string
  fileUrl?: string
  license: string
  version: string
  formats: string[]
  includes: string[]
  /** When set on a free listing, product page can link the paid/Pro twin. */
  relatedPaidId?: string
  longDescription?: string
  useCases?: string[]
  pages?: number
  pageSize?: string
  duration?: string | number
  price: number
  months: number
  views: number
  impressions: number
  rating: number
  reviews: number
  market: MarketCategory
  delivery?: 'instant' | 'custom'
  deliveryDays?: string
  personalizationPrompt?: string
}

export function marketForCategory(category: string, subcategory = ''): MarketCategory {
  return marketForListingCategory(category, subcategory)
}

function shareableListing(item: SellerFileListing): SellerFileListing {
  return {
    ...item,
    thumbs: item.thumbs.filter((src) => src.startsWith('http')).slice(0, 5),
    demo: item.demo.startsWith('http') ? item.demo : '',
  }
}

async function loadListingShelf() {
  const saved = readJson<SellerFileListing[]>(sellerListingsKey, [])
  const local = Array.isArray(saved) ? saved : []
  if (!supabase) return { local, remote: [] as SellerFileListing[], base: local }
  const { data, error } = await supabase.from('desk_documents').select('payload').eq('key', sellerListingsKey).maybeSingle()
  // Never rebuild the live shop from this browser's old copy: it can still hold products that were
  // deleted on the desk, and writing it back would bring them back for every visitor.
  if (error) throw new Error('Could not read the live shop. Check the connection and try again.')
  const remote = Array.isArray(data?.payload) ? (data.payload as SellerFileListing[]) : []
  // Supabase is the truth. Only rows this browser added a moment ago (not saved yet) ride on top.
  const fresh = freshLocalIds(sellerListingsKey)
  const remoteIds = new Set(remote.map((row) => row?.id))
  const pending = local.filter((row) => row?.id && fresh.has(row.id) && !remoteIds.has(row.id))
  return { local, remote, base: [...pending, ...remote] }
}

async function writeListingShelf(next: SellerFileListing[]) {
  writeJson(sellerListingsKey, next)
  window.dispatchEvent(new StorageEvent('storage', { key: sellerListingsKey }))
  if (supabase) {
    await supabase.from('desk_documents').upsert({
      key: sellerListingsKey,
      payload: next,
      updated_at: new Date().toISOString(),
    })
  }
  return next
}

export async function publishSellerListing(item: SellerFileListing) {
  const shared = shareableListing(item)
  const fileUrl = String(shared.fileUrl || '').trim()
  if (!/^https:\/\//i.test(fileUrl)) {
    throw new Error('A public https file URL is required before a listing can get an SEO page.')
  }
  const { base } = await loadListingShelf()
  const twin = listingTwinKey(shared)
  const fileKey = listingFileKey(shared)
  const replaced: string[] = []
  const seen = new Set<string>()
  // New publish replaces older twins (same seller+title OR same file) so Buy + SEO stay one page.
  const next = [shared, ...base.map(shareableListing)].filter((row) => {
    if (!row?.id || seen.has(row.id)) return false
    if (row.id !== shared.id) {
      const sameTwin = listingTwinKey(row) === twin
      const sameFile = Boolean(fileKey && listingFileKey(row) === fileKey)
      if (sameTwin || sameFile) {
        replaced.push(row.id)
        return false
      }
    }
    seen.add(row.id)
    return true
  })
  if (replaced.length) await recordListingRedirects(replaced, shared.id)
  const saved = await writeListingShelf(next)
  notifyIndexNow(listingIndexUrls(shared.id, shared.category || shared.market))
  return saved
}

function mediaPathFromUrl(url: string) {
  const mark = '/object/public/rgm-media/'
  const at = url.indexOf(mark)
  if (at < 0) return ''
  return decodeURIComponent(url.slice(at + mark.length).split('?')[0])
}

/** Seller ownership: only remove a listing when id + shop name match. */
export async function removeSellerListing(id: string, sellerName: string) {
  const owner = sellerName.trim().toLowerCase()
  if (!id || !owner) return readJson<SellerFileListing[]>(sellerListingsKey, [])
  const { base } = await loadListingShelf()
  const pool = base.map(shareableListing)
  const target = pool.find((row) => row?.id === id && row.seller.toLowerCase() === owner)
  if (!target) {
    const seen = new Set<string>()
    return writeListingShelf(
      pool.filter((row) => {
        if (!row?.id || seen.has(row.id)) return false
        seen.add(row.id)
        return true
      }),
    )
  }
  const seen = new Set<string>()
  const next = pool.filter((row) => {
    if (!row?.id || row.id === id || seen.has(row.id)) return false
    seen.add(row.id)
    return true
  })
  const paths = new Set<string>([`covers/${id}.jpg`, `demos/${id}.mp4`])
  if (target.fileName) paths.add(`files/${id}/${target.fileName}`)
  ;[target.fileUrl, target.demo, ...target.thumbs].forEach((src) => {
    if (!src) return
    const path = mediaPathFromUrl(src)
    if (path) paths.add(path)
  })
  await Promise.all([...paths].map((path) => deletePublicFile(path)))
  await deleteSaleFile(id).catch(() => undefined)
  return writeListingShelf(next)
}

/**
 * Take a product off Buy for every visitor (admin desk delete).
 * Also drops same-seller + same-title twins so a re-listed copy cannot stay live.
 * Pass `match` when the desk asset id may not already sit on the shelf.
 * Keeps uploaded files in storage so a mistaken delete can be listed again from the desk.
 */
export async function unlistSellerListing(id: string, match?: { seller: string; title: string }) {
  if (!id && !match?.title) return readJson<SellerFileListing[]>(sellerListingsKey, [])
  const { base } = await loadListingShelf()
  const target = id ? base.find((row) => row?.id === id) : undefined
  const twin =
    (match?.title ? listingTwinKey({ seller: match.seller, title: match.title, id: id || match.title }) : '') ||
    (target ? listingTwinKey(target) : '')
  const seen = new Set<string>()
  const next = base.filter((row) => {
    if (!row?.id || seen.has(row.id)) return false
    if (id && row.id === id) return false
    if (twin && listingTwinKey(row) === twin) return false
    seen.add(row.id)
    return true
  })
  return writeListingShelf(next)
}

export function asShopListing(item: SellerFileListing): Listing {
  const gallery = item.thumbs.filter(Boolean).slice(0, 5)
  return {
    id: item.id,
    title: item.title,
    seller: item.seller,
    price: item.price,
    sold: 0,
    market: marketForCategory(item.category, item.subcategory) || item.market,
    image: gallery[0] ?? '',
    gallery,
    tone: toneFor(item.seller),
    files: [item.fileName].filter(Boolean),
    blurb: item.description || item.title,
    tags: (item.tags ?? []).filter(Boolean).slice(0, 12),
    preview: 'gallery',
    previewVideo: item.demo || undefined,
    reviewList: [],
    offer: item.price === 0 ? 'free' : item.delivery === 'custom' ? 'custom' : 'premium',
    fileKey: item.fileKey,
    fileUrl: item.fileUrl,
    subcategory: item.subcategory,
    delivery: item.delivery || 'instant',
    deliveryDays: item.deliveryDays,
    personalizationPrompt: item.personalizationPrompt,
    license: item.license || undefined,
    relatedPaidId: item.relatedPaidId || undefined,
    longDescription: item.longDescription || undefined,
    useCases: Array.isArray(item.useCases) ? item.useCases.filter(Boolean).slice(0, 8) : undefined,
    includes: Array.isArray(item.includes) ? item.includes.filter(Boolean).slice(0, 12) : undefined,
    formats: Array.isArray(item.formats) ? item.formats.filter(Boolean).slice(0, 8) : undefined,
    pages: typeof item.pages === 'number' && item.pages > 0 ? item.pages : undefined,
    pageSize: item.pageSize || undefined,
    duration: item.duration || undefined,
  }
}

function openStore() {
  return new Promise<IDBDatabase>((resolve, reject) => {
    const request = indexedDB.open(dbName, 1)
    request.onupgradeneeded = () => {
      const db = request.result
      if (!db.objectStoreNames.contains(storeName)) db.createObjectStore(storeName)
    }
    request.onsuccess = () => resolve(request.result)
    request.onerror = () => reject(request.error)
  })
}

export function saveSaleFile(id: string, file: Blob) {
  return openStore().then(
    (db) =>
      new Promise<void>((resolve, reject) => {
        const tx = db.transaction(storeName, 'readwrite')
        tx.objectStore(storeName).put(file, id)
        tx.oncomplete = () => resolve()
        tx.onerror = () => reject(tx.error)
      }),
  )
}

export function loadSaleFile(id: string) {
  return openStore().then(
    (db) =>
      new Promise<Blob | null>((resolve, reject) => {
        const tx = db.transaction(storeName, 'readonly')
        const request = tx.objectStore(storeName).get(id)
        request.onsuccess = () => resolve((request.result as Blob | undefined) ?? null)
        request.onerror = () => reject(request.error)
      }),
  )
}

export function deleteSaleFile(id: string) {
  return openStore().then(
    (db) =>
      new Promise<void>((resolve, reject) => {
        const tx = db.transaction(storeName, 'readwrite')
        tx.objectStore(storeName).delete(id)
        tx.oncomplete = () => resolve()
        tx.onerror = () => reject(tx.error)
      }),
  )
}

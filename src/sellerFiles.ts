import { readJson, writeJson } from './control'
import { marketForListingCategory } from './catalogTaxonomy'
import { toneFor, type Listing, type MarketCategory } from './data'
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
  let remote: SellerFileListing[] = []
  if (supabase) {
    const { data } = await supabase.from('desk_documents').select('payload').eq('key', sellerListingsKey).maybeSingle()
    if (Array.isArray(data?.payload)) remote = data.payload as SellerFileListing[]
  }
  return { local, remote }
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
  const { local, remote } = await loadListingShelf()
  const seen = new Set<string>()
  const next = [shared, ...local.map(shareableListing), ...remote.map(shareableListing)].filter((row) => {
    if (!row?.id || seen.has(row.id)) return false
    seen.add(row.id)
    return true
  })
  return writeListingShelf(next)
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
  const { local, remote } = await loadListingShelf()
  const pool = [...local, ...remote].map(shareableListing)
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

import { useEffect, useRef, useState } from 'react'
import { cleanDocument } from './clearSamples'
import { redeemOffers } from './data'
import type { Purchase } from './paypal'
import { pullDocument, pushDocument, supabase } from './supabaseClient'

export const bannerKey = 'rgm-home-banners'
export const ordersKey = 'rgm-orders'
export const payoutKey = 'rgm-payout-requests'
export const ownerKey = 'rgm-owner-chat'
export const catalogKey = 'rgm-catalog'
export const holdsKey = 'rgm-seller-holds'
export const couponKey = 'rgm-coupons'
export const filmsKey = 'rgm-hidden-films'
export const rulesKey = 'rgm-desk-rules'
export const lockKey = 'rgm-admin-lock'
export const followsKey = 'rgm-follows'
export const subscriptionsKey = 'rgm-subscriptions'
export const deletedVideosKey = 'rgm-deleted-videos'

export type ChannelSubscription = { channel: string; email: string }

function cleanSubscriptions(value: unknown): ChannelSubscription[] {
  if (!Array.isArray(value)) return []
  return value.filter((item): item is ChannelSubscription => {
    if (!item || typeof item !== 'object') return false
    const row = item as ChannelSubscription
    return Boolean(row.channel && row.email)
  })
}

export async function toggleSubscription(channel: string, email: string) {
  const name = channel.trim()
  const who = email.trim().toLowerCase()
  if (!name || !who) return false
  const local = cleanSubscriptions(readJson(subscriptionsKey, []))
  let remote: ChannelSubscription[] = []
  if (supabase) {
    const { data } = await supabase.from('desk_documents').select('payload').eq('key', subscriptionsKey).maybeSingle()
    remote = cleanSubscriptions(data?.payload)
  }
  const others = remote.filter((item) => item.email.toLowerCase() !== who)
  const mine = local.filter((item) => item.email.toLowerCase() === who)
  const seen = new Set<string>()
  const base = [...mine, ...others].filter((item) => {
    const key = `${item.channel.toLowerCase()}|${item.email.toLowerCase()}`
    if (seen.has(key)) return false
    seen.add(key)
    return true
  })
  const has = base.some((item) => item.channel.toLowerCase() === name.toLowerCase() && item.email.toLowerCase() === who)
  const next = has
    ? base.filter((item) => !(item.channel.toLowerCase() === name.toLowerCase() && item.email.toLowerCase() === who))
    : [{ channel: name, email: who }, ...base]
  writeJson(subscriptionsKey, next)
  if (supabase) {
    await supabase.from('desk_documents').upsert({
      key: subscriptionsKey,
      payload: next,
      updated_at: new Date().toISOString(),
    })
  }
  return !has
}

function deletedIdSet() {
  const saved = readJson<string[]>(deletedVideosKey, [])
  return new Set(Array.isArray(saved) ? saved.filter((id) => typeof id === 'string') : [])
}

function withoutDeletedVideos<T>(key: string, value: T): T {
  if (key !== 'rgm-public-videos' || !Array.isArray(value)) return value
  const gone = deletedIdSet()
  if (gone.size === 0) return value
  return value.filter((item) => {
    if (!item || typeof item !== 'object' || !('id' in item)) return false
    return !gone.has(String((item as { id: unknown }).id))
  }) as T
}
export const feedKey = 'rgm-feed-rank'

export type CatalogRule = { hidden: boolean; price: number | null }
export type CatalogMap = Record<string, CatalogRule>

export type CouponLive = {
  kind: 'free' | 'shop' | 'brand'
  title: string
  text: string
  code: string
  percent: number
  live: boolean
}

export type DeskRules = {
  freeSlots: number
  shopYearFee: number
  listMonthFee: number
  paidSlotFee: number
  minWithdraw: number
  payoutFeePercent: number
  commissionPercent: number
  refundHours: number
  sellingOpen: boolean
}

export type FeedRank = {
  trending: string[]
  adsOnTop: boolean
  officialFirst: boolean
}

export type DeskNote = { from: 'owner' | 'you'; text: string }

export const emptyCatalog: CatalogMap = {}
export const emptyIds: string[] = []
export const emptyOrders: Purchase[] = []

export const defaultRules: DeskRules = {
  freeSlots: 0,
  shopYearFee: 10,
  listMonthFee: 1,
  paidSlotFee: 4,
  minWithdraw: 10,
  payoutFeePercent: 2,
  commissionPercent: 10,
  refundHours: 24,
  sellingOpen: true,
}

export const defaultFeed: FeedRank = {
  trending: [],
  adsOnTop: true,
  officialFirst: true,
}

export function followOfficial() {
  const saved = readJson<string[]>(followsKey, [])
  const names = Array.isArray(saved) ? saved : []
  if (names.some((name) => name.toLowerCase() === 'rgm official')) return
  writeJson(followsKey, ['RGM Official', ...names])
  window.dispatchEvent(new Event('rgm-follows'))
}

export function shopPin(name: string) {
  return `shop:${name.trim().toLowerCase()}`
}

export function dealPin(id: string) {
  return `deal:${id}`
}

export function namePin(name: string) {
  return `name:${name.trim().toLowerCase()}`
}

export function liveFeed(rank: Partial<FeedRank> | null | undefined): FeedRank {
  return {
    ...defaultFeed,
    ...rank,
    trending: Array.isArray(rank?.trending) ? rank.trending : [],
  }
}

export function rankFeed<T extends { id: string; channel?: string; creator?: string; seller?: string }>(items: T[], rank: FeedRank) {
  const pins = Array.isArray(rank.trending) ? rank.trending : []
  const order = new Map(pins.map((id, index) => [id, index]))
  const names = new Map<string, number>()
  pins.forEach((id, index) => {
    if (id.startsWith('shop:') || id.startsWith('name:')) names.set(id.slice(id.indexOf(':') + 1), index)
  })
  return [...items].sort((a, b) => {
    const aPin = pinFor(a)
    const bPin = pinFor(b)
    if (aPin !== bPin) return aPin - bPin
    if (!rank.officialFirst) return 0
    const aOfficial = [a.channel, a.creator, a.seller].some((name) => name === 'RGM Official')
    const bOfficial = [b.channel, b.creator, b.seller].some((name) => name === 'RGM Official')
    if (aOfficial === bOfficial) return 0
    return aOfficial ? -1 : 1
  })

  function pinFor(item: T) {
    if (order.has(item.id)) return order.get(item.id) as number
    let best = 10000
    for (const label of [item.channel, item.creator, item.seller]) {
      if (!label) continue
      const at = names.get(label.toLowerCase())
      if (at != null && at < best) best = at
    }
    return best
  }
}

export const starterCoupons: CouponLive[] = redeemOffers.map((offer) => ({ ...offer, live: true }))

export const starterInbox: DeskNote[] = []

export function readJson<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key)
    if (raw == null) return fallback
    const parsed = JSON.parse(raw) as T
    return parsed ?? fallback
  } catch {
    return fallback
  }
}

export function writeJson(key: string, value: unknown) {
  try {
    localStorage.setItem(key, JSON.stringify(value))
  } catch {
    /* Large catalogs live in Supabase. This browser cache can miss. */
  }
  window.dispatchEvent(new StorageEvent('storage', { key }))
}

function preferSavedBanners<T>(key: string, incoming: T): T | null {
  if (key !== bannerKey || !Array.isArray(incoming)) return incoming
  const saved = cleanDocument(key, readJson<unknown[]>(key, []))
  if (!Array.isArray(saved) || saved.length === 0) return incoming
  if (incoming.length === 0) return null
  const remoteIds = new Set(incoming.map((item) => (item && typeof item === 'object' && 'id' in item ? String((item as { id: unknown }).id) : '')))
  const localIsNewer = saved.some((item) => {
    const id = item && typeof item === 'object' && 'id' in item ? String((item as { id: unknown }).id) : ''
    return id.length > 0 && !remoteIds.has(id)
  })
  return localIsNewer ? null : incoming
}

function sameValue(left: unknown, right: unknown) {
  if (left === right) return true
  try {
    return JSON.stringify(left) === JSON.stringify(right)
  } catch {
    return false
  }
}

const mergeDeskKeys = new Set([
  'rgm-official-assets',
  'rgm-official-films',
  'rgm-seller-listings',
  'rgm-public-videos',
  'rgm-abuse-reports',
  'rgm-listing-reviews',
  'rgm-house-posts',
  'rgm-house-post-likes',
  'rgm-house-post-comments',
])

/** Keep brand-new local rows that remote has not returned yet (admin just listed). */
function mergeDeskArrays<T>(key: string, remote: T, local: T): T {
  if (!mergeDeskKeys.has(key) || !Array.isArray(remote) || !Array.isArray(local)) return remote
  const remoteIds = new Set(
    remote.flatMap((item) => {
      if (!item || typeof item !== 'object' || !('id' in item)) return []
      const id = String((item as { id: unknown }).id)
      return id ? [id] : []
    }),
  )
  const extras = local.filter((item) => {
    if (!item || typeof item !== 'object' || !('id' in item)) return false
    const id = String((item as { id: unknown }).id)
    return id.length > 0 && !remoteIds.has(id)
  })
  if (extras.length === 0) return remote
  return [...extras, ...remote] as T
}

type DeskListener = (payload: unknown) => void
const deskListeners = new Map<string, Set<DeskListener>>()
let deskChannel: ReturnType<NonNullable<typeof supabase>['channel']> | null = null
let deskWatchers = 0

function watchDeskKey(key: string, listener: DeskListener) {
  if (!supabase) return () => undefined
  let set = deskListeners.get(key)
  if (!set) {
    set = new Set()
    deskListeners.set(key, set)
  }
  set.add(listener)
  deskWatchers += 1
  if (!deskChannel) {
    deskChannel = supabase
      .channel('rgm-desk-documents')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'desk_documents' }, (message) => {
        const row = message.new as { key?: string; payload?: unknown } | null
        if (!row?.key || row.payload === undefined) return
        deskListeners.get(row.key)?.forEach((fn) => fn(row.payload))
      })
      .subscribe()
  }
  return () => {
    set!.delete(listener)
    if (set!.size === 0) deskListeners.delete(key)
    deskWatchers -= 1
    if (deskWatchers <= 0 && deskChannel && supabase) {
      void supabase.removeChannel(deskChannel)
      deskChannel = null
      deskWatchers = 0
    }
  }
}

export function useLive<T>(key: string, fallback: T, options?: { idle?: boolean }): T {
  const fallbackRef = useRef(fallback)
  fallbackRef.current = fallback
  const idle = options?.idle === true
  const [value, setValue] = useState<T>(() => cleanDocument(key, readJson(key, fallback)))
  const valueRef = useRef(value)
  valueRef.current = value
  const commit = (next: T) => {
    if (sameValue(valueRef.current, next)) return
    valueRef.current = next
    setValue(next)
  }
  useEffect(() => {
    function sync(event: StorageEvent) {
      if (event.key !== key && event.key !== null) return
      commit(cleanDocument(key, readJson(key, fallbackRef.current)))
    }
    window.addEventListener('storage', sync)
    return () => window.removeEventListener('storage', sync)
  }, [key])
  useEffect(() => {
    if (!supabase) return
    let alive = true
    const apply = (payload: T, source: T) => {
      if (!alive) return
      const local = readJson(key, fallbackRef.current)
      const merged = mergeDeskArrays(key, payload, local)
      const clean = withoutDeletedVideos(key, preferSavedBanners(key, cleanDocument(key, merged)))
      if (clean == null) return
      if (!sameValue(local, clean)) writeJson(key, clean)
      commit(clean)
      if (key === 'rgm-public-videos' && Array.isArray(source) && Array.isArray(clean) && clean.length !== source.length) {
        void pushDocument(key, clean)
      }
    }
    const refresh = () => {
      void pullDocument<T>(key).then((payload) => {
        if (payload == null || !alive) return
        apply(payload, payload)
      })
    }
    let start = 0
    let usedIdle = false
    if (idle && typeof window.requestIdleCallback === 'function') {
      usedIdle = true
      start = window.requestIdleCallback(() => refresh(), { timeout: 1600 })
    } else if (idle) {
      start = window.setTimeout(refresh, 900)
    } else {
      refresh()
    }
    const stopWatch = watchDeskKey(key, (payload) => apply(payload as T, payload as T))
    const poll =
      mergeDeskKeys.has(key)
        ? window.setInterval(() => {
            if (!document.hidden) refresh()
          }, 30000)
        : 0
    const onVisible = () => {
      if (!document.hidden) refresh()
    }
    document.addEventListener('visibilitychange', onVisible)
    return () => {
      alive = false
      if (usedIdle) window.cancelIdleCallback(start)
      else if (start) window.clearTimeout(start)
      if (poll) window.clearInterval(poll)
      document.removeEventListener('visibilitychange', onVisible)
      stopWatch()
    }
  }, [idle, key])
  return value
}

export function useDesk<T>(key: string, fallback: T) {
  const live = useLive(key, fallback)
  const [value, setValue] = useState(live)
  useEffect(() => setValue(live), [live])
  function save(next: T) {
    try {
      writeJson(key, next)
    } catch {
      /* the list stays on screen; a photo that is too large is replaced before the next save */
    }
    setValue(next)
    return pushDocument(key, next)
  }
  return [value, save] as const
}

export function useDeskRules() {
  const stored = useLive(rulesKey, defaultRules)
  return { ...defaultRules, ...stored, freeSlots: 0 }
}

export function applyShelf<T extends { id: string; price: number; seller: string }>(
  items: T[],
  catalog: CatalogMap,
  holds: string[],
): T[] {
  const book = catalog && typeof catalog === 'object' ? catalog : emptyCatalog
  const held = new Set((Array.isArray(holds) ? holds : []).map((name) => name.toLowerCase()))
  return items
    .filter((item) => !book[item.id]?.hidden && !held.has(item.seller.toLowerCase()))
    .map((item) => {
      const price = book[item.id]?.price
      return typeof price === 'number' ? { ...item, price } : item
    })
}

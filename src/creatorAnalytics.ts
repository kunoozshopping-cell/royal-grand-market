/**
 * Creator traffic analytics — local + desk event log with light bot filtering.
 * Desk key: rgm-analytics-events (append-only style array, capped).
 */

export const analyticsEventsKey = 'rgm-analytics-events'

export type AnalyticsEventType =
  | 'impression'
  | 'view'
  | 'save'
  | 'product_click'
  | 'website_click'
  | 'video_view'
  | 'free_download'
  | 'marketplace_click'

export type AnalyticsEvent = {
  id: string
  type: AnalyticsEventType
  creatorId: string
  creatorHandle: string
  postId?: string
  resourceId?: string
  listingId?: string
  websiteId?: string
  at: string
  visitor: string
  ua: string
}

export type AnalyticsRange = 'today' | '7d' | '30d' | '90d'

export const emptyAnalyticsEvents: AnalyticsEvent[] = []

const BOT_UA = /bot|crawl|spider|slurp|facebookexternalhit|preview|headless|wget|curl|python-requests/i

export function isSuspiciousUa(ua: string) {
  return !ua || BOT_UA.test(ua)
}

export function visitorKey() {
  try {
    const existing = localStorage.getItem('rgm-visitor-id')
    if (existing) return existing
    const next =
      typeof crypto !== 'undefined' && 'randomUUID' in crypto
        ? crypto.randomUUID()
        : `v-${Date.now().toString(36)}`
    localStorage.setItem('rgm-visitor-id', next)
    return next
  } catch {
    return `v-${Date.now().toString(36)}`
  }
}

export function normalizeAnalyticsEvent(raw: unknown): AnalyticsEvent | null {
  if (!raw || typeof raw !== 'object') return null
  const row = raw as Partial<AnalyticsEvent>
  const id = String(row.id || '').trim()
  const type = String(row.type || '').trim() as AnalyticsEventType
  const allowed: AnalyticsEventType[] = [
    'impression',
    'view',
    'save',
    'product_click',
    'website_click',
    'video_view',
    'free_download',
    'marketplace_click',
  ]
  if (!id || !allowed.includes(type)) return null
  const ua = String(row.ua || '').trim()
  if (isSuspiciousUa(ua)) return null
  return {
    id,
    type,
    creatorId: String(row.creatorId || '').trim(),
    creatorHandle: String(row.creatorHandle || '').trim().toLowerCase(),
    postId: String(row.postId || '').trim() || undefined,
    resourceId: String(row.resourceId || '').trim() || undefined,
    listingId: String(row.listingId || '').trim() || undefined,
    websiteId: String(row.websiteId || '').trim() || undefined,
    at: String(row.at || new Date().toISOString()),
    visitor: String(row.visitor || '').trim(),
    ua,
  }
}

export function cleanAnalyticsEvents(value: unknown): AnalyticsEvent[] {
  if (!Array.isArray(value)) return []
  return value.map(normalizeAnalyticsEvent).filter((item): item is AnalyticsEvent => Boolean(item)).slice(-5000)
}

function rangeStart(range: AnalyticsRange) {
  const now = Date.now()
  if (range === 'today') {
    const d = new Date()
    d.setHours(0, 0, 0, 0)
    return d.getTime()
  }
  const days = range === '7d' ? 7 : range === '30d' ? 30 : 90
  return now - days * 24 * 60 * 60 * 1000
}

export type CreatorAnalyticsTotals = {
  impressions: number
  views: number
  saves: number
  productClicks: number
  websiteClicks: number
  videoViews: number
  freeDownloads: number
  marketplaceClicks: number
}

export function summarizeCreatorAnalytics(
  events: AnalyticsEvent[],
  creatorHandle: string,
  range: AnalyticsRange,
): CreatorAnalyticsTotals {
  const handle = creatorHandle.trim().toLowerCase()
  const start = rangeStart(range)
  const seen = new Set<string>()
  const totals: CreatorAnalyticsTotals = {
    impressions: 0,
    views: 0,
    saves: 0,
    productClicks: 0,
    websiteClicks: 0,
    videoViews: 0,
    freeDownloads: 0,
    marketplaceClicks: 0,
  }
  for (const event of events) {
    if (event.creatorHandle !== handle) continue
    const t = Date.parse(event.at)
    if (!Number.isFinite(t) || t < start) continue
    // Dedupe identical type+visitor+target within same UTC day
    const day = event.at.slice(0, 10)
    const target = event.postId || event.resourceId || event.listingId || event.websiteId || ''
    const key = `${event.type}|${event.visitor}|${target}|${day}`
    if (seen.has(key)) continue
    seen.add(key)
    if (event.type === 'impression') totals.impressions += 1
    if (event.type === 'view') totals.views += 1
    if (event.type === 'save') totals.saves += 1
    if (event.type === 'product_click') totals.productClicks += 1
    if (event.type === 'website_click') totals.websiteClicks += 1
    if (event.type === 'video_view') totals.videoViews += 1
    if (event.type === 'free_download') totals.freeDownloads += 1
    if (event.type === 'marketplace_click') totals.marketplaceClicks += 1
  }
  return totals
}

export function buildAnalyticsEvent(
  partial: Omit<AnalyticsEvent, 'id' | 'at' | 'visitor' | 'ua'> & { id?: string },
): AnalyticsEvent | null {
  const ua = typeof navigator !== 'undefined' ? navigator.userAgent : ''
  if (isSuspiciousUa(ua)) return null
  return normalizeAnalyticsEvent({
    ...partial,
    id: partial.id || `ae-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`,
    at: new Date().toISOString(),
    visitor: visitorKey(),
    ua,
  })
}

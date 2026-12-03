/**
 * Pinterest publishing workflow — drafts + queue only.
 * Never marks published unless an official API success is recorded.
 * Desk key: rgm-pinterest-queue
 */

export const pinterestQueueKey = 'rgm-pinterest-queue'

export type PinterestPinDraft = {
  id: string
  creatorHandle: string
  title: string
  description: string
  destinationUrl: string
  imageUrl: string
  suggestedKeywords: string[]
  status: 'draft' | 'queued' | 'published' | 'failed'
  publishedAt?: string
  lastError?: string
  createdAt: string
}

export const emptyPinterestQueue: PinterestPinDraft[] = []

/** Recommended Pin ratio 2:3 (e.g. 1000×1500). */
export const PINTEREST_PIN_WIDTH = 1000
export const PINTEREST_PIN_HEIGHT = 1500

export function isHttpsUrl(url: string) {
  try {
    return new URL(String(url || '').trim()).protocol === 'https:'
  } catch {
    return false
  }
}

export function normalizePinDraft(raw: unknown): PinterestPinDraft | null {
  if (!raw || typeof raw !== 'object') return null
  const row = raw as Partial<PinterestPinDraft>
  const id = String(row.id || '').trim()
  const title = String(row.title || '').trim()
  const imageUrl = String(row.imageUrl || '').trim()
  const destinationUrl = String(row.destinationUrl || '').trim()
  if (!id || !title || !isHttpsUrl(imageUrl) || !isHttpsUrl(destinationUrl)) return null
  const status =
    row.status === 'queued' || row.status === 'published' || row.status === 'failed' || row.status === 'draft'
      ? row.status
      : 'draft'
  return {
    id,
    creatorHandle: String(row.creatorHandle || '').trim().toLowerCase(),
    title: title.slice(0, 100),
    description: String(row.description || '').trim().slice(0, 500),
    destinationUrl,
    imageUrl,
    suggestedKeywords: Array.isArray(row.suggestedKeywords)
      ? row.suggestedKeywords.map((part) => String(part || '').trim()).filter(Boolean).slice(0, 12)
      : [],
    status,
    publishedAt: String(row.publishedAt || '').trim() || undefined,
    lastError: String(row.lastError || '').trim() || undefined,
    createdAt: String(row.createdAt || new Date().toISOString()),
  }
}

export function cleanPinterestQueue(value: unknown): PinterestPinDraft[] {
  if (!Array.isArray(value)) return []
  return value.map(normalizePinDraft).filter((item): item is PinterestPinDraft => Boolean(item))
}

export function suggestPinKeywords(title: string, description: string, category = '') {
  const blob = `${title} ${description} ${category}`.toLowerCase()
  const words = blob
    .replace(/[^a-z0-9\s]/g, ' ')
    .split(/\s+/)
    .filter((word) => word.length > 3)
  return [...new Set(words)].slice(0, 8)
}

/**
 * Build a CSS-friendly 2:3 frame hint for Pin previews in the UI.
 * Actual image generation for upload pipelines can use these dimensions.
 */
export function pinFrameStyle() {
  return { aspectRatio: `${PINTEREST_PIN_WIDTH} / ${PINTEREST_PIN_HEIGHT}` as const }
}

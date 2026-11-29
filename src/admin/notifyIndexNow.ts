import { normalizeMarket } from '../catalogTaxonomy'
import { marketToSlug } from '../seoCategories'

const ORIGIN = 'https://royalgrandmarket.com'

function filterUrls(urls: string[]) {
  const seen = new Set<string>()
  const out: string[] = []
  for (const raw of urls) {
    const url = String(raw || '').trim()
    if (!url.startsWith(`${ORIGIN}/`) || seen.has(url)) continue
    seen.add(url)
    out.push(url)
  }
  return out
}

/** Fire-and-forget IndexNow ping. Never throws; never blocks publish. */
export function notifyIndexNow(urls: string[]) {
  try {
    const secret = String(import.meta.env.VITE_INDEXNOW_SECRET || '').trim()
    const list = filterUrls(urls)
    if (!secret || !list.length) return
    void fetch('/api/indexnow', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-rgm-indexnow-secret': secret,
      },
      body: JSON.stringify({ urls: list }),
    }).catch(() => undefined)
  } catch {
    /* ignore */
  }
}

export function listingIndexUrls(id: string, category?: string) {
  const itemId = String(id || '').trim()
  if (!itemId) return []
  const slug = marketToSlug(normalizeMarket(category || ''))
  return filterUrls([`${ORIGIN}/item/${encodeURIComponent(itemId)}`, `${ORIGIN}/`, `${ORIGIN}/c/${slug}`])
}

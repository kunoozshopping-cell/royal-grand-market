import { ORIGIN } from './config.mjs'
import { CATEGORIES, marketToSlug, normalizeMarket } from './categories.mjs'
import { isIndexableListing } from './listingQuality.mjs'

export const INDEXNOW_HOST = 'royalgrandmarket.com'
export const INDEXNOW_ENDPOINT = 'https://api.indexnow.org/indexnow'

/** Keep only absolute RGM URLs (non-www). */
export function filterIndexNowUrls(urls) {
  const prefix = `${ORIGIN}/`
  const seen = new Set()
  const out = []
  for (const raw of Array.isArray(urls) ? urls : []) {
    const url = String(raw || '').trim()
    if (!url.startsWith(prefix) || seen.has(url)) continue
    seen.add(url)
    out.push(url)
  }
  return out
}

export function listingNotifyUrls(id, category) {
  const itemId = String(id || '').trim()
  if (!itemId) return []
  const slug = marketToSlug(normalizeMarket(category || ''))
  return filterIndexNowUrls([
    `${ORIGIN}/item/${encodeURIComponent(itemId)}`,
    `${ORIGIN}/`,
    `${ORIGIN}/c/${slug}`,
  ])
}

export function allPublicIndexUrls(items) {
  const urls = [
    `${ORIGIN}/`,
    `${ORIGIN}/free`,
    `${ORIGIN}/affiliate`,
    ...CATEGORIES.map((cat) => `${ORIGIN}/c/${cat.slug}`),
  ]
  for (const item of Array.isArray(items) ? items : []) {
    if (!item?.id || !isIndexableListing(item)) continue
    urls.push(`${ORIGIN}/item/${encodeURIComponent(item.id)}`)
  }
  return filterIndexNowUrls(urls)
}

export function indexNowPayload(key, urlList) {
  return {
    host: INDEXNOW_HOST,
    key,
    keyLocation: `${ORIGIN}/${key}.txt`,
    urlList,
  }
}

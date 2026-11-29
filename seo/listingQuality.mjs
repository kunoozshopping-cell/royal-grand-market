/** Seller listing quality gate for indexability (sitemap + robots). RGM Official is exempt. */

const OFFICIAL = 'rgm official'
const MIN_TITLE = 8
const MIN_DESC = 40
const MIN_IMAGES = 3

export function isOfficialSeller(seller) {
  return String(seller || '')
    .trim()
    .toLowerCase() === OFFICIAL
}

/**
 * Thin seller listings stay public for buyers but must not be indexed or listed in sitemaps
 * until title, description length, and image count meet the minimum.
 */
export function isIndexableListing(item) {
  if (!item || !item.id) return false
  if (isOfficialSeller(item.seller)) return true
  const title = String(item.title || '').trim()
  const desc = String(item.longDescription || item.description || item.blurb || '').trim()
  const images = Array.isArray(item.images) ? item.images.filter(Boolean) : []
  if (title.length < MIN_TITLE) return false
  if (desc.length < MIN_DESC) return false
  if (images.length < MIN_IMAGES) return false
  return true
}

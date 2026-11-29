/** Shared twin key so Buy / Home / publish all collapse the same product once. */

function normalizeTitle(title: unknown) {
  return String(title ?? '')
    .toLowerCase()
    .replace(/\s+/g, ' ')
    .trim()
}

/** File basename only — ignores unique storage folders so re-uploads of the same file match. */
export function fileFingerprint(fileUrl: unknown, fallbackId = '') {
  const raw = String(fileUrl ?? '').trim()
  if (!raw) return String(fallbackId || '').toLowerCase()
  try {
    const path = new URL(raw).pathname
    const base = path.split('/').filter(Boolean).pop() || ''
    return decodeURIComponent(base).toLowerCase() || String(fallbackId || '').toLowerCase()
  } catch {
    const base = raw.split('?')[0].split('#')[0].split('/').filter(Boolean).pop() || ''
    return decodeURIComponent(base).toLowerCase() || String(fallbackId || '').toLowerCase()
  }
}

/**
 * Twin = same seller + same title.
 * Re-listing (new Canva/Drive URL or re-upload) replaces the old card — one product once.
 */
export function listingTwinKey(item: { seller?: unknown; title?: unknown; fileUrl?: unknown; id?: unknown }) {
  const seller = String(item.seller ?? '')
    .toLowerCase()
    .trim()
  const title = normalizeTitle(item.title)
  if (title) return `${seller}|${title}`
  const file = fileFingerprint(item.fileUrl, String(item.id ?? ''))
  return `${seller}|${file}`
}

/** Same deliverable file anywhere on the shelf — blocks cross-seller duplicate uploads. */
export function listingFileKey(item: { fileUrl?: unknown; id?: unknown }) {
  const file = fileFingerprint(item.fileUrl, '')
  return file ? `file|${file}` : ''
}

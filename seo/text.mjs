export function esc(value) {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;')
}

/** Strip http(s) URLs, collapse spaces, optional max length at a word boundary. */
export function seoText(text, max = 0) {
  let value = String(text ?? '')
    .replace(/https?:\/\/\S+/gi, ' ')
    .replace(/\s+/g, ' ')
    .trim()
  if (max > 0 && value.length > max) {
    const cut = value.slice(0, max)
    const at = cut.lastIndexOf(' ')
    value = (at > 40 ? cut.slice(0, at) : cut).trim()
    if (!/[.!?]$/.test(value)) value = `${value}…`
  }
  return value
}

export function slugify(title) {
  const base = String(title ?? '')
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 70)
    .replace(/-+$/g, '')
  return base || 'item'
}

/** Drop trailing brand suffixes so we do not double-brand titles. */
export function cleanTitle(title) {
  return String(title ?? '')
    .replace(/\s*[|\-–—]\s*(Royal Grand Market|RGM)\s*$/i, '')
    .replace(/\s+/g, ' ')
    .trim()
}

export function firstSentence(text) {
  const clean = seoText(text)
  if (!clean) return ''
  const match = clean.match(/^(.+?[.!?])(\s|$)/)
  return match ? match[1].trim() : clean
}

export function trimAtWord(text, max) {
  const value = String(text ?? '')
  if (value.length <= max) return value
  const cut = value.slice(0, max)
  const at = cut.lastIndexOf(' ')
  return (at > 20 ? cut.slice(0, at) : cut).trim()
}

export function safeId(value) {
  const id = String(value ?? '').trim()
  if (!id || id.length > 120) return ''
  if (id.includes('..')) return ''
  if (!/^[A-Za-z0-9._~-]+$/.test(id)) return ''
  return id
}

export function parseCreatedAt(id, fallbackIso = '') {
  const match = String(id || '').match(/(?:^|-)(\d{13})(?:-|$)/)
  if (match) {
    const ms = Number(match[1])
    if (Number.isFinite(ms) && ms > 1e12) return new Date(ms).toISOString()
  }
  const stamp = Date.parse(String(fallbackIso || ''))
  if (Number.isFinite(stamp)) return new Date(stamp).toISOString()
  return new Date().toISOString()
}

export function jsonLd(data) {
  return JSON.stringify(data).replace(/</g, '\\u003c')
}

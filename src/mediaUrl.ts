/**
 * Resize/optimize public media URLs without re-uploading.
 * Mirrors seo/mediaUrl.mjs for the Vite/React client.
 */

const OBJECT_MARK = '/storage/v1/object/public/'
const RENDER_MARK = '/storage/v1/render/image/public/'

export const HERO_HOME = {
  src: 'https://images.unsplash.com/photo-1529333166437-7750a6dd5a70?auto=format&fit=crop&w=1200&h=750&q=70&fm=webp',
  width: 1200,
  height: 750,
} as const

export const CARD_WIDTH = 480
export const DETAIL_WIDTH = 1200

function isSupabasePublic(url: string) {
  return url.includes(OBJECT_MARK) || url.includes(RENDER_MARK)
}

function isUnsplash(url: string) {
  return /images\.unsplash\.com/i.test(url)
}

export function resizedMediaUrl(url: string, opts: { width?: number; quality?: number } = {}) {
  const src = String(url || '').trim()
  if (!src || !/^https:\/\//i.test(src)) return src
  const width = Math.max(1, Math.min(2500, Number(opts.width) || CARD_WIDTH))
  const quality = Math.max(20, Math.min(100, Number(opts.quality) || 72))

  if (isSupabasePublic(src)) {
    const base = src.includes(RENDER_MARK)
      ? src.split('?')[0]
      : src.replace(OBJECT_MARK, RENDER_MARK).split('?')[0]
    return `${base}?width=${width}&quality=${quality}&resize=contain`
  }

  if (isUnsplash(src)) {
    try {
      const u = new URL(src)
      u.searchParams.set('auto', 'format')
      u.searchParams.set('fit', 'crop')
      u.searchParams.set('w', String(width))
      u.searchParams.set('q', String(quality))
      u.searchParams.set('fm', 'webp')
      return u.toString()
    } catch {
      return src
    }
  }

  return src
}

export function cardSrcSet(url: string) {
  const src = String(url || '').trim()
  if (!src) return ''
  if (!isSupabasePublic(src) && !isUnsplash(src)) return ''
  return [320, 480, 800]
    .map((w) => `${resizedMediaUrl(src, { width: w, quality: 72 })} ${w}w`)
    .join(', ')
}

export function detailSrcSet(url: string) {
  const src = String(url || '').trim()
  if (!src) return ''
  if (!isSupabasePublic(src) && !isUnsplash(src)) return ''
  return [800, 1200]
    .map((w) => `${resizedMediaUrl(src, { width: w, quality: 75 })} ${w}w`)
    .join(', ')
}

export function cardSizes() {
  return '(max-width: 600px) 45vw, (max-width: 920px) 30vw, 220px'
}

export function detailSizes() {
  return '(max-width: 720px) 100vw, 720px'
}

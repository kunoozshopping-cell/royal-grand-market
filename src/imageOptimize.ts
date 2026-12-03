import { uploadPublicFile } from './mediaSync'

/** One year — safe because thumbnail paths include a unique timestamp. */
export const THUMB_CACHE_CONTROL = '31536000'
export const THUMB_MAX_EDGE = 800
export const THUMB_QUALITY = 0.8
/** Only re-encode existing thumbs larger than this. */
export const THUMB_OPTIMIZE_MIN_BYTES = 300 * 1024

export type OptimizedThumb = {
  blob: Blob
  contentType: string
  ext: string
}

/** Build a unique storage object path for a cover/thumbnail. */
export function thumbnailObjectPath(folderStem: string, ext: string, stamp = Date.now()) {
  const clean = folderStem.replace(/[^a-zA-Z0-9._/-]/g, '-').replace(/\/+$/, '')
  const safeExt = ext.replace(/[^a-z0-9]/gi, '') || 'webp'
  return `${clean}-${stamp}.${safeExt}`
}

function canvasToBlob(canvas: HTMLCanvasElement, type: string, quality: number) {
  return new Promise<Blob | null>((resolve) => {
    canvas.toBlob((blob) => resolve(blob), type, quality)
  })
}

/**
 * Resize a cover/thumbnail in the browser (max 800px wide) to WebP (q 0.8), JPEG fallback.
 * Deliverable files must not go through this — only thumbs/covers.
 */
export async function optimizeThumbnail(source: Blob): Promise<OptimizedThumb> {
  if (typeof createImageBitmap !== 'function') {
    const type = source.type || 'image/jpeg'
    return { blob: source, contentType: type, ext: type.includes('webp') ? 'webp' : type.includes('png') ? 'png' : 'jpg' }
  }
  let bitmap: ImageBitmap
  try {
    bitmap = await createImageBitmap(source)
  } catch {
    const type = source.type || 'image/jpeg'
    return { blob: source, contentType: type, ext: type.includes('webp') ? 'webp' : 'jpg' }
  }
  try {
    const scale = Math.min(1, THUMB_MAX_EDGE / Math.max(1, bitmap.width))
    const width = Math.max(1, Math.round(bitmap.width * scale))
    const height = Math.max(1, Math.round(bitmap.height * scale))
    const canvas = document.createElement('canvas')
    canvas.width = width
    canvas.height = height
    const ctx = canvas.getContext('2d')
    if (!ctx) {
      const type = source.type || 'image/jpeg'
      return { blob: source, contentType: type, ext: 'jpg' }
    }
    ctx.drawImage(bitmap, 0, 0, width, height)
    const webp = await canvasToBlob(canvas, 'image/webp', THUMB_QUALITY)
    if (webp && webp.size > 0) return { blob: webp, contentType: 'image/webp', ext: 'webp' }
    const jpeg = await canvasToBlob(canvas, 'image/jpeg', THUMB_QUALITY)
    if (jpeg && jpeg.size > 0) return { blob: jpeg, contentType: 'image/jpeg', ext: 'jpg' }
    return { blob: source, contentType: source.type || 'image/jpeg', ext: 'jpg' }
  } finally {
    bitmap.close()
  }
}

/** Optimize then upload with long cache + unique file name. */
/** Pinterest-ready vertical frame hint (2:3). Callers can pad/crop before upload. */
export const PIN_ASPECT = { width: 1000, height: 1500 } as const

export async function uploadOptimizedThumbnail(folderStem: string, source: Blob) {
  const optimized = await optimizeThumbnail(source)
  const path = thumbnailObjectPath(folderStem, optimized.ext)
  return uploadPublicFile(path, optimized.blob, optimized.contentType, { cacheControl: THUMB_CACHE_CONTROL })
}

export type ThumbOptimizeResult = {
  url: string
  oldBytes: number
  newBytes: number
  title: string
}

function looksLikeImage(url: string, type: string) {
  if (type.startsWith('image/')) return true
  return /\.(png|jpe?g|webp|gif|avif)(\?|$)/i.test(url)
}

/**
 * Download a remote thumbnail, resize if over 300 KB, upload a new file.
 * Never deletes the old object.
 */
export async function reuploadOptimizedThumbnail(
  sourceUrl: string,
  folderStem: string,
  title = '',
): Promise<ThumbOptimizeResult | null> {
  if (!/^https:\/\//i.test(sourceUrl)) return null
  let response: Response
  try {
    response = await fetch(sourceUrl, { mode: 'cors', referrerPolicy: 'no-referrer' })
  } catch {
    return null
  }
  if (!response.ok) return null
  const blob = await response.blob()
  const oldBytes = blob.size
  if (oldBytes <= THUMB_OPTIMIZE_MIN_BYTES) return null
  if (!looksLikeImage(sourceUrl, blob.type || '')) return null
  const optimized = await optimizeThumbnail(blob)
  const path = thumbnailObjectPath(folderStem, optimized.ext)
  const url = await uploadPublicFile(path, optimized.blob, optimized.contentType, { cacheControl: THUMB_CACHE_CONTROL })
  if (!url) return null
  return { url, oldBytes, newBytes: optimized.blob.size, title: title || folderStem }
}

export function formatThumbKb(bytes: number) {
  return `${Math.max(1, Math.round(bytes / 1024))} KB`
}

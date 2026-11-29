function driveId(url: string) {
  try {
    const parsed = new URL(url)
    const host = parsed.hostname.toLowerCase()
    if (!host.includes('google.com') && !host.includes('googleapis.com') && !host.includes('googleusercontent.com')) {
      return ''
    }
    if (parsed.pathname.includes('/folders/')) return ''
    const fromPath = parsed.pathname.match(/\/(?:file|document|presentation|spreadsheets)\/d\/([^/]+)/)
    if (fromPath?.[1]) return fromPath[1]
    return parsed.searchParams.get('id') || ''
  } catch {
    return ''
  }
}

/** Turn sharing URLs into a download trigger. Does not send the buyer to a Drive preview page. */
export function downloadUrl(raw: string) {
  const url = raw.trim()
  if (!url) return ''
  const id = driveId(url)
  if (id) return `https://drive.google.com/uc?export=download&confirm=t&id=${encodeURIComponent(id)}`
  if (/dropbox\.com/i.test(url)) {
    if (url.includes('dl=0')) return url.replace('dl=0', 'dl=1')
    return url.includes('?') ? `${url}&dl=1` : `${url}?dl=1`
  }
  return url
}

/**
 * Canva templates, Mega, Figma, Docs, etc. are not direct file bytes —
 * the buyer must open the live link in a new tab.
 */
export function shouldOpenDeliverableInBrowser(raw: string) {
  const url = raw.trim()
  if (!url) return false
  if (driveId(url)) return false
  try {
    const host = new URL(url).hostname.toLowerCase()
    if (/canva\.com$/.test(host) || host.endsWith('.canva.com')) return true
    if (/mega\.(nz|io)$/.test(host) || host.endsWith('.mega.nz')) return true
    if (/figma\.com|notion\.(so|site)|miro\.com|airtable\.com|adobe\.com|behance\.net|gumroad\.com|etsy\.com|mediafire\.com|wetransfer\.com|box\.com|onedrive\.live\.com|sharepoint\.com/.test(host)) {
      return true
    }
    if (/docs\.google\.com|sheets\.google\.com|slides\.google\.com/.test(host)) return true
  } catch {
    return false
  }
  return false
}

export function openDeliverableLink(raw: string) {
  const href = downloadUrl(raw)
  if (!href || typeof window === 'undefined') return false
  window.open(href, '_blank', 'noopener,noreferrer')
  return true
}

function safePart(value: string) {
  return value.replace(/[^\w.\- ]+/g, '').replace(/\s+/g, '_').slice(0, 48).replace(/^_+|_+$/g, '')
}

export function isVideoDeliverable(filename: string, url = '', kind = '') {
  const blob = `${filename} ${url} ${kind}`.toLowerCase()
  return kind === 'video' || /\.(mp4|mov|webm|m4v)(\?|#|$)/i.test(blob) || blob.includes('faceless') || blob.includes('b-roll')
}

export function attachmentName(filename: string, title = '', video = false) {
  const look = filename || title
  const asVideo = video || isVideoDeliverable(look)
  if (asVideo) {
    const slug = safePart((title || filename).replace(/\.[^.]+$/, '')) || 'Video'
    return `RGM_${slug}.mp4`
  }
  const base = safePart(look) || 'RGM_File'
  return base.includes('.') ? base : `${base}.zip`
}

function fileNameFrom(url: string, fallback: string, mime = '') {
  const video = mime.includes('video') || isVideoDeliverable(fallback, url)
  if (video) return attachmentName(fallback, fallback, true)
  try {
    const path = new URL(url).pathname.split('/').filter(Boolean).pop() || ''
    if (path.includes('.') && !path.includes('uc')) return decodeURIComponent(path)
  } catch {
    /* keep fallback */
  }
  return attachmentName(fallback, fallback, false)
}

function guessType(filename: string, mime = '') {
  if (mime && !mime.includes('text/html') && mime !== 'application/octet-stream') return mime
  if (/\.mp4$/i.test(filename)) return 'video/mp4'
  if (/\.mov$/i.test(filename)) return 'video/quicktime'
  if (/\.webm$/i.test(filename)) return 'video/webm'
  if (/\.pdf$/i.test(filename)) return 'application/pdf'
  if (/\.zip$/i.test(filename)) return 'application/zip'
  if (/\.png$/i.test(filename)) return 'image/png'
  if (/\.jpe?g$/i.test(filename)) return 'image/jpeg'
  return mime || 'application/octet-stream'
}

function isIos() {
  return /iPad|iPhone|iPod/i.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1)
}

function clickDownload(href: string, name: string) {
  const link = document.createElement('a')
  link.href = href
  link.download = name
  link.rel = 'noopener'
  link.target = href.startsWith('blob:') ? '_self' : '_blank'
  document.body.appendChild(link)
  link.click()
  link.remove()
}

/** Native browser download. Used when the file is already on this origin as a blob, or as a last-open of a remote URL. */
export function streamDownload(href: string, filename = 'RGM_File') {
  clickDownload(href, filename)
}

export function saveAttachmentBlob(blob: Blob, filename: string, mime?: string) {
  const type = guessType(filename, mime || blob.type)
  const typed = type && blob.type !== type ? new Blob([blob], { type }) : blob
  const objectUrl = URL.createObjectURL(typed)
  clickDownload(objectUrl, filename)
  window.setTimeout(() => URL.revokeObjectURL(objectUrl), 60_000)
}

async function shareToPhone(blob: Blob, filename: string, mime: string) {
  const file = new File([blob], filename, { type: mime || blob.type || 'application/octet-stream' })
  const can = typeof navigator.canShare === 'function' && navigator.canShare({ files: [file] })
  if (!can || typeof navigator.share !== 'function') return false
  try {
    await navigator.share({ files: [file], title: filename })
    return true
  } catch (error) {
    return error instanceof Error && error.name === 'AbortError'
  }
}

/** Save onto this phone the way a store download does: Files / Downloads / Gallery. */
export async function saveToDevice(blob: Blob, filename: string, mime = '') {
  if (!blob.size) return false
  const type = guessType(filename, mime || blob.type)
  if (type.includes('text/html')) return false
  if (isIos()) {
    const shared = await shareToPhone(blob, filename, type)
    if (shared) return true
  }
  saveAttachmentBlob(blob, filename, type)
  return true
}

async function blobFromUrl(href: string) {
  const response = await fetch(href, { mode: 'cors', credentials: 'omit', redirect: 'follow' })
  if (!response.ok) throw new Error('download blocked')
  const headerType = `${response.headers.get('content-type') || ''}`.toLowerCase()
  if (headerType.includes('text/html')) throw new Error('html interstitial')
  const length = Number(response.headers.get('content-length') || 0)
  if (length > 80 * 1024 * 1024) throw new Error('too large for memory')
  const blob = await response.blob()
  if (!blob.size || (blob.type && blob.type.includes('text/html'))) throw new Error('empty file')
  return { blob, type: headerType }
}

export const savedOnPhone = 'Saved on this phone. Open Files, Downloads, or Gallery.'

/** Fetch the file and save it on this device. Opens Canva/Mega/template links in a new tab. */
export async function downloadDeliverable(rawUrl: string, filename: string, mime = '') {
  const raw = rawUrl.trim()
  if (!raw) return false
  if (shouldOpenDeliverableInBrowser(raw)) return openDeliverableLink(raw)

  const href = downloadUrl(raw)
  const name = fileNameFrom(href, filename, mime)
  const type = guessType(name, mime)
  if (!href) return false
  try {
    const packed = await blobFromUrl(href)
    return saveToDevice(packed.blob, name, type || packed.type)
  } catch {
    // Last resort: open the live link so Drive/PDF/ZIP still reach the buyer.
    openDeliverableLink(raw)
    return true
  }
}

export async function downloadFromStream(stream: string, filename: string, mime = '') {
  const name = attachmentName(filename, filename, mime.includes('video') || /\.mp4$/i.test(filename))
  const type = guessType(name, mime)
  if (!stream) return false
  try {
    const packed = await blobFromUrl(stream)
    return saveToDevice(packed.blob, name, type || packed.type)
  } catch {
    clickDownload(stream, name)
    return true
  }
}

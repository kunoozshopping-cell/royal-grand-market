export type DemoKind = 'mp4' | 'youtube' | 'vimeo' | 'unknown'

export type DemoSource = {
  kind: DemoKind
  /** Direct video src or iframe embed URL */
  playUrl: string
  /** Original pasted URL */
  raw: string
}

function youtubeId(url: string) {
  try {
    const parsed = new URL(url)
    if (/youtu\.be$/i.test(parsed.hostname) || parsed.hostname.toLowerCase() === 'youtu.be') {
      return parsed.pathname.replace(/^\//, '').split('/')[0] || ''
    }
    if (parsed.hostname.toLowerCase().includes('youtube.com')) {
      if (parsed.pathname.startsWith('/embed/')) return parsed.pathname.split('/')[2] || ''
      if (parsed.pathname.startsWith('/shorts/')) return parsed.pathname.split('/')[2] || ''
      return parsed.searchParams.get('v') || ''
    }
  } catch {
    return ''
  }
  return ''
}

function vimeoId(url: string) {
  try {
    const parsed = new URL(url)
    if (!parsed.hostname.toLowerCase().includes('vimeo.com')) return ''
    if (parsed.hostname.toLowerCase().includes('player.vimeo.com')) {
      return parsed.pathname.split('/').filter(Boolean).pop() || ''
    }
    const parts = parsed.pathname.split('/').filter(Boolean)
    return parts.find((part) => /^\d+$/.test(part)) || ''
  } catch {
    return ''
  }
}

/** True when the string is a usable demo / preview video URL. */
export function isDemoVideoUrl(value: string) {
  return parseDemoSource(value).kind !== 'unknown'
}

export function parseDemoSource(value: string): DemoSource {
  const raw = value.trim()
  if (!/^https:\/\//i.test(raw)) return { kind: 'unknown', playUrl: '', raw }

  const yt = youtubeId(raw)
  if (yt) {
    return {
      kind: 'youtube',
      playUrl: `https://www.youtube-nocookie.com/embed/${encodeURIComponent(yt)}?rel=0&modestbranding=1&playsinline=1&mute=0`,
      raw,
    }
  }

  const vim = vimeoId(raw)
  if (vim) {
    return {
      kind: 'vimeo',
      playUrl: `https://player.vimeo.com/video/${encodeURIComponent(vim)}?title=0&byline=0&portrait=0&muted=0`,
      raw,
    }
  }

  const lower = raw.toLowerCase()
  if (
    /\.(mp4|webm|mov|m4v)(\?|#|$)/i.test(lower) ||
    lower.includes('cloudinary.com') ||
    lower.includes('/video/upload/') ||
    lower.includes('/object/public/rgm-media/') ||
    lower.includes('res.cloudinary.com')
  ) {
    return { kind: 'mp4', playUrl: raw, raw }
  }

  // data: URLs from local file pickers
  if (raw.startsWith('data:video/')) return { kind: 'mp4', playUrl: raw, raw }

  return { kind: 'unknown', playUrl: '', raw }
}

export function isFacelessListing(market: string, category = '') {
  const text = `${market} ${category}`.toLowerCase()
  return text.includes('faceless') || text.includes('b-roll') || text.includes('b roll')
}

/** Deliverable links buyers unlock after free/purchase (Drive, Mega, ZIP, MP4). */
export function isDeliverableLink(value: string) {
  return /^https:\/\//i.test(value.trim())
}

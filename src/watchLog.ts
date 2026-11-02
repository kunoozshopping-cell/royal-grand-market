import { useEffect, useState } from 'react'

const watchKey = 'rgm-watch-log'
const prefsKey = 'rgm-channel-prefs'

export type WatchHit = { id: string; country: string; day: string }

export function viewerCountry() {
  try {
    const raw = localStorage.getItem(prefsKey)
    const parsed = raw ? (JSON.parse(raw) as { country?: unknown }) : null
    const country = typeof parsed?.country === 'string' ? parsed.country.trim() : ''
    return country || 'Unknown'
  } catch {
    return 'Unknown'
  }
}

export function readWatches(): WatchHit[] {
  try {
    const raw = localStorage.getItem(watchKey)
    const parsed: unknown = raw ? JSON.parse(raw) : []
    if (!Array.isArray(parsed)) return []
    return parsed.filter(
      (item): item is WatchHit =>
        Boolean(item) &&
        typeof item === 'object' &&
        typeof (item as WatchHit).id === 'string' &&
        typeof (item as WatchHit).country === 'string' &&
        typeof (item as WatchHit).day === 'string',
    )
  } catch {
    return []
  }
}

export function recordWatch(id: string) {
  if (!id) return
  const country = viewerCountry()
  const day = new Date().toISOString().slice(0, 10)
  const hits = readWatches()
  if (hits.some((hit) => hit.id === id && hit.country === country && hit.day === day)) return
  localStorage.setItem(watchKey, JSON.stringify([...hits, { id, country, day }]))
  window.dispatchEvent(new Event('rgm-watches'))
}

export function viewsFor(id: string, hits: WatchHit[]) {
  const seen = new Set<string>()
  let count = 0
  for (const hit of hits) {
    if (hit.id !== id) continue
    const key = `${hit.country}|${hit.day}`
    if (seen.has(key)) continue
    seen.add(key)
    count += 1
  }
  return count
}

export function duplicateUploadIds(videos: { id: string; title: string; kind: string }[]) {
  const groups = new Map<string, { id: string; at: number }[]>()
  for (const video of videos) {
    const at = Number(video.id.replace(/\D/g, '')) || 0
    const key = `${video.kind}:${video.title.trim().toLowerCase()}`
    const list = groups.get(key) ?? []
    list.push({ id: video.id, at })
    groups.set(key, list)
  }
  const drop = new Set<string>()
  for (const list of groups.values()) {
    const ordered = [...list].sort((a, b) => a.at - b.at)
    const keep = ordered[0]
    for (const item of ordered.slice(1)) {
      if (!keep || (keep.at > 0 && item.at > 0 && item.at - keep.at > 2 * 60 * 1000)) continue
      drop.add(item.id)
    }
  }
  return drop
}

export function countriesFor(ids: string[], hits: WatchHit[]) {
  const want = new Set(ids)
  const counts = new Map<string, number>()
  for (const hit of hits) {
    if (!want.has(hit.id)) continue
    counts.set(hit.country, (counts.get(hit.country) ?? 0) + 1)
  }
  return [...counts.entries()]
    .map(([name, views]) => ({ name, views }))
    .sort((a, b) => b.views - a.views)
}

export function useWatchLog() {
  const [hits, setHits] = useState<WatchHit[]>(readWatches)
  useEffect(() => {
    const sync = () => setHits(readWatches())
    window.addEventListener('rgm-watches', sync)
    window.addEventListener('storage', sync)
    return () => {
      window.removeEventListener('rgm-watches', sync)
      window.removeEventListener('storage', sync)
    }
  }, [])
  return hits
}

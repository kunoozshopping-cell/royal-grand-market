/**
 * Lightweight client-side rate limit for analytics / click spam.
 * Server RPCs remain separately abusable — edge rate limits should be added in hosting.
 */

const hits = new Map<string, number[]>()

export function allowAction(key: string, limit = 20, windowMs = 60_000) {
  const now = Date.now()
  const stamp = String(key || 'action')
  const prev = (hits.get(stamp) || []).filter((at) => now - at < windowMs)
  if (prev.length >= limit) {
    hits.set(stamp, prev)
    return false
  }
  prev.push(now)
  hits.set(stamp, prev)
  return true
}

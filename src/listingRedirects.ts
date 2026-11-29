import { supabase } from './supabaseClient'

export const listingRedirectsKey = 'rgm-listing-redirects'

type RedirectMap = Record<string, string>

async function readRedirects(): Promise<RedirectMap> {
  if (!supabase) return {}
  const { data, error } = await supabase.from('desk_documents').select('payload').eq('key', listingRedirectsKey).maybeSingle()
  if (error || !data?.payload || typeof data.payload !== 'object' || Array.isArray(data.payload)) return {}
  const out: RedirectMap = {}
  for (const [from, to] of Object.entries(data.payload as Record<string, unknown>)) {
    const a = String(from || '').trim()
    const b = String(to || '').trim()
    if (a && b && a !== b) out[a] = b
  }
  return out
}

async function writeRedirects(map: RedirectMap) {
  if (!supabase) return
  await supabase.from('desk_documents').upsert({
    key: listingRedirectsKey,
    payload: map,
    updated_at: new Date().toISOString(),
  })
}

/** When a twin is replaced, old /item/:id URLs 301 to the keeper for SEO. */
export async function recordListingRedirects(oldIds: string[], keeperId: string) {
  const keeper = String(keeperId || '').trim()
  if (!keeper) return
  const map = await readRedirects()
  for (const raw of oldIds) {
    const from = String(raw || '').trim()
    if (!from || from === keeper) continue
    map[from] = keeper
  }
  // Collapse chains: a -> b -> keeper becomes a -> keeper
  for (const [from, to] of Object.entries(map)) {
    let hop = to
    const seen = new Set<string>([from])
    while (map[hop] && !seen.has(hop)) {
      seen.add(hop)
      hop = map[hop]
    }
    map[from] = hop
  }
  await writeRedirects(map)
}

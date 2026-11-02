import { sitePath } from './siteUrl'

export const affiliateCut = 0.1
export const referrerKey = 'rgm-referrer'

export type AffiliateBook = { joined: number; earned: number; live: boolean }

export function affiliateCode(email: string) {
  const local = (email.split('@')[0] ?? 'member').toLowerCase().replace(/[^a-z0-9]/g, '').slice(0, 18)
  return local || 'member'
}

export function affiliateLink(email: string) {
  return sitePath(`/?ref=${affiliateCode(email)}`)
}

export function rememberReferrer() {
  const ref = new URLSearchParams(window.location.search).get('ref')?.toLowerCase().replace(/[^a-z0-9]/g, '') ?? ''
  if (ref) localStorage.setItem(referrerKey, ref)
  return localStorage.getItem(referrerKey) ?? ''
}

export function takeReferrer(ownEmail: string) {
  const stored = localStorage.getItem(referrerKey) ?? ''
  if (!stored || stored === affiliateCode(ownEmail)) return ''
  return stored
}

function headers() {
  const anon = import.meta.env.VITE_SUPABASE_ANON_KEY?.trim() ?? ''
  return {
    'Content-Type': 'application/json',
    apikey: anon,
    Authorization: `Bearer ${anon}`,
  }
}

function endpoint() {
  const url = import.meta.env.VITE_SUPABASE_URL?.trim() ?? ''
  return url ? `${url}/functions/v1/affiliate` : ''
}

async function post(body: Record<string, unknown>) {
  const url = endpoint()
  if (!url) return null
  const response = await fetch(url, { method: 'POST', headers: headers(), body: JSON.stringify(body) })
  if (!response.ok) return null
  return response.json().catch(() => null)
}

export function ensureAffiliate(email: string) {
  return post({ action: 'ensure', code: affiliateCode(email), email })
}

export function recordJoin(code: string, email: string) {
  return post({ action: 'join', code, email })
}

export function recordSale(code: string, orderId: string, amount: number) {
  return post({ action: 'sale', code, orderId, amount })
}

export function reverseSale(code: string, orderId: string) {
  return post({ action: 'refund', code, orderId })
}

export async function readAffiliate(email: string): Promise<AffiliateBook> {
  const url = endpoint()
  if (!url) return { joined: 0, earned: 0, live: false }
  const response = await fetch(`${url}?code=${encodeURIComponent(affiliateCode(email))}`, { headers: headers() })
  if (!response.ok) return { joined: 0, earned: 0, live: false }
  const payload = (await response.json().catch(() => ({}))) as { joined?: number; earned?: number }
  return { joined: payload.joined ?? 0, earned: payload.earned ?? 0, live: true }
}

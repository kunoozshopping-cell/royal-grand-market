export const freeSellerLimit = 50

export type SellerSeats = { used: number; limit: number; freeLeft: number; free?: boolean; guest?: boolean; offline?: boolean }

export type GuestShops = { ok: boolean; guests: string[]; reason?: string }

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
  return url ? `${url}/functions/v1/seller-seat` : ''
}

function offlineSeats(): SellerSeats {
  return { used: 0, limit: freeSellerLimit, freeLeft: freeSellerLimit, guest: false, free: false, offline: true }
}

export async function readSellerSeats(email = ''): Promise<SellerSeats> {
  const url = endpoint()
  if (!url) return offlineSeats()
  const ask = email.trim().toLowerCase()
  const response = await fetch(ask ? `${url}?email=${encodeURIComponent(ask)}` : url, { headers: headers() }).catch(() => null)
  if (!response?.ok) return offlineSeats()
  const payload = (await response.json()) as Partial<SellerSeats>
  const limit = payload.limit ?? freeSellerLimit
  const used = payload.used ?? limit
  return { used, limit, freeLeft: Math.max(0, payload.freeLeft ?? limit - used), guest: payload.guest === true }
}

export async function reserveShopName(name: string, previousName = ''): Promise<'ok' | 'taken' | 'skip'> {
  const url = endpoint()
  if (!url) return 'skip'
  const response = await fetch(url, {
    method: 'POST',
    headers: headers(),
    body: JSON.stringify({ shopName: name, previousName }),
  })
  if (response.status === 409) return 'taken'
  if (!response.ok) return 'skip'
  const payload = (await response.json().catch(() => ({}))) as { taken?: boolean }
  return payload.taken ? 'taken' : 'ok'
}

export async function claimSellerSeat(email: string): Promise<SellerSeats> {
  const url = endpoint()
  if (!url) return offlineSeats()
  const response = await fetch(url, {
    method: 'POST',
    headers: headers(),
    body: JSON.stringify({ email }),
  }).catch(() => null)
  // 404 = function not deployed yet — open shops with local offline seats.
  if (!response || response.status === 404 || response.status === 503) return offlineSeats()
  const payload = (await response.json().catch(() => ({}))) as Partial<SellerSeats>
  if (!response.ok) return offlineSeats()
  const limit = payload.limit ?? freeSellerLimit
  const used = payload.used ?? limit
  return { used, limit, freeLeft: Math.max(0, payload.freeLeft ?? limit - used), free: payload.free === true, guest: payload.guest === true }
}

async function adminToken() {
  const { supabase } = await import('./supabaseClient')
  const session = await supabase?.auth.getSession()
  return session?.data.session?.access_token ?? ''
}

async function guestDesk(action: 'grant' | 'revoke' | 'guests', guestEmail = ''): Promise<GuestShops> {
  const url = endpoint()
  const token = await adminToken()
  if (!url || !token) return { ok: false, guests: [], reason: 'Sign in on this desk first.' }
  const anon = import.meta.env.VITE_SUPABASE_ANON_KEY?.trim() ?? ''
  const response = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', apikey: anon, Authorization: `Bearer ${token}` },
    body: JSON.stringify({ action, guestEmail }),
  })
  const payload = (await response.json().catch(() => ({}))) as { guests?: unknown; reason?: string }
  const guests = Array.isArray(payload.guests) ? payload.guests.filter((item): item is string => typeof item === 'string') : []
  if (!response.ok) {
    const stale = payload.reason === 'A seller account needs an email.'
    return {
      ok: false,
      guests,
      reason: stale ? 'Update the seller-seat function, then add the email again.' : payload.reason ?? 'That free shop email was not saved.',
    }
  }
  return { ok: true, guests }
}

export function readGuestShops() {
  return guestDesk('guests')
}

export function grantGuestShop(email: string) {
  return guestDesk('grant', email)
}

export function revokeGuestShop(email: string) {
  return guestDesk('revoke', email)
}

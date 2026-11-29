const cors = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, content-type, apikey',
  'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
}

const seatKey = 'rgm-free-seller-seats'
const nameKey = 'rgm-shop-names'
const limit = 50

function service() {
  const url = Deno.env.get('SUPABASE_URL')?.trim() ?? ''
  const key = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')?.trim() ?? ''
  return { url, key }
}

type SeatBook = { emails: string[]; guests: string[] }

function asEmails(value: unknown) {
  return Array.isArray(value) ? value.filter((email): email is string => typeof email === 'string') : []
}

async function loadBook(url: string, key: string): Promise<SeatBook> {
  const response = await fetch(`${url}/rest/v1/desk_documents?key=eq.${seatKey}&select=payload`, {
    headers: { apikey: key, Authorization: `Bearer ${key}` },
  })
  if (!response.ok) return { emails: [], guests: [] }
  const rows = (await response.json()) as { payload?: { emails?: unknown; guests?: unknown } }[]
  return { emails: asEmails(rows[0]?.payload?.emails), guests: asEmails(rows[0]?.payload?.guests) }
}

async function saveBook(url: string, key: string, book: SeatBook) {
  const response = await fetch(`${url}/rest/v1/desk_documents`, {
    method: 'POST',
    headers: {
      apikey: key,
      Authorization: `Bearer ${key}`,
      'Content-Type': 'application/json',
      Prefer: 'resolution=merge-duplicates',
    },
    body: JSON.stringify({ key: seatKey, payload: book, updated_at: new Date().toISOString() }),
  })
  return response.ok
}

async function isAdmin(request: Request, url: string, serviceKey: string) {
  const anon = Deno.env.get('SUPABASE_ANON_KEY')?.trim() ?? ''
  const header = request.headers.get('Authorization') ?? ''
  if (!anon || !header.startsWith('Bearer ')) return false
  const token = header.slice('Bearer '.length).trim()
  if (!token || token === anon || token === serviceKey) return false
  const who = await fetch(`${url}/auth/v1/user`, { headers: { Authorization: header, apikey: anon } })
  if (!who.ok) return false
  const user = (await who.json()) as { id?: string }
  if (!user.id) return false
  const member = await fetch(`${url}/rest/v1/admins?user_id=eq.${user.id}&select=user_id`, {
    headers: { Authorization: `Bearer ${serviceKey}`, apikey: serviceKey },
  })
  const rows = (await member.json().catch(() => [])) as { user_id?: string }[]
  if (member.ok && Array.isArray(rows) && rows.length > 0) return true
  const legacy = await fetch(`${url}/rest/v1/admin_users?user_id=eq.${user.id}&select=user_id`, {
    headers: { Authorization: `Bearer ${serviceKey}`, apikey: serviceKey },
  })
  const legacyRows = (await legacy.json().catch(() => [])) as { user_id?: string }[]
  return legacy.ok && Array.isArray(legacyRows) && legacyRows.length > 0
}

function shopSlug(name: string) {
  return name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
}

async function loadNames(url: string, key: string) {
  const response = await fetch(`${url}/rest/v1/desk_documents?key=eq.${nameKey}&select=payload`, {
    headers: { apikey: key, Authorization: `Bearer ${key}` },
  })
  if (!response.ok) return [] as string[]
  const rows = (await response.json()) as { payload?: { names?: unknown } }[]
  const names = rows[0]?.payload?.names
  return Array.isArray(names) ? names.filter((name): name is string => typeof name === 'string') : []
}

async function saveNames(url: string, key: string, names: string[]) {
  const response = await fetch(`${url}/rest/v1/desk_documents`, {
    method: 'POST',
    headers: {
      apikey: key,
      Authorization: `Bearer ${key}`,
      'Content-Type': 'application/json',
      Prefer: 'resolution=merge-duplicates',
    },
    body: JSON.stringify({ key: nameKey, payload: { names }, updated_at: new Date().toISOString() }),
  })
  return response.ok
}

function report(emails: string[], free?: boolean) {
  const used = emails.length
  return { used, limit, freeLeft: Math.max(0, limit - used), free }
}

Deno.serve(async (request) => {
  if (request.method === 'OPTIONS') return new Response('ok', { headers: cors })
  const { url, key } = service()
  if (!url || !key) return Response.json({ reason: 'Seller seats are not connected.' }, { status: 503, headers: cors })

  if (request.method === 'GET') {
    const book = await loadBook(url, key)
    const ask = new URL(request.url).searchParams.get('email')?.trim().toLowerCase() ?? ''
    return Response.json({ ...report(book.emails), guest: Boolean(ask && book.guests.includes(ask)) }, { headers: cors })
  }
  if (request.method !== 'POST') return Response.json({ reason: 'Method not allowed' }, { status: 405, headers: cors })

  const body = (await request.json().catch(() => null)) as {
    email?: string
    guestEmail?: string
    action?: string
    shopName?: string
    previousName?: string
  } | null

  if (body?.action === 'grant' || body?.action === 'revoke' || body?.action === 'guests') {
    if (!(await isAdmin(request, url, key))) {
      return Response.json({ reason: 'Sign in on the control desk as an RGM admin.' }, { status: 403, headers: cors })
    }
    if (body.action === 'guests') {
      const book = await loadBook(url, key)
      return Response.json({ guests: book.guests }, { headers: cors })
    }
    const guestEmail = body.guestEmail?.trim().toLowerCase() ?? ''
    if (!guestEmail.includes('@') || guestEmail.length > 180) {
      return Response.json({ reason: 'Add a real email address.' }, { status: 400, headers: cors })
    }
    for (let attempt = 0; attempt < 3; attempt += 1) {
      const book = await loadBook(url, key)
      const guests =
        body.action === 'grant'
          ? book.guests.includes(guestEmail)
            ? book.guests
            : [...book.guests, guestEmail]
          : book.guests.filter((item) => item !== guestEmail)
      if (await saveBook(url, key, { emails: book.emails, guests })) return Response.json({ guests }, { headers: cors })
    }
    return Response.json({ reason: 'That free shop email could not be saved.' }, { status: 503, headers: cors })
  }
  const shopName = body?.shopName?.trim() ?? ''
  if (shopName) {
    const nextSlug = shopSlug(shopName)
    if (!nextSlug) return Response.json({ reason: 'That shop name cannot be used.' }, { status: 400, headers: cors })
    const previousRaw = body?.previousName?.trim() ?? ''
    const previous = previousRaw ? shopSlug(previousRaw) : ''
    for (let attempt = 0; attempt < 3; attempt += 1) {
      const names = await loadNames(url, key)
      const taken = names.some((item) => item === nextSlug && item !== previous)
      if (taken) return Response.json({ taken: true }, { status: 409, headers: cors })
      const next = [...names.filter((item) => item !== previous && item !== nextSlug), nextSlug]
      if (await saveNames(url, key, next)) return Response.json({ taken: false, slug: nextSlug }, { headers: cors })
    }
    return Response.json({ reason: 'That shop name could not be saved.' }, { status: 503, headers: cors })
  }

  const email = body?.email?.trim().toLowerCase() ?? ''
  if (!email.includes('@') || email.length > 180) {
    return Response.json({ reason: 'A seller account needs an email.' }, { status: 400, headers: cors })
  }

  for (let attempt = 0; attempt < 3; attempt += 1) {
    const book = await loadBook(url, key)
    if (book.guests.includes(email)) return Response.json({ ...report(book.emails, true), guest: true }, { headers: cors })
    if (book.emails.includes(email)) return Response.json({ ...report(book.emails, true), guest: false }, { headers: cors })
    if (book.emails.length >= limit) return Response.json({ ...report(book.emails, false), guest: false }, { headers: cors })
    const emails = [...book.emails, email]
    if (await saveBook(url, key, { emails, guests: book.guests })) return Response.json({ ...report(emails, true), guest: false }, { headers: cors })
  }
  return Response.json({ reason: 'The free seller list could not be saved.' }, { status: 503, headers: cors })
})

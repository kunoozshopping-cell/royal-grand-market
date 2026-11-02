const cors = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, content-type, apikey',
  'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
}

const bookKey = 'rgm-affiliates'
const cutRate = 0.1

type Sale = { id: string; amount: number; cut: number }
type Person = { email: string; joined: string[]; sales: Sale[] }
type Book = Record<string, Person>

function service() {
  const url = Deno.env.get('SUPABASE_URL')?.trim() ?? ''
  const key = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')?.trim() ?? ''
  return { url, key }
}

function codeOf(value: unknown) {
  return typeof value === 'string' ? value.toLowerCase().replace(/[^a-z0-9]/g, '').slice(0, 18) : ''
}

function moneyCut(amount: number) {
  return Math.round(amount * cutRate * 100) / 100
}

function summary(person: Person | undefined) {
  const joined = person?.joined.length ?? 0
  const earned = Math.round((person?.sales.reduce((sum, sale) => sum + sale.cut, 0) ?? 0) * 100) / 100
  return { joined, earned }
}

async function loadBook(url: string, key: string): Promise<Book> {
  const response = await fetch(`${url}/rest/v1/desk_documents?key=eq.${bookKey}&select=payload`, {
    headers: { apikey: key, Authorization: `Bearer ${key}` },
  })
  if (!response.ok) return {}
  const rows = (await response.json()) as { payload?: { people?: unknown } }[]
  const people = rows[0]?.payload?.people
  return people && typeof people === 'object' ? (people as Book) : {}
}

async function saveBook(url: string, key: string, people: Book) {
  const response = await fetch(`${url}/rest/v1/desk_documents`, {
    method: 'POST',
    headers: {
      apikey: key,
      Authorization: `Bearer ${key}`,
      'Content-Type': 'application/json',
      Prefer: 'resolution=merge-duplicates',
    },
    body: JSON.stringify({ key: bookKey, payload: { people }, updated_at: new Date().toISOString() }),
  })
  return response.ok
}

Deno.serve(async (request) => {
  if (request.method === 'OPTIONS') return new Response('ok', { headers: cors })
  const { url, key } = service()
  if (!url || !key) return Response.json({ reason: 'Affiliate list is not connected.' }, { status: 503, headers: cors })

  if (request.method === 'GET') {
    const code = codeOf(new URL(request.url).searchParams.get('code'))
    if (!code) return Response.json({ joined: 0, earned: 0 }, { headers: cors })
    const book = await loadBook(url, key)
    return Response.json(summary(book[code]), { headers: cors })
  }

  if (request.method !== 'POST') return Response.json({ reason: 'Use GET or POST.' }, { status: 405, headers: cors })

  const body = (await request.json().catch(() => ({}))) as {
    action?: string
    code?: string
    email?: string
    orderId?: string
    amount?: number
  }
  const code = codeOf(body.code)
  const email = typeof body.email === 'string' ? body.email.trim().toLowerCase() : ''
  if (!code) return Response.json({ reason: 'Add an affiliate code.' }, { status: 400, headers: cors })

  const book = await loadBook(url, key)
  const person = book[code] ?? { email, joined: [], sales: [] }

  if (body.action === 'ensure') {
    if (email && !person.email) person.email = email
    book[code] = person
    const saved = await saveBook(url, key, book)
    if (!saved) return Response.json({ reason: 'Affiliate list could not be saved.' }, { status: 500, headers: cors })
    return Response.json(summary(person), { headers: cors })
  }

  if (body.action === 'join') {
    if (!email) return Response.json({ reason: 'Add the new account email.' }, { status: 400, headers: cors })
    if (email !== person.email && !person.joined.includes(email)) person.joined.push(email)
    book[code] = person
    const saved = await saveBook(url, key, book)
    if (!saved) return Response.json({ reason: 'Affiliate list could not be saved.' }, { status: 500, headers: cors })
    return Response.json(summary(person), { headers: cors })
  }

  if (body.action === 'sale') {
    const orderId = typeof body.orderId === 'string' ? body.orderId : ''
    const amount = typeof body.amount === 'number' ? body.amount : 0
    if (!orderId || amount <= 0) return Response.json({ reason: 'Add the order and amount.' }, { status: 400, headers: cors })
    if (!person.sales.some((sale) => sale.id === orderId)) person.sales.push({ id: orderId, amount, cut: moneyCut(amount) })
    book[code] = person
    const saved = await saveBook(url, key, book)
    if (!saved) return Response.json({ reason: 'Affiliate list could not be saved.' }, { status: 500, headers: cors })
    return Response.json(summary(person), { headers: cors })
  }

  if (body.action === 'refund') {
    const orderId = typeof body.orderId === 'string' ? body.orderId : ''
    person.sales = person.sales.filter((sale) => sale.id !== orderId)
    book[code] = person
    const saved = await saveBook(url, key, book)
    if (!saved) return Response.json({ reason: 'Affiliate list could not be saved.' }, { status: 500, headers: cors })
    return Response.json(summary(person), { headers: cors })
  }

  return Response.json({ reason: 'Unknown affiliate action.' }, { status: 400, headers: cors })
})

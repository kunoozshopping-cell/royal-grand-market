const cors = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, content-type, apikey',
  'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
  'Access-Control-Expose-Headers': 'Content-Disposition, Content-Type',
}

const DESK_KEYS = ['rgm-seller-listings', 'rgm-official-assets', 'rgm-free-resources']

type ListingHit = {
  id: string
  title: string
  seller: string
  fileUrl: string
  fileName: string
  price: number
  cover: string
  kind: 'file' | 'video'
}

function json(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), { status, headers: { ...cors, 'content-type': 'application/json' } })
}

function env() {
  return {
    url: Deno.env.get('SUPABASE_URL')?.trim() ?? '',
    anon: Deno.env.get('SUPABASE_ANON_KEY')?.trim() ?? '',
    service: Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')?.trim() ?? '',
  }
}

function restHeaders(key: string) {
  return { apikey: key, Authorization: `Bearer ${key}`, 'Content-Type': 'application/json' }
}

function asText(value: unknown) {
  return typeof value === 'string' ? value.trim() : ''
}

function asPrice(value: unknown) {
  const n = Number(value)
  return Number.isFinite(n) && n > 0 ? n : 0
}

function isVideoName(name: string, url: string, kind: string) {
  const blob = `${name} ${url} ${kind}`.toLowerCase()
  return kind === 'video' || /\.(mp4|mov|webm|m4v)(\?|#|$)/i.test(blob) || blob.includes('faceless') || blob.includes('b-roll')
}

function safeFilePart(value: string) {
  return value.replace(/[^\w.\- ]+/g, '').replace(/\s+/g, '_').slice(0, 48).replace(/^_+|_+$/g, '')
}

function attachmentName(fileName: string, title: string, video: boolean) {
  if (video) {
    const slug = safeFilePart(title || fileName.replace(/\.[^.]+$/, '')) || 'Video'
    return `RGM_${slug}.mp4`
  }
  const base = safeFilePart(fileName || title) || 'RGM_File'
  return base.includes('.') ? base : `${base}.zip`
}

function mimeFor(video: boolean, fileName: string) {
  if (video || /\.mp4$/i.test(fileName)) return 'video/mp4'
  if (/\.mov$/i.test(fileName)) return 'video/quicktime'
  if (/\.zip$/i.test(fileName)) return 'application/zip'
  if (/\.pdf$/i.test(fileName)) return 'application/pdf'
  return 'application/octet-stream'
}

function driveId(url: string) {
  try {
    const parsed = new URL(url)
    const host = parsed.hostname.toLowerCase()
    if (!host.includes('google.com') && !host.includes('googleapis.com') && !host.includes('googleusercontent.com')) return ''
    if (parsed.pathname.includes('/folders/')) return ''
    const fromPath = parsed.pathname.match(/\/(?:file|document|presentation|spreadsheets)\/d\/([^/]+)/)
    if (fromPath?.[1]) return fromPath[1]
    return parsed.searchParams.get('id') || ''
  } catch {
    return ''
  }
}

function sourceUrl(raw: string) {
  const url = raw.trim()
  const id = driveId(url)
  if (id) return `https://drive.google.com/uc?export=download&confirm=t&id=${encodeURIComponent(id)}`
  if (/dropbox\.com/i.test(url)) {
    if (url.includes('dl=0')) return url.replace('dl=0', 'dl=1')
    return url.includes('?') ? `${url}&dl=1` : `${url}?dl=1`
  }
  return url
}

Deno.serve(async (request) => {
  if (request.method === 'OPTIONS') return new Response('ok', { headers: cors })
  const cfg = env()
  if (!cfg.url || !cfg.anon || !cfg.service) return json({ ok: false, message: 'Download service is not connected.' }, 503)

  if (request.method === 'GET') {
    const ticket = new URL(request.url).searchParams.get('ticket')?.trim() || ''
    if (!ticket) return json({ ok: false, message: 'Sign in and claim the file first.' }, 401)
    return streamTicket(cfg.url, cfg.service, ticket)
  }

  if (request.method !== 'POST') return json({ ok: false, message: 'Use POST to claim a file.' }, 405)
  const user = await userFrom(cfg.url, cfg.anon, request)
  if (!user) return json({ ok: false, needAuth: true, message: 'Sign in to download this file.' }, 401)

  const body = (await request.json().catch(() => null)) as Record<string, unknown> | null
  const listingId = asText(body?.listingId || body?.listing_id)
  if (!listingId) return json({ ok: false, message: 'This file is missing.' }, 400)

  const found = await findListing(cfg.url, cfg.service, listingId)
  const fileUrl = found?.fileUrl || asText(body?.fileUrl)
  const title = found?.title || asText(body?.title) || 'RGM file'
  const seller = found?.seller || asText(body?.seller) || 'RGM Official'
  const fileName = found?.fileName || asText(body?.fileName) || title
  const price = found ? found.price : asPrice(body?.price)
  const cover = found?.cover || asText(body?.image)
  const kind = found?.kind || (asText(body?.kind) === 'video' ? 'video' : 'file')
  const video = isVideoName(fileName, fileUrl, kind)
  const mime = mimeFor(video, fileName)
  const filename = attachmentName(fileName, title, video)

  if (!fileUrl.startsWith('https://') && !fileUrl.startsWith('blob:') && !fileUrl.startsWith('rgm-private://')) {
    return json({ ok: false, message: 'This listing has no downloadable file yet.' }, 404)
  }

  const existing = await loadRow(cfg.url, cfg.service, user.id, listingId)
  if (price > 0 && !existing) {
    return json({ ok: false, message: 'Payment is closed. Free files can still be claimed after you sign in.' }, 402)
  }

  const ticket = crypto.randomUUID()
  const expires = new Date(Date.now() + 2 * 60 * 1000).toISOString()
  const row = {
    user_id: user.id,
    listing_id: listingId,
    title,
    seller,
    file_url: fileUrl.startsWith('https://') ? fileUrl : existing?.file_url || null,
    file_name: filename,
    mime_type: mime,
    cover_url: cover || null,
    price,
    kind: video ? 'video' : 'file',
    download_ticket: ticket,
    ticket_expires_at: expires,
    last_download_at: new Date().toISOString(),
    download_count: (existing?.download_count || 0) + 1,
    claimed_at: existing?.claimed_at || new Date().toISOString(),
    buyer_email: (user.email || '').trim().toLowerCase() || null,
  }
  const saved = await upsertRow(cfg.url, cfg.service, row)
  if (!saved) return json({ ok: false, message: 'The library could not save this file. Run the user_downloads SQL in Supabase.' }, 500)

  const stream = `${cfg.url}/functions/v1/claim-download?ticket=${encodeURIComponent(ticket)}`
  return json({ ok: true, ticket, filename, mime, kind: row.kind, stream })
})

async function userFrom(url: string, anon: string, request: Request) {
  const header = request.headers.get('Authorization') || ''
  const token = header.replace(/^Bearer\s+/i, '').trim()
  if (!token || token === anon) return null
  const response = await fetch(`${url}/auth/v1/user`, {
    headers: { apikey: anon, Authorization: `Bearer ${token}` },
  })
  if (!response.ok) return null
  const payload = (await response.json()) as { id?: string; email?: string }
  return payload.id ? { id: payload.id, email: payload.email || '' } : null
}

function payloadRows(payload: unknown): Record<string, unknown>[] {
  if (Array.isArray(payload)) {
    return payload.filter((item): item is Record<string, unknown> => Boolean(item) && typeof item === 'object')
  }
  if (payload && typeof payload === 'object') {
    const resources = (payload as { resources?: unknown }).resources
    if (Array.isArray(resources)) {
      return resources.filter((item): item is Record<string, unknown> => Boolean(item) && typeof item === 'object')
    }
  }
  return []
}

async function findListing(url: string, key: string, listingId: string): Promise<ListingHit | null> {
  for (const deskKey of DESK_KEYS) {
    const response = await fetch(`${url}/rest/v1/desk_documents?key=eq.${encodeURIComponent(deskKey)}&select=payload`, {
      headers: restHeaders(key),
    })
    if (!response.ok) continue
    const rows = (await response.json()) as { payload?: unknown }[]
    const list = payloadRows(rows[0]?.payload)
    const found = list.find((item) => asText(item.id) === listingId)
    if (!found) continue
    const files = asText(found.files)
    const fileUrl = asText(found.fileUrl) || (/^https:\/\//i.test(files) ? files : '')
    const fileName = asText(found.fileName) || asText(found.files) || asText(found.title)
    const category = asText(found.category) || asText(found.market)
    const freeShelf = deskKey === 'rgm-free-resources'
    return {
      id: listingId,
      title: asText(found.title) || 'RGM file',
      seller: asText(found.seller) || (freeShelf ? 'RGM Free Library' : 'RGM Official'),
      fileUrl,
      fileName,
      price: freeShelf ? 0 : asPrice(found.price),
      cover: asText(found.image) || (Array.isArray(found.thumbs) ? asText(found.thumbs[0]) : '') || asText(found.thumbnailUrl),
      kind: isVideoName(fileName, fileUrl, category) ? 'video' : 'file',
    }
  }
  return null
}

async function loadRow(url: string, key: string, userId: string, listingId: string) {
  const response = await fetch(
    `${url}/rest/v1/user_downloads?user_id=eq.${userId}&listing_id=eq.${encodeURIComponent(listingId)}&select=*`,
    { headers: restHeaders(key) },
  )
  if (!response.ok) return null
  const rows = (await response.json()) as { download_count?: number; claimed_at?: string; file_url?: string }[]
  return rows[0] || null
}

async function upsertRow(url: string, key: string, row: Record<string, unknown>) {
  const write = (body: Record<string, unknown>) =>
    fetch(`${url}/rest/v1/user_downloads?on_conflict=user_id,listing_id`, {
      method: 'POST',
      headers: { ...restHeaders(key), Prefer: 'resolution=merge-duplicates,return=minimal' },
      body: JSON.stringify(body),
    })
  const response = await write(row)
  if (response.ok) return true
  if (!('buyer_email' in row)) return false
  const { buyer_email: _email, ...rest } = row
  const retry = await write(rest)
  return retry.ok
}

async function streamTicket(url: string, key: string, ticket: string) {
  const response = await fetch(
    `${url}/rest/v1/user_downloads?download_ticket=eq.${encodeURIComponent(ticket)}&select=*`,
    { headers: restHeaders(key) },
  )
  if (!response.ok) return json({ ok: false, message: 'This download ticket is not valid.' }, 401)
  const rows = (await response.json()) as {
    id: string
    file_url?: string
    file_name?: string
    mime_type?: string
    ticket_expires_at?: string
  }[]
  const row = rows[0]
  if (!row?.file_url) return json({ ok: false, message: 'This download ticket is not valid.' }, 401)
  if (row.ticket_expires_at && new Date(row.ticket_expires_at).getTime() < Date.now()) {
    return json({ ok: false, message: 'This download link expired. Tap Download again.' }, 401)
  }

  const filename = row.file_name || 'RGM_Video.mp4'
  const mime = row.mime_type || mimeFor(/\.mp4$/i.test(filename), filename)
  const source = await fetchFile(row.file_url, { url, service: key })
  if (!source.ok || !source.body) return json({ ok: false, message: 'The file could not be opened for download.' }, 502)

  await fetch(`${url}/rest/v1/user_downloads?id=eq.${row.id}`, {
    method: 'PATCH',
    headers: restHeaders(key),
    body: JSON.stringify({ download_ticket: null, ticket_expires_at: null }),
  }).catch(() => undefined)

  return new Response(source.body, {
    status: 200,
    headers: {
      ...cors,
      'Content-Type': mime,
      'Content-Disposition': `attachment; filename="${filename}"; filename*=UTF-8''${encodeURIComponent(filename)}`,
      'Cache-Control': 'no-store',
    },
  })
}

async function fetchPrivateObject(url: string, service: string, objectPath: string) {
  const clean = objectPath.replace(/^\/+/, '')
  if (!clean) return new Response(null, { status: 404 })
  const encoded = clean.split('/').map((part) => encodeURIComponent(part)).join('/')
  // Service role can read private objects directly (no public URL).
  return fetch(`${url.replace(/\/$/, '')}/storage/v1/object/rgm-private/${encoded}`, {
    headers: { apikey: service, Authorization: `Bearer ${service}` },
  })
}

async function fetchFile(raw: string, cfg?: { url: string; service: string }) {
  if (raw.startsWith('rgm-private://') && cfg?.url && cfg.service) {
    return fetchPrivateObject(cfg.url, cfg.service, raw.slice('rgm-private://'.length))
  }
  const href = sourceUrl(raw)
  const first = await fetch(href, { redirect: 'follow' })
  const type = (first.headers.get('content-type') || '').toLowerCase()
  if (!type.includes('text/html')) return first
  const html = await first.text()
  const confirm = html.match(/confirm=([0-9A-Za-z_-]+)/)?.[1]
  const id = driveId(raw) || href.match(/id=([^&]+)/)?.[1]
  if (!confirm || !id) return new Response(null, { status: 502 })
  return fetch(`https://drive.google.com/uc?export=download&confirm=${encodeURIComponent(confirm)}&id=${encodeURIComponent(id)}`, {
    redirect: 'follow',
  })
}

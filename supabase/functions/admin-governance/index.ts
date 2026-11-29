Deno.serve(async (request) => {
  if (request.method !== 'POST') return new Response('Method not allowed', { status: 405 })

  const url = Deno.env.get('SUPABASE_URL')
  const anon = Deno.env.get('SUPABASE_ANON_KEY')
  const service = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')
  const header = request.headers.get('Authorization') ?? ''
  if (!url || !anon || !service || !header.startsWith('Bearer ')) {
    return Response.json({ ok: false, reason: 'Admin desk is not connected.' }, { status: 503 })
  }

  const who = await fetch(`${url}/auth/v1/user`, {
    headers: { Authorization: header, apikey: anon },
  })
  if (!who.ok) return Response.json({ ok: false, reason: 'Sign in required.' }, { status: 401 })
  const user = (await who.json()) as { id?: string }
  if (!user.id) return Response.json({ ok: false, reason: 'Sign in required.' }, { status: 401 })

  const member = await fetch(`${url}/rest/v1/admins?user_id=eq.${user.id}&select=user_id`, {
    headers: { Authorization: `Bearer ${service}`, apikey: service },
  })
  const rows = (await member.json()) as { user_id?: string }[]
  if (!member.ok || !Array.isArray(rows) || rows.length === 0) {
    const legacy = await fetch(`${url}/rest/v1/admin_users?user_id=eq.${user.id}&select=user_id`, {
      headers: { Authorization: `Bearer ${service}`, apikey: service },
    })
    const legacyRows = (await legacy.json()) as { user_id?: string }[]
    if (!legacy.ok || !Array.isArray(legacyRows) || legacyRows.length === 0) {
      return Response.json({ ok: false, reason: 'This account is not an RGM admin.' }, { status: 403 })
    }
  }

  const body = (await request.json()) as {
    table?: string
    id?: string
    values?: Record<string, string | number | boolean | null>
  }
  const allowed = new Set(['shops', 'channels', 'video_cases', 'abuse_reports', 'official_assets', 'home_banners'])
  if (!body.table || !allowed.has(body.table) || !body.id || !body.values) {
    return Response.json({ ok: false, reason: 'That admin action is not available.' }, { status: 400 })
  }

  const saved = await fetch(`${url}/rest/v1/${body.table}?id=eq.${encodeURIComponent(body.id)}`, {
    method: 'PATCH',
    headers: {
      Authorization: `Bearer ${service}`,
      apikey: service,
      'Content-Type': 'application/json',
      Prefer: 'return=minimal',
    },
    body: JSON.stringify(body.values),
  })
  if (!saved.ok) return Response.json({ ok: false, reason: 'The row was not updated.' }, { status: 502 })
  return Response.json({ ok: true })
})

const cors = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, content-type, apikey',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
}

const LOCK_MESSAGE = 'Too many failed attempts. Your account security is locked. Please try again after 12 hours or use Email OTP.'
const IDLE_MESSAGE = 'This session has been inactive for 2 months. Sign in again.'
const LOCK_MS = 12 * 60 * 60 * 1000
const IDLE_MS = 60 * 24 * 60 * 60 * 1000
type SecurityRow = { failed_login_attempts: number; lockout_until: string | null; last_active_at?: string | null }

async function isDeskAdmin(url: string, service: string, userId: string) {
  if (!userId) return false
  const member = await fetch(`${url}/rest/v1/admins?user_id=eq.${encodeURIComponent(userId)}&select=user_id`, {
    headers: { Authorization: `Bearer ${service}`, apikey: service },
  })
  const rows = (await member.json().catch(() => [])) as { user_id?: string }[]
  return member.ok && Array.isArray(rows) && rows.length > 0
}

function json(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), { status, headers: { ...cors, 'content-type': 'application/json' } })
}

function emailOf(value: unknown) {
  return typeof value === 'string' ? value.trim().toLowerCase() : ''
}

function passwordAccepted(password: string) {
  return password.length >= 8 && /[A-Za-z]/.test(password) && /\d/.test(password)
}

function lockedUntil(row: SecurityRow | null) {
  if (!row?.lockout_until) return false
  return new Date(row.lockout_until).getTime() > Date.now()
}

Deno.serve(async (request) => {
  if (request.method === 'OPTIONS') return new Response('ok', { headers: cors })
  if (request.method !== 'POST') return json({ ok: false }, 405)

  const url = Deno.env.get('SUPABASE_URL')?.trim() ?? ''
  const anon = Deno.env.get('SUPABASE_ANON_KEY')?.trim() ?? ''
  const service = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')?.trim() ?? ''
  if (!url || !anon || !service) return json({ ok: false, message: 'Email security is not connected yet.' }, 503)

  const body = (await request.json().catch(() => null)) as Record<string, unknown> | null
  if (!body) return json({ ok: false, message: 'Try again.' }, 400)
  if (isAccessHook(body)) return accessHook(url, service, body)

  const action = typeof body.action === 'string' ? body.action : ''
  if (action === 'set-password') return setPassword(url, anon, service, request, body)
  if (action === 'touch') return touchSession(url, anon, service, request)
  if (action === 'seller-otp') return sellerOtp(url, anon, service, request)
  const email = emailOf(body.email)
  if (!email.includes('@') || !email.includes('.')) return json({ ok: false, message: 'Enter a valid email.' }, 400)

  if (action === 'signup') return signup(url, anon, service, email, body)
  if (action === 'login') return passwordLogin(url, anon, service, email, body)
  if (action === 'otp') return sendOtp(url, anon, service, email)
  if (action === 'verify') return verifyOtp(url, anon, service, email, body)
  if (action === 'recover') return recover(url, anon, service, email)
  return json({ ok: false, message: 'That security action is not available.' }, 400)
})

function isAccessHook(body: Record<string, unknown>) {
  return typeof body.user_id === 'string' && body.claims !== null && typeof body.claims === 'object' && !('action' in body)
}

async function accessHook(url: string, service: string, body: Record<string, unknown>) {
  const claims = body.claims as Record<string, unknown>
  const email = emailOf(claims.email)
  const userId = typeof claims.sub === 'string' ? claims.sub : typeof body.user_id === 'string' ? body.user_id : ''
  const deskAdmin = await isDeskAdmin(url, service, userId)
  const methods = authMethods(claims)
  const verified = claims.email_verified !== false
  // OTP / magic-link sessions must be allowed through — that is how the email gets confirmed.
  const otpFlow = methods.some((method) => /otp|magiclink|email/i.test(method))
  if (!verified && !deskAdmin && !otpFlow) {
    return json({ error: { http_code: 403, message: 'Confirm the 6-digit email code before this account can open.' } }, 403)
  }
  if (email && !deskAdmin && (methods.includes('password') || methods.includes('recovery'))) {
    const row = await readSecurity(url, service, email)
    if (lockedUntil(row)) return json({ error: { http_code: 403, message: LOCK_MESSAGE } }, 403)
  }
  return json({ claims })
}

function authMethods(claims: Record<string, unknown>) {
  if (!Array.isArray(claims.amr)) return []
  return claims.amr.flatMap((item) => {
    if (!item || typeof item !== 'object' || !('method' in item)) return []
    return [String((item as { method: unknown }).method)]
  })
}

async function signup(url: string, anon: string, service: string, email: string, body: Record<string, unknown>) {
  const password = typeof body.password === 'string' ? body.password : ''
  const name = typeof body.name === 'string' ? body.name.trim().slice(0, 80) : ''
  if (name.length < 2) return json({ ok: false, message: 'Add your name.' }, 400)
  if (!passwordAccepted(password)) return json({ ok: false, message: 'Use at least 8 characters, with a letter and a number.' }, 400)
  const row = await clearExpired(url, service, email)
  if (lockedUntil(row)) return json({ ok: false, locked: true, message: LOCK_MESSAGE })
  const existing = await accountState(url, service, email)
  if (existing === undefined) return json({ ok: false, message: 'Email security is not connected yet. Run the auth SQL in Supabase.' }, 503)
  if (existing) return json({ ok: false, message: 'This email already has an account. Sign in.' }, 400)

  const created = await fetch(`${url}/auth/v1/admin/users`, {
    method: 'POST',
    headers: serviceHeaders(service),
    body: JSON.stringify({ email, password, email_confirm: false, user_metadata: { name } }),
  })
  if (!created.ok) {
    const payload = (await created.json().catch(() => ({}))) as { msg?: string; message?: string; error_description?: string }
    const detail = `${payload.msg || ''} ${payload.message || ''} ${payload.error_description || ''}`.trim()
    if (/already|registered|exists|duplicate/i.test(detail)) {
      return json({ ok: false, message: 'This email already has an account. Sign in.' }, 400)
    }
    return json({ ok: false, message: detail || 'The account was not created. Try again.' }, 400)
  }
  const sent = await sendCode(url, anon, email)
  if (!sent.ok) return json({ ok: false, message: sent.message || 'The email code was not sent.' }, 502)
  return json({ ok: true, otp: true, message: 'Enter the 6-digit code from your email (check Spam / Junk).' })
}

async function passwordLogin(url: string, anon: string, service: string, email: string, body: Record<string, unknown>) {
  const password = typeof body.password === 'string' ? body.password : ''
  const row = await clearExpired(url, service, email)
  if (lockedUntil(row)) return json({ ok: false, locked: true, message: LOCK_MESSAGE })
  const account = await accountState(url, service, email)
  if (account === undefined) return json({ ok: false, message: 'Email security is not connected yet. Run the auth SQL in Supabase.' }, 503)
  if (!account) return json({ ok: false, missing: true, message: 'That email or password does not match this account.' })
  if (!account.email_confirmed_at) {
    const pending = await sendCode(url, anon, email)
    if (!pending.ok) return json({ ok: false, message: pending.message || 'The email code was not sent.' }, 502)
    return json({ ok: true, otp: true, message: 'Enter the 6-digit code from your email (check Spam / Junk).' })
  }

  const token = await fetch(`${url}/auth/v1/token?grant_type=password`, {
    method: 'POST',
    headers: { 'content-type': 'application/json', apikey: anon, Authorization: `Bearer ${anon}` },
    body: JSON.stringify({ email, password }),
  })
  const payload = (await token.json().catch(() => ({}))) as { access_token?: string; error_description?: string; msg?: string }
  if (!token.ok || !payload.access_token) {
    const reason = `${payload.error_description ?? ''} ${payload.msg ?? ''}`
    if (/not confirmed/i.test(reason)) {
      const pending = await sendCode(url, anon, email)
      if (!pending.ok) return json({ ok: false, message: pending.message || 'The email code was not sent.' }, 502)
      return json({ ok: true, otp: true, message: 'Enter the 6-digit code from your email (check Spam / Junk).' })
    }
    return registerFailure(url, service, email, row)
  }
  await fetch(`${url}/auth/v1/logout`, {
    method: 'POST',
    headers: { 'content-type': 'application/json', apikey: anon, Authorization: `Bearer ${payload.access_token}` },
  })
  const sent = await sendCode(url, anon, email)
  if (!sent.ok) return json({ ok: false, message: sent.message || 'The password matched, but the email code was not sent.' }, 502)
  return json({ ok: true, otp: true, checked: true, message: 'Enter the 6-digit code from your email (check Spam / Junk).' })
}

async function sendOtp(url: string, anon: string, service: string, email: string) {
  const account = await accountState(url, service, email)
  if (account === undefined) return json({ ok: false, message: 'Email security is not connected yet. Run the auth SQL in Supabase.' }, 503)
  if (!account) return json({ ok: false, message: 'Create an account before using the email code.' }, 400)
  const sent = await sendCode(url, anon, email)
  if (!sent.ok) return json({ ok: false, message: sent.message || 'The email code was not sent.' }, 502)
  return json({ ok: true, otp: true, message: 'Enter the 6-digit code from your email (check Spam / Junk).' })
}

async function recover(url: string, anon: string, service: string, email: string) {
  const row = await clearExpired(url, service, email)
  if (lockedUntil(row)) return json({ ok: false, locked: true, message: LOCK_MESSAGE })
  const account = await accountState(url, service, email)
  if (account === undefined) return json({ ok: false, message: 'Email security is not connected yet. Run the auth SQL in Supabase.' }, 503)
  if (!account) return json({ ok: false, message: 'Use the email on this account.' }, 400)
  const sent = await sendCode(url, anon, email)
  if (!sent.ok) return json({ ok: false, message: sent.message || 'The email code was not sent.' }, 502)
  return json({ ok: true, otp: true, message: 'Enter the 6-digit code from your email (check Spam / Junk).' })
}

async function verifyOtp(url: string, anon: string, service: string, email: string, body: Record<string, unknown>) {
  const token = typeof body.token === 'string' ? body.token.trim() : ''
  if (!/^\d{6}$/.test(token)) return json({ ok: false, message: 'Enter the 6-digit code.' }, 400)
  let verified: { access_token?: string; refresh_token?: string; user?: { user_metadata?: { name?: string } } } | null = null
  for (const type of ['email', 'signup', 'magiclink']) {
    const response = await fetch(`${url}/auth/v1/verify`, {
      method: 'POST',
      headers: { 'content-type': 'application/json', apikey: anon, Authorization: `Bearer ${anon}` },
      body: JSON.stringify({ email, token, type }),
    })
    if (!response.ok) continue
    verified = (await response.json()) as { access_token?: string; refresh_token?: string; user?: { user_metadata?: { name?: string } } }
    if (verified.access_token && verified.refresh_token) break
  }
  if (!verified?.access_token || !verified.refresh_token) return json({ ok: false, message: 'That code is not valid. Ask for a new one.' }, 400)
  const row = await readSecurity(url, service, email)
  if (!lockedUntil(row)) await writeSecurity(url, service, email, 0, null)
  await writeActivity(url, service, email, new Date().toISOString())
  const name = verified.user?.user_metadata?.name?.trim() || ''
  return json({
    ok: true,
    accessToken: verified.access_token,
    refreshToken: verified.refresh_token,
    name,
    message: 'Email code confirmed.',
  })
}

async function setPassword(url: string, anon: string, service: string, request: Request, body: Record<string, unknown>) {
  const user = await userFromToken(url, anon, service, request)
  if (!user) return json({ ok: false, message: 'Sign in with the email code before changing the password.' }, 401)
  const email = user.email
  const row = await clearExpired(url, service, email)
  if (lockedUntil(row)) return json({ ok: false, locked: true, message: LOCK_MESSAGE })
  const password = typeof body.password === 'string' ? body.password : ''
  if (!passwordAccepted(password)) return json({ ok: false, message: 'Use at least 8 characters, with a letter and a number.' }, 400)
  const saved = await fetch(`${url}/auth/v1/admin/users/${user.id}`, {
    method: 'PUT',
    headers: serviceHeaders(service),
    body: JSON.stringify({ password }),
  })
  if (!saved.ok) return json({ ok: false, message: 'The password was not changed.' }, 400)
  await writeSecurity(url, service, email, 0, null)
  return json({ ok: true, message: 'Password updated.' })
}

async function touchSession(url: string, anon: string, service: string, request: Request) {
  const user = await userFromToken(url, anon, service, request)
  if (!user) return json({ ok: false, message: 'Sign in with the email code.' }, 401)
  const row = await readSecurity(url, service, user.email)
  const seen = row?.last_active_at ? new Date(row.last_active_at).getTime() : 0
  if (seen && Date.now() - seen > IDLE_MS) return json({ ok: false, idle: true, message: IDLE_MESSAGE })
  await writeActivity(url, service, user.email, new Date().toISOString())
  return json({ ok: true })
}

async function sellerOtp(url: string, anon: string, service: string, request: Request) {
  const user = await userFromToken(url, anon, service, request)
  if (!user) return json({ ok: false, message: 'Sign in with the email code before opening the seller dashboard.' }, 401)
  const account = await accountState(url, service, user.email)
  if (account === undefined) return json({ ok: false, message: 'Email security is not connected yet. Run the auth SQL in Supabase.' }, 503)
  if (!account) return json({ ok: false, message: 'Create an account before opening the seller dashboard.' }, 400)
  const sent = await sendCode(url, anon, user.email)
  if (!sent.ok) return json({ ok: false, message: sent.message || 'The email code was not sent.' }, 502)
  return json({
    ok: true,
    otp: true,
    message: 'Enter the 6-digit code from your email (check Spam / Junk). The seller dashboard asks for a new code every time.',
  })
}

async function userFromToken(url: string, anon: string, service: string, request: Request) {
  const header = request.headers.get('Authorization') ?? ''
  const token = header.startsWith('Bearer ') ? header.slice(7) : ''
  if (!token || token === anon || token === service) return null
  const who = await fetch(`${url}/auth/v1/user`, { headers: { Authorization: `Bearer ${token}`, apikey: anon } })
  const user = (await who.json().catch(() => ({}))) as { id?: string; email?: string }
  if (!who.ok || !user.id || !user.email) return null
  return { id: user.id, email: emailOf(user.email) }
}

async function registerFailure(url: string, service: string, email: string, row: SecurityRow | null) {
  const attempts = (row?.failed_login_attempts ?? 0) + 1
  if (attempts >= 3) {
    await writeSecurity(url, service, email, 3, new Date(Date.now() + LOCK_MS).toISOString())
    return json({ ok: false, locked: true, message: LOCK_MESSAGE })
  }
  await writeSecurity(url, service, email, attempts, null)
  return json({ ok: false, message: 'That email or password does not match this account.' })
}

async function clearExpired(url: string, service: string, email: string) {
  const row = await readSecurity(url, service, email)
  if (!row?.lockout_until || lockedUntil(row)) return row
  await writeSecurity(url, service, email, 0, null)
  return { failed_login_attempts: 0, lockout_until: null }
}

async function writeActivity(url: string, service: string, email: string, at: string) {
  await fetch(`${url}/rest/v1/user_security?on_conflict=email`, {
    method: 'POST',
    headers: { ...serviceHeaders(service), Prefer: 'resolution=merge-duplicates,return=minimal' },
    body: JSON.stringify({ email, last_active_at: at, updated_at: at }),
  })
}

async function readSecurity(url: string, service: string, email: string) {
  const response = await fetch(`${url}/rest/v1/user_security?email=eq.${encodeURIComponent(email)}&select=failed_login_attempts,lockout_until,last_active_at`, {
    headers: { apikey: service, Authorization: `Bearer ${service}` },
  })
  if (!response.ok) return null
  const rows = (await response.json()) as SecurityRow[]
  return Array.isArray(rows) ? rows[0] ?? null : null
}

async function writeSecurity(url: string, service: string, email: string, attempts: number, lockout: string | null) {
  await fetch(`${url}/rest/v1/user_security?on_conflict=email`, {
    method: 'POST',
    headers: {
      ...serviceHeaders(service),
      Prefer: 'resolution=merge-duplicates,return=minimal',
    },
    body: JSON.stringify({ email, failed_login_attempts: attempts, lockout_until: lockout, updated_at: new Date().toISOString() }),
  })
}

async function accountState(url: string, service: string, email: string) {
  const response = await fetch(`${url}/rest/v1/rpc/rgm_auth_account`, {
    method: 'POST',
    headers: serviceHeaders(service),
    body: JSON.stringify({ target: email }),
  })
  if (!response.ok) return undefined
  const rows = (await response.json()) as { user_id?: string; email_confirmed_at?: string | null }[]
  const row = Array.isArray(rows) ? rows[0] : undefined
  if (!row?.user_id) return null
  return { email_confirmed_at: row.email_confirmed_at ?? null }
}

const SITE_ORIGIN = (Deno.env.get('RGM_SITE_URL') || 'https://royalgrandmarket.com').replace(/\/$/, '')

async function sendCode(url: string, anon: string, email: string) {
  const response = await fetch(`${url}/auth/v1/otp`, {
    method: 'POST',
    headers: { 'content-type': 'application/json', apikey: anon, Authorization: `Bearer ${anon}` },
    body: JSON.stringify({
      email,
      create_user: false,
      // Always the live site — never localhost — so confirmation emails open on RGM.
      redirect_to: SITE_ORIGIN,
    }),
  })
  if (response.ok) return { ok: true as const, message: '' }
  const payload = (await response.json().catch(() => ({}))) as {
    error?: string
    error_description?: string
    msg?: string
    message?: string
  }
  const detail = `${payload.error_description || ''} ${payload.msg || ''} ${payload.message || ''} ${payload.error || ''}`.trim()
  if (/rate limit|over_email_send_rate_limit/i.test(detail)) {
    return { ok: false as const, message: 'Too many email codes were requested. Wait about a minute, then try again.' }
  }
  return { ok: false as const, message: detail || 'The email code was not sent.' }
}

function serviceHeaders(service: string) {
  return { 'content-type': 'application/json', apikey: service, Authorization: `Bearer ${service}` }
}

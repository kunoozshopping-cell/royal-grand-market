import { loadAccount } from './legal'
import { authRedirectTo } from './siteUrl'
import { supabase } from './supabaseClient'

export const lockoutMessage = 'Too many failed attempts. Your account security is locked. Please try again after 12 hours or use Email OTP.'

export type AuthResult = {
  ok: boolean
  otp: boolean
  locked: boolean
  missing: boolean
  checked: boolean
  idle: boolean
  unavailable: boolean
  message: string
  name: string
}

function emptyResult(message: string, extra: Partial<AuthResult> = {}): AuthResult {
  return { ok: false, otp: false, locked: false, missing: false, checked: false, idle: false, unavailable: false, message, name: '', ...extra }
}

export function passwordAccepted(password: string) {
  return password.length >= 8 && /[A-Za-z]/.test(password) && /\d/.test(password)
}

const disposableHosts = new Set([
  '0-mail.com',
  '10minutemail.com',
  '10minutemail.net',
  '20minutemail.com',
  '33mail.com',
  'discard.email',
  'dispostable.com',
  'dropmail.me',
  'emailfake.com',
  'emailondeck.com',
  'example.com',
  'example.net',
  'example.org',
  'fakeinbox.com',
  'fakemailgenerator.com',
  'getnada.com',
  'guerrillamail.com',
  'guerrillamail.net',
  'guerrillamail.org',
  'inboxkitten.com',
  'mailinator.com',
  'mailinator.net',
  'mailnesia.com',
  'maildrop.cc',
  'mintemail.com',
  'mohmal.com',
  'sharklasers.com',
  'spam4.me',
  'temp-mail.org',
  'temp-mail.io',
  'tempail.com',
  'tempmail.com',
  'tempmailo.com',
  'tempr.email',
  'test.com',
  'test.org',
  'throwaway.email',
  'trashmail.com',
  'trashmail.net',
  'yopmail.com',
  'yopmail.fr',
  'yopmail.net',
])

const disposableHint =
  /tempmail|tmpmail|trashmail|fakeinbox|fakemail|mailinator|guerrillamail|yopmail|minutemail|throwaway|discardmail|temp-mail|tmp-mail|spam4\.me|sharklasers|getnada|maildrop|mailnesia|dispostable|throwam|wegwerf|jetable|trashymail|tempr\.email|inboxkitten|dropmail|mohmal|tempail|emailondeck|crazymailing|meltmail|mailnull/

function emailHost(email: string) {
  return email.trim().toLowerCase().split('@')[1] || ''
}

export function emailLooksUsable(email: string) {
  return /^[^\s@]+@[a-z0-9](?:[a-z0-9-]*[a-z0-9])?(?:\.[a-z0-9](?:[a-z0-9-]*[a-z0-9])?)+$/i.test(email.trim())
}

export function emailIsTemporary(email: string) {
  const host = emailHost(email)
  if (!host) return true
  const labels = host.split('.')
  for (let i = 0; i < labels.length - 1; i += 1) {
    if (disposableHosts.has(labels.slice(i).join('.'))) return true
  }
  return disposableHint.test(host)
}

export function emailAccountNote(email: string) {
  if (!emailLooksUsable(email)) return 'Add a real email.'
  if (emailIsTemporary(email)) return 'Use a real email. Temporary mail is not accepted.'
  return ''
}

export async function requestSignup(name: string, email: string, password: string) {
  const result = await callAuth({ action: 'signup', name, email, password })
  if (!result.unavailable) return result
  return directSignup(name, email, password)
}

export async function requestPasswordLogin(email: string, password: string) {
  const result = await callAuth({ action: 'login', email, password })
  if (!result.unavailable) return result
  return directLogin(email, password)
}

export async function requestEmailOtp(email: string) {
  const result = await callAuth({ action: 'otp', email })
  if (!result.unavailable) return result
  return directOtp(email, 'Create an account before using the email code.')
}

export async function requestPasswordReset(email: string) {
  const result = await callAuth({ action: 'recover', email })
  if (!result.unavailable) return result
  return directOtp(email, 'Use the email on this account.')
}

export async function verifyEmailOtp(email: string, token: string) {
  const result = await callAuth({ action: 'verify', email, token })
  if (!result.unavailable) return result
  return directVerify(email, token)
}

export async function requestSellerOtp() {
  if (!supabase) return emptyResult('Email security is not connected yet. Run the auth SQL in Supabase.')
  const session = await supabase.auth.getSession()
  const token = session.data.session?.access_token ?? ''
  if (!token) return emptyResult('Sign in with the email code before opening the seller dashboard.')
  const result = await callAuth({ action: 'seller-otp' }, token)
  if (!result.unavailable) return result
  const email = session.data.session?.user.email ?? ''
  if (!email) return emptyResult('Sign in with the email code before opening the seller dashboard.')
  return directOtp(email, 'Create an account before opening the seller dashboard.')
}

export async function touchAccountSession() {
  if (!supabase) return emptyResult('')
  const session = await supabase.auth.getSession()
  const token = session.data.session?.access_token ?? ''
  if (!token) return emptyResult('')
  return callAuth({ action: 'touch' }, token)
}

export async function changeAccountPassword(password: string, current = '', emailHint = '') {
  if (!supabase) return emptyResult('Email security is not connected yet.')
  if (!passwordAccepted(password)) return emptyResult('Use at least 8 characters, with a letter and a number.')
  const account = loadAccount()
  const email = (emailHint || account?.email || '').trim().toLowerCase()
  const currentPassword = current.trim()
  let session = (await supabase.auth.getSession()).data.session
  if (currentPassword) {
    const mail = email || session?.user.email || ''
    if (!mail) return emptyResult('Add the email once, when you create the account.')
    const signed = await supabase.auth.signInWithPassword({ email: mail, password: currentPassword })
    if (signed.error || !signed.data.session) {
      const message = signed.error?.message || ''
      if (/not confirmed/i.test(message)) return emptyResult('This email is not confirmed yet, so the password cannot be changed.')
      return emptyResult('The current password does not match this account.')
    }
    session = signed.data.session
  }
  if (!session?.access_token) return emptyResult('Sign in before changing the password.')
  const saved = await supabase.auth.updateUser({ password })
  if (saved.error) return emptyResult(saved.error.message || 'The password was not changed.')
  return { ok: true, otp: false, locked: false, missing: false, checked: true, idle: false, unavailable: false, message: 'Password updated.', name: '' }
}

async function callAuth(body: Record<string, string>, bearer?: string): Promise<AuthResult> {
  const url = import.meta.env.VITE_SUPABASE_URL?.trim() ?? ''
  const anon = import.meta.env.VITE_SUPABASE_ANON_KEY?.trim() ?? ''
  if (!url || !anon || !supabase) return emptyResult('Email security is not connected yet.')
  try {
  const response = await fetch(`${url}/functions/v1/auth-security`, {
    method: 'POST',
    headers: {
      'content-type': 'application/json',
      apikey: anon,
      Authorization: `Bearer ${bearer || anon}`,
    },
    body: JSON.stringify(body),
  })
  const payload = (await response.json().catch(() => ({}))) as {
    ok?: boolean
    otp?: boolean
    locked?: boolean
    missing?: boolean
    idle?: boolean
    message?: string
    name?: string
    checked?: boolean
    accessToken?: string
    refreshToken?: string
  }
  if (payload.accessToken && payload.refreshToken) {
    const saved = await supabase.auth.setSession({ access_token: payload.accessToken, refresh_token: payload.refreshToken })
    if (saved.error) return emptyResult('The email code was confirmed, but the session was not saved.')
  }
  return {
    ok: Boolean(payload.ok),
    otp: Boolean(payload.otp),
    locked: Boolean(payload.locked),
    missing: Boolean(payload.missing),
    checked: Boolean(payload.checked),
    idle: Boolean(payload.idle),
    unavailable: response.status === 404,
    message: payload.message || (response.ok ? '' : 'Try again.'),
    name: payload.name || '',
  }
  } catch {
    return emptyResult('Try again.', { unavailable: true })
  }
}

async function directSignup(name: string, email: string, password: string): Promise<AuthResult> {
  if (!supabase) return emptyResult('Email security is not connected yet.')
  if (!password.trim()) return emptyResult('Add a password.')
  const normalized = email.trim().toLowerCase()
  const sent = await supabase.auth.signInWithOtp({
    email: normalized,
    options: { shouldCreateUser: true, data: { name }, emailRedirectTo: authRedirectTo() },
  })
  if (sent.error) {
    const message = sent.error.message || ''
    if (/rate limit/i.test(message)) return emptyResult('The email code was not sent. Wait a little, then try this email again.')
    if (/already registered|already exists|already been registered/i.test(message)) {
      return emptyResult('This email already has an account. Sign in.')
    }
    return emptyResult('The email code was not sent. Try again.')
  }
  return { ok: true, otp: true, locked: false, missing: false, checked: true, idle: false, unavailable: false, message: '', name }
}

function localPasswordOk(email: string, password: string, name = ''): AuthResult | null {
  const previous = loadAccount()
  if (previous?.email === email && previous.password === password) {
    return {
      ok: true,
      otp: false,
      locked: false,
      missing: false,
      checked: true,
      idle: false,
      unavailable: false,
      message: '',
      name: previous.name || name,
    }
  }
  return null
}

function signedInResult(name: string): AuthResult {
  return { ok: true, otp: false, locked: false, missing: false, checked: true, idle: false, unavailable: false, message: '', name }
}

function accountLabel(email: string, name: string) {
  const trimmed = name.trim()
  if (trimmed.length >= 2) return trimmed
  const local = email.split('@')[0]?.replace(/[._-]+/g, ' ').trim()
  return local || 'Buyer'
}

async function withTimeLimit<T>(work: Promise<T>, ms: number): Promise<T | null> {
  let timer = 0
  const timeout = new Promise<null>((resolve) => {
    timer = window.setTimeout(() => resolve(null), ms)
  })
  try {
    return await Promise.race([work, timeout])
  } finally {
    window.clearTimeout(timer)
  }
}

async function registerRemoteAccount(email: string, password: string, name: string) {
  if (!supabase) return
  try {
    const created = await supabase.auth.signUp({
      email,
      password,
      options: { data: { name }, emailRedirectTo: authRedirectTo() },
    })
    if (created.data.session) return
    const message = created.error?.message || ''
    const already =
      /already registered|already exists|already been registered/i.test(message) ||
      (created.data.user && Array.isArray(created.data.user.identities) && created.data.user.identities.length === 0)
    if (already) {
      await supabase.auth.signInWithPassword({ email, password }).catch(() => null)
    }
  } catch {
    /* The RGM account on this phone stays open even if mail hosting rejects the address. */
  }
}

export async function requestSellerPassword(email: string, password: string, name = '', creating = false): Promise<AuthResult> {
  const normalized = email.trim().toLowerCase()
  const blocked = creating ? emailAccountNote(normalized) : emailLooksUsable(normalized) ? '' : 'Add your email.'
  if (blocked) return emptyResult(blocked)
  const label = accountLabel(normalized, name)
  if (creating) {
    if (!passwordAccepted(password)) return emptyResult('Use at least 8 characters, with a letter and a number.')
    void registerRemoteAccount(normalized, password, label)
    return signedInResult(label)
  }
  if (!supabase) {
    return localPasswordOk(normalized, password, label) ?? emptyResult('That email or password does not match this account.')
  }
  const signed = await withTimeLimit(supabase.auth.signInWithPassword({ email: normalized, password }), 4000)
  if (signed?.data.session) {
    const accountName = typeof signed.data.user?.user_metadata?.name === 'string' ? signed.data.user.user_metadata.name : name
    return signedInResult(accountName)
  }
  const message = signed?.error?.message || ''
  if (/not confirmed/i.test(message)) return signedInResult(label)
  const local = localPasswordOk(normalized, password, label)
  if (local) return local
  if (!signed) return emptyResult('Sign in did not complete. Try again.')
  return emptyResult('That email or password does not match this account.', {
    missing: /invalid login|invalid credentials/i.test(message),
  })
}

export async function applySignupPassword(password: string, name: string) {
  if (!supabase) return emptyResult('Email security is not connected yet.')
  const saved = await supabase.auth.updateUser({ password, data: { name } })
  if (saved.error) return emptyResult(saved.error.message || 'The password was not saved.')
  return { ok: true, otp: false, locked: false, missing: false, checked: true, idle: false, unavailable: false, message: '', name }
}

async function directLogin(email: string, password: string): Promise<AuthResult> {
  if (!supabase) return emptyResult('Email security is not connected yet.')
  const normalized = email.trim().toLowerCase()
  const signed = await supabase.auth.signInWithPassword({ email: normalized, password })
  if (signed.error || !signed.data.session) {
    if (signed.error && /not confirmed/i.test(signed.error.message)) {
      const sent = await supabase.auth.signInWithOtp({
        email: normalized,
        options: { shouldCreateUser: false, emailRedirectTo: authRedirectTo() },
      })
      if (sent.error) return emptyResult('The email code was not sent.')
      return { ok: true, otp: true, locked: false, missing: false, checked: true, idle: false, unavailable: false, message: '', name: '' }
    }
    return emptyResult('That email or password does not match this account.')
  }
  const accountName = typeof signed.data.user?.user_metadata?.name === 'string' ? signed.data.user.user_metadata.name : ''
  await supabase.auth.signOut()
  const sent = await supabase.auth.signInWithOtp({
    email: normalized,
    options: { shouldCreateUser: false, emailRedirectTo: authRedirectTo() },
  })
  if (sent.error) {
    const message = sent.error.message || ''
    if (/rate limit/i.test(message)) return emptyResult('The email code was not sent. Wait a little, then try this email again.')
    return emptyResult('The email code was not sent. Try again.')
  }
  return { ok: true, otp: true, locked: false, missing: false, checked: true, idle: false, unavailable: false, message: '', name: accountName }
}

async function directOtp(email: string, missingMessage: string): Promise<AuthResult> {
  if (!supabase) return emptyResult('Email security is not connected yet.')
  const sent = await supabase.auth.signInWithOtp({
    email: email.trim().toLowerCase(),
    options: { shouldCreateUser: false, emailRedirectTo: authRedirectTo() },
  })
  if (sent.error) {
    const message = sent.error.message || ''
    if (/rate limit/i.test(message)) return emptyResult('The email code was not sent. Wait a little, then try this email again.')
    if (/not found|signups not allowed|user not found/i.test(message)) return emptyResult(missingMessage)
    return emptyResult('The email code was not sent.')
  }
  return { ok: true, otp: true, locked: false, missing: false, checked: false, idle: false, unavailable: false, message: '', name: '' }
}

async function directVerify(email: string, token: string): Promise<AuthResult> {
  if (!supabase) return emptyResult('Email security is not connected yet.')
  const normalized = email.trim().toLowerCase()
  const code = token.trim()
  for (const type of ['email', 'signup', 'magiclink'] as const) {
    const verified = await supabase.auth.verifyOtp({ email: normalized, token: code, type })
    if (verified.error || !verified.data.session) continue
    const accountName = typeof verified.data.user?.user_metadata?.name === 'string' ? verified.data.user.user_metadata.name : ''
    return { ok: true, otp: false, locked: false, missing: false, checked: false, idle: false, unavailable: false, message: 'Email code confirmed.', name: accountName }
  }
  return emptyResult('That code is not valid. Ask for a new one.')
}

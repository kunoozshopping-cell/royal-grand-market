import { ensureSupabase } from './supabaseClient'
import { loadAccount, saveAccount, type RgmAccount } from './legal'
import { recordJoin, takeReferrer } from './affiliate'

export type SocialProvider = 'google' | 'facebook'

export function googleAuthRedirectTo() {
  if (typeof window === 'undefined') return 'https://royalgrandmarket.com'
  return `${window.location.origin}/`
}

async function startSocialSignIn(
  provider: SocialProvider,
  label: string,
): Promise<{ ok: true } | { ok: false; message: string }> {
  const client = await ensureSupabase()
  if (!client) {
    return { ok: false, message: 'Sign-in is not connected right now. Try email, or refresh the page.' }
  }
  const { error } = await client.auth.signInWithOAuth({
    provider,
    options: {
      redirectTo: googleAuthRedirectTo(),
      ...(provider === 'google' ? { queryParams: { prompt: 'select_account' } } : {}),
    },
  })
  if (error) {
    const text = error.message || `${label} sign-in failed.`
    if (/provider is not enabled|unsupported provider/i.test(text)) {
      return {
        ok: false,
        message: `${label} login is not enabled yet on the server. Use email for now, or turn on ${label} in Supabase Auth → Providers.`,
      }
    }
    return { ok: false, message: text }
  }
  return { ok: true }
}

/** Start Google OAuth via Supabase. Provider must be enabled in Supabase Auth. */
export function startGoogleSignIn() {
  return startSocialSignIn('google', 'Google')
}

/** Start Facebook OAuth via Supabase. Provider must be enabled in Supabase Auth. */
export function startFacebookSignIn() {
  return startSocialSignIn('facebook', 'Facebook')
}

export function accountFromGoogleUser(user: {
  email?: string | null
  user_metadata?: Record<string, unknown> | null
}): RgmAccount | null {
  const email = String(user.email || '')
    .trim()
    .toLowerCase()
  if (!email || !email.includes('@')) return null
  const meta = user.user_metadata || {}
  const metaName = String(meta.full_name || meta.name || meta.user_name || '')
    .trim()
  const local = email.split('@')[0]?.replace(/[._-]+/g, ' ').trim() || 'Creator'
  const previous = loadAccount()
  const referredBy =
    previous?.email === email
      ? previous.referredBy
      : previous?.referredBy || takeReferrer(email)
  return {
    name: metaName || previous?.name || local,
    email,
    password: previous?.email === email ? previous.password || '' : '',
    ...(referredBy ? { referredBy } : {}),
  }
}

/** After Google redirects back, finish the RGM local session if Supabase has a user. */
export async function completeGoogleSessionIfPresent(): Promise<RgmAccount | null> {
  const client = await ensureSupabase()
  if (!client) return null

  const href = typeof window !== 'undefined' ? window.location.href : ''
  const hasOAuthReturn =
    /[?&#]code=/.test(href) || /access_token=/i.test(href) || /[?&#]type=recovery/.test(href)

  if (hasOAuthReturn && /[?&#]code=/.test(href)) {
    try {
      await client.auth.exchangeCodeForSession(href)
    } catch {
      // Fall through to getSession — detectSessionInUrl may already have handled it.
    }
  }

  const { data } = await client.auth.getSession()
  const user = data.session?.user
  if (!user) return null

  const account = accountFromGoogleUser(user)
  if (!account) return null

  const previous = loadAccount()
  saveAccount(account)
  if (account.referredBy && previous?.email !== account.email) {
    void recordJoin(account.referredBy, account.email)
  }

  if (typeof window !== 'undefined' && hasOAuthReturn) {
    const clean = `${window.location.origin}${window.location.pathname || '/'}`
    window.history.replaceState({}, '', clean)
  }

  return account
}

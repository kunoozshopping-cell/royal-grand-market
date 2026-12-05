import { ensureSupabase } from './supabaseClient'
import { loadAccount, saveAccount, type RgmAccount } from './legal'
import { recordJoin, takeReferrer } from './affiliate'

/** Supabase OAuth provider ids used on RGM login. */
export type SocialProvider = 'google' | 'facebook' | 'github' | 'linkedin_oidc' | 'twitter'

export const SOCIAL_LOGIN_OPTIONS: { id: SocialProvider; label: string; className: string; mark: string }[] = [
  { id: 'google', label: 'Google', className: 'btn-google', mark: 'G' },
  { id: 'facebook', label: 'Facebook', className: 'btn-facebook', mark: 'f' },
  { id: 'github', label: 'GitHub', className: 'btn-github', mark: 'GH' },
  { id: 'linkedin_oidc', label: 'LinkedIn', className: 'btn-linkedin', mark: 'in' },
  { id: 'twitter', label: 'X', className: 'btn-x', mark: '𝕏' },
]

export function googleAuthRedirectTo() {
  if (typeof window === 'undefined') return 'https://royalgrandmarket.com'
  return `${window.location.origin}/`
}

export async function startSocialSignIn(
  provider: SocialProvider,
): Promise<{ ok: true } | { ok: false; message: string }> {
  const meta = SOCIAL_LOGIN_OPTIONS.find((item) => item.id === provider)
  const label = meta?.label || provider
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
        message: `${label} login is not enabled yet. Turn it ON in Supabase → Authentication → Providers (and add App ID / Secret).`,
      }
    }
    return { ok: false, message: text }
  }
  return { ok: true }
}

/** Start Google OAuth via Supabase. Provider must be enabled in Supabase Auth. */
export function startGoogleSignIn() {
  return startSocialSignIn('google')
}

/** Start Facebook OAuth via Supabase. Provider must be enabled in Supabase Auth. */
export function startFacebookSignIn() {
  return startSocialSignIn('facebook')
}

function emailFromOAuthUser(user: {
  email?: string | null
  id?: string
  user_metadata?: Record<string, unknown> | null
  identities?: { identity_data?: Record<string, unknown> | null }[] | null
}) {
  const direct = String(user.email || '')
    .trim()
    .toLowerCase()
  if (direct.includes('@')) return direct
  const meta = user.user_metadata || {}
  const metaEmail = String(meta.email || meta.preferred_username || '')
    .trim()
    .toLowerCase()
  if (metaEmail.includes('@')) return metaEmail
  for (const identity of user.identities || []) {
    const data = identity.identity_data || {}
    const idEmail = String(data.email || '')
      .trim()
      .toLowerCase()
    if (idEmail.includes('@')) return idEmail
  }
  return ''
}

export function accountFromGoogleUser(user: {
  email?: string | null
  id?: string
  user_metadata?: Record<string, unknown> | null
  identities?: { identity_data?: Record<string, unknown> | null }[] | null
}): RgmAccount | null {
  const email = emailFromOAuthUser(user)
  if (!email) return null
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

/** After OAuth redirects back, finish the RGM local session if Supabase has a user. */
export async function completeGoogleSessionIfPresent(): Promise<RgmAccount | null> {
  const client = await ensureSupabase()
  if (!client) return null

  const href = typeof window !== 'undefined' ? window.location.href : ''
  const hasOAuthError = /[?&#]error=/.test(href)
  const hasOAuthReturn =
    /[?&#]code=/.test(href) || /access_token=/i.test(href) || /[?&#]type=recovery/.test(href)

  if (hasOAuthError && typeof window !== 'undefined') {
    const clean = `${window.location.origin}${window.location.pathname || '/'}`
    window.history.replaceState({}, '', clean)
    return null
  }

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

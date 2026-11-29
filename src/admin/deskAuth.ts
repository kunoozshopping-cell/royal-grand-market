import type { SupabaseClient } from '@supabase/supabase-js'

export type DeskGate =
  | { ok: true; userId: string; aal: string }
  | { ok: false; needMfa: false; message: string }
  | { ok: false; needMfa: true; needEnroll: boolean; message: string; factorId: string }

async function assurance(client: SupabaseClient) {
  const { data, error } = await client.auth.mfa.getAuthenticatorAssuranceLevel()
  if (error) return { current: 'aal1', next: 'aal2' }
  return {
    current: String(data?.currentLevel || 'aal1'),
    next: String(data?.nextLevel || data?.currentLevel || 'aal1'),
  }
}

/** Server-side admin check — never compare emails on the client. */
export async function fetchIsAdmin(client: SupabaseClient) {
  const { data, error } = await client.rpc('rgm_is_admin')
  if (error) {
    const { data: row } = await client.from('admins').select('user_id').maybeSingle()
    return Boolean(row?.user_id)
  }
  return data === true
}

async function clearUnverifiedTotp(client: SupabaseClient) {
  const { data: factors } = await client.auth.mfa.listFactors()
  const pending = (factors?.totp || []).filter((item) => item.status !== 'verified')
  for (const item of pending) {
    if (!item.id) continue
    await client.auth.mfa.unenroll({ factorId: item.id }).catch(() => undefined)
  }
}

export async function unlockDeskSession(client: SupabaseClient): Promise<DeskGate> {
  const { data: sessionData } = await client.auth.getSession()
  const user = sessionData.session?.user
  if (!user) return { ok: false, needMfa: false, message: 'Sign in with account and password.' }

  const allowed = await fetchIsAdmin(client)
  if (!allowed) {
    await client.auth.signOut()
    return {
      ok: false,
      needMfa: false,
      message: 'Not authorized. Add this Auth user to public.admins in Supabase SQL first.',
    }
  }

  const aal = await assurance(client)
  // Only open the desk after a fresh TOTP raise to aal2 (password alone is never enough).
  if (aal.current === 'aal2') {
    return { ok: true, userId: user.id, aal: aal.current }
  }

  const { data: factors } = await client.auth.mfa.listFactors()
  const verified = (factors?.totp || []).find((item) => item.status === 'verified')
  if (!verified?.id) {
    return {
      ok: false,
      needMfa: true,
      needEnroll: true,
      message: 'Set up 2FA — scan the QR, then enter the 6-digit code.',
      factorId: '',
    }
  }

  return {
    ok: false,
    needMfa: true,
    needEnroll: false,
    message: 'Enter the 6-digit code from your authenticator app.',
    factorId: verified.id,
  }
}

function asQrSrc(qr: string) {
  const value = String(qr || '').trim()
  if (!value) return ''
  if (value.startsWith('data:') || value.startsWith('http')) return value
  if (value.includes('<svg')) {
    return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(value)}`
  }
  return value
}

export async function enrollTotp(client: SupabaseClient) {
  await clearUnverifiedTotp(client)
  const { data, error } = await client.auth.mfa.enroll({
    factorType: 'totp',
    friendlyName: `RGM-${Date.now().toString(36)}`,
  })
  if (error || !data) {
    return {
      ok: false as const,
      message:
        error?.message ||
        'Could not start 2FA. In Supabase Dashboard → Authentication → MFA, enable TOTP.',
    }
  }
  return {
    ok: true as const,
    factorId: data.id,
    qr: asQrSrc(data.totp.qr_code),
    secret: data.totp.secret,
    uri: data.totp.uri,
  }
}

export async function verifyTotp(client: SupabaseClient, factorId: string, code: string) {
  const { data: challenge, error: challengeError } = await client.auth.mfa.challenge({ factorId })
  if (challengeError || !challenge) {
    return { ok: false as const, message: challengeError?.message || 'MFA challenge failed.' }
  }
  const { error } = await client.auth.mfa.verify({
    factorId,
    challengeId: challenge.id,
    code: code.trim(),
  })
  if (error) return { ok: false as const, message: error.message || 'Invalid authenticator code.' }
  return { ok: true as const }
}

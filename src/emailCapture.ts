/** Placeholder email opt-in adapter. Swap for Supabase table or ESP later — no API keys here. */

export type EmailCapturePayload = {
  email: string
  source: 'home' | 'download'
  consent: true
  at: string
}

export type EmailCaptureResult = { ok: true } | { ok: false; error: string }

/**
 * TODO: wire to a real store (Supabase table `rgm_email_optins` or provider webhook).
 * For now persists locally so the form can be tested end-to-end without secrets.
 */
export async function submitEmailCapture(payload: EmailCapturePayload): Promise<EmailCaptureResult> {
  const email = String(payload.email || '')
    .trim()
    .toLowerCase()
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    return { ok: false, error: 'Enter a valid email.' }
  }
  try {
    const key = 'rgm-email-optins'
    const raw = localStorage.getItem(key)
    const rows: EmailCapturePayload[] = raw ? (JSON.parse(raw) as EmailCapturePayload[]) : []
    const list = Array.isArray(rows) ? rows : []
    if (!list.some((row) => row.email === email && row.source === payload.source)) {
      list.push({ ...payload, email })
      localStorage.setItem(key, JSON.stringify(list.slice(-200)))
    }
    return { ok: true }
  } catch {
    return { ok: false, error: 'Could not save right now. Try again later.' }
  }
}

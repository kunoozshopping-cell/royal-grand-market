import { useState, type FormEvent } from 'react'
import { submitEmailCapture, type EmailCapturePayload } from '../emailCapture'

export function EmailCapture({ source }: { source: EmailCapturePayload['source'] }) {
  const [email, setEmail] = useState('')
  const [consent, setConsent] = useState(false)
  const [note, setNote] = useState('')
  const [busy, setBusy] = useState(false)

  async function onSubmit(event: FormEvent) {
    event.preventDefault()
    if (!consent) {
      setNote('Tick the box to opt in.')
      return
    }
    setBusy(true)
    setNote('')
    const result = await submitEmailCapture({
      email,
      source,
      consent: true,
      at: new Date().toISOString(),
    })
    setBusy(false)
    if (result.ok) {
      setEmail('')
      setConsent(false)
      setNote('You’re on the list. Watch your inbox for free files.')
      return
    }
    setNote(result.error)
  }

  return (
    <form className="email-capture" onSubmit={(event) => void onSubmit(event)}>
      <strong>Get 5 new free files every week</strong>
      <p>Printable planners, templates, and faceless B-roll — free drops to your inbox.</p>
      <label className="email-capture-field">
        <span className="sr-only">Email</span>
        <input
          type="email"
          name="email"
          autoComplete="email"
          required
          placeholder="you@email.com"
          value={email}
          onChange={(event) => setEmail(event.target.value)}
        />
      </label>
      <label className="email-capture-consent">
        <input type="checkbox" checked={consent} onChange={(event) => setConsent(event.target.checked)} />
        <span>I agree to get occasional free-file emails from Royal Grand Market. Unsubscribe anytime.</span>
      </label>
      <button type="submit" className="btn-primary btn-block" disabled={busy}>
        {busy ? 'Saving…' : 'Send me free files'}
      </button>
      {note ? <p className="lede tight">{note}</p> : null}
    </form>
  )
}

import { useState, type FormEvent } from 'react'
import { starterThreads, supportKey, type SupportThread } from '../governance'
import { useLive, writeJson } from '../control'
import { pullDocument, pushDocument } from '../supabaseClient'
import { Icon, Overlay, Sheet } from './ui'

export function SupportButton({ name, email }: { name: string; email: string }) {
  const threads = useLive(supportKey, starterThreads)
  const [open, setOpen] = useState(false)
  const [draft, setDraft] = useState('')
  const [guestName, setGuestName] = useState('')
  const [guestEmail, setGuestEmail] = useState('')
  const [note, setNote] = useState('')
  const [busy, setBusy] = useState(false)
  const person = (name.trim() || guestName.trim()).slice(0, 80)
  const address = (email.trim() || guestEmail.trim()).toLowerCase()
  const thread = threads.find((item) => item.id === `support:${address}`)

  async function send(event: FormEvent) {
    event.preventDefault()
    const text = draft.trim().slice(0, 1000)
    if (person.length < 2 || !address.includes('@') || !address.includes('.') || !text) {
      setNote('Add your name, email, and the problem.')
      return
    }
    setBusy(true)
    const id = `support:${address}`
    const remote = await pullDocument<SupportThread[]>(supportKey)
    const base = Array.isArray(remote) ? remote : threads
    const existing = base.find((item) => item.id === id) ?? threads.find((item) => item.id === id)
    const nextThread: SupportThread = {
      id,
      person,
      role: 'buyer',
      topic: 'Support',
      messages: [...(existing?.messages ?? []), { from: 'user', text, at: new Date().toISOString() }],
    }
    const next = [nextThread, ...base.filter((item) => item.id !== id)]
    writeJson(supportKey, next)
    await pushDocument(supportKey, next)
    setDraft('')
    setNote('Sent. The admin reply shows in this chat.')
    setBusy(false)
  }

  return (
    <>
      <button type="button" className="support-fab" onClick={() => setOpen(true)}>
        <Icon name="chat" size={16} />
        Support
      </button>
      {open && (
        <Overlay>
          <Sheet title="Support" onClose={() => setOpen(false)}>
            <p className="lede">Any buyer or seller can write here. Tell RGM what you need. The admin reply stays in this chat.</p>
            <div className="thread">
              {(thread?.messages ?? []).length === 0 && <p className="lede tight">No messages yet.</p>}
              {thread?.messages.map((message, index) => (
                <p key={`${message.at}-${index}`} className={`bubble ${message.from === 'user' ? 'seller' : ''}`}>
                  {message.text}
                </p>
              ))}
            </div>
            <form onSubmit={(event) => void send(event)}>
              {!name && (
                <label className="field">
                  <span>Name</span>
                  <input value={guestName} onChange={(event) => setGuestName(event.target.value)} autoComplete="name" />
                </label>
              )}
              {!email && (
                <label className="field">
                  <span>Email</span>
                  <input type="email" value={guestEmail} onChange={(event) => setGuestEmail(event.target.value)} autoComplete="email" />
                </label>
              )}
              <label className="field">
                <span>Message</span>
                <textarea value={draft} rows={3} onChange={(event) => setDraft(event.target.value)} placeholder="What is the problem?" />
              </label>
              {note && <p className="lede">{note}</p>}
              <button type="submit" className="btn-primary btn-block" disabled={busy}>
                Send to admin
              </button>
            </form>
          </Sheet>
        </Overlay>
      )}
    </>
  )
}

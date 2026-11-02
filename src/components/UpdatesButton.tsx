import { useState } from 'react'
import { markUpdatesSeen, unreadUpdates, useAppUpdates } from '../updates'
import { Icon, Overlay, Sheet } from './ui'

export function UpdatesButton() {
  const updates = useAppUpdates()
  const [open, setOpen] = useState(false)
  const unread = unreadUpdates(updates)
  const latest = updates[0]?.at || ''

  function openSheet() {
    setOpen(true)
    if (latest) markUpdatesSeen(latest)
  }

  return (
    <>
      <button type="button" className="support-fab update-fab" onClick={openSheet}>
        <Icon name="bell" size={16} />
        Updates
        {unread > 0 && <em className="fab-count">{unread > 9 ? '9+' : unread}</em>}
      </button>
      {open && (
        <Overlay>
          <Sheet title="Updates" onClose={() => setOpen(false)}>
            <p className="lede">New changes on Royal Grand Market show here.</p>
            <div className="stack">
              {updates.length === 0 && <p className="lede tight">No updates yet.</p>}
              {updates.map((item) => (
                <article key={item.id} className="glass-card">
                  <p className="step">{new Date(item.at).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })}</p>
                  <strong>{item.title}</strong>
                  <p className="lede tight">{item.body}</p>
                </article>
              ))}
            </div>
          </Sheet>
        </Overlay>
      )}
    </>
  )
}

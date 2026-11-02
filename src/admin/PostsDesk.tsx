import { useState } from 'react'
import { CopyrightWarning } from '../components/CopyrightWarning'
import { COPYRIGHT_BLOCK_MESSAGE, logCopyrightFlag, scanCopyrightText } from '../copyrightScan'
import { officialName } from '../governance'
import { type HousePost } from '../housePosts'
import { uploadPublicFile } from '../mediaSync'

export function PostsDesk({
  rows,
  onChange,
}: {
  rows: HousePost[]
  onChange: (rows: HousePost[]) => void
}) {
  const [caption, setCaption] = useState('')
  const [photo, setPhoto] = useState<File | null>(null)
  const [clip, setClip] = useState<File | null>(null)
  const [busy, setBusy] = useState(false)
  const [note, setNote] = useState('')
  const [copyrightOpen, setCopyrightOpen] = useState(false)

  async function publish() {
    const text = caption.trim()
    if (!photo) {
      setNote('Add a photo for the post.')
      return
    }
    const scan = scanCopyrightText({ title: text, description: text, fileName: photo.name })
    if (scan.blocked) {
      setCopyrightOpen(true)
      setNote(COPYRIGHT_BLOCK_MESSAGE)
      await logCopyrightFlag({
        attemptedTitle: text || photo.name,
        flaggedKeywords: scan.keywords,
        shopName: officialName,
        source: 'official',
      })
      return
    }
    setBusy(true)
    setNote('Uploading…')
    try {
      const id = `post-${Date.now()}`
      const imageUrl = await uploadPublicFile(`posts/${id}/photo-${photo.name}`, photo, photo.type || 'image/jpeg')
      if (!imageUrl) {
        setNote('The photo did not reach storage. Try again.')
        return
      }
      let videoUrl = ''
      if (clip) {
        videoUrl = await uploadPublicFile(`posts/${id}/clip-${clip.name}`, clip, clip.type || 'video/mp4')
        if (!videoUrl) {
          setNote('The photo saved, but the video did not reach storage.')
        }
      }
      onChange([
        {
          id,
          caption: text,
          imageUrl,
          ...(videoUrl ? { videoUrl } : {}),
          live: true,
          createdAt: new Date().toISOString(),
        },
        ...rows,
      ])
      setCaption('')
      setPhoto(null)
      setClip(null)
      setNote('Posted. It is live on Home.')
    } finally {
      setBusy(false)
    }
  }

  return (
    <>
      <header className="head">
        <h2>Home posts</h2>
        <p>Publish a photo for Home. People can like it and leave a comment, the way a photo feed works.</p>
      </header>
      <label className="field">
        <span>Caption</span>
        <textarea
          rows={3}
          value={caption}
          onChange={(event) => setCaption(event.target.value)}
          placeholder="What should people see on Home"
          disabled={busy}
        />
      </label>
      <div className="post-compose">
        <label className="btn ghost">
          {photo ? photo.name : 'Choose a photo'}
          <input
            className="file-input"
            type="file"
            accept="image/*"
            disabled={busy}
            onChange={(event) => setPhoto(event.target.files?.[0] ?? null)}
          />
        </label>
        <label className="btn ghost">
          {clip ? clip.name : 'Optional video'}
          <input
            className="file-input"
            type="file"
            accept="video/*"
            disabled={busy}
            onChange={(event) => setClip(event.target.files?.[0] ?? null)}
          />
        </label>
        <button type="button" className="btn" disabled={busy} onClick={() => void publish()}>
          {busy ? 'Publishing…' : 'Publish on Home'}
        </button>
      </div>
      {note && <p className="lede">{note}</p>}
      {copyrightOpen && <CopyrightWarning onClose={() => setCopyrightOpen(false)} />}
      <h3 className="group-label">{rows.filter((row) => row.live).length} live on Home</h3>
      <div className="stack">
        {rows.length === 0 && <p className="empty">No posts yet. Publish one to show it on Home.</p>}
        {rows.map((item) => (
          <article key={item.id} className="card post-card">
            {item.imageUrl && <img className="post-shot" src={item.imageUrl} alt="" />}
            <div>
              <strong>{item.caption || 'Photo post'}</strong>
              <span>{item.live ? 'Live on Home' : 'Hidden'} · {new Date(item.createdAt).toLocaleString()}</span>
            </div>
            <button
              type="button"
              className="btn ghost"
              onClick={() => onChange(rows.map((row) => (row.id === item.id ? { ...row, live: !row.live } : row)))}
            >
              {item.live ? 'Hide' : 'Show'}
            </button>
            <button type="button" className="btn ghost" onClick={() => onChange(rows.filter((row) => row.id !== item.id))}>
              Remove
            </button>
          </article>
        ))}
      </div>
    </>
  )
}

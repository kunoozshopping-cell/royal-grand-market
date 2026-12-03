import { useState } from 'react'
import {
  DISCOVER_CATEGORIES,
  cleanCreatorPosts,
  type CreatorPost,
} from '../creatorPosts'
import { uploadOptimizedThumbnail } from '../imageOptimize'

export function DiscoverPostsDesk({
  posts,
  onChange,
}: {
  posts: CreatorPost[]
  onChange: (next: CreatorPost[]) => Promise<string> | void
}) {
  const rows = cleanCreatorPosts(posts)
  const [editId, setEditId] = useState('')
  const [title, setTitle] = useState('')
  const [description, setDescription] = useState('')
  const [category, setCategory] = useState('Templates')
  const [tags, setTags] = useState('')
  const [imageUrl, setImageUrl] = useState('')
  const [videoUrl, setVideoUrl] = useState('')
  const [creatorName, setCreatorName] = useState('RGM Official')
  const [creatorHandle, setCreatorHandle] = useState('rgm')
  const [productId, setProductId] = useState('')
  const [websiteUrl, setWebsiteUrl] = useState('')
  const [label, setLabel] = useState<'free' | 'premium' | 'inspiration'>('inspiration')
  const [status, setStatus] = useState<CreatorPost['status']>('approved')
  const [note, setNote] = useState('')
  const [busy, setBusy] = useState(false)

  function reset() {
    setEditId('')
    setTitle('')
    setDescription('')
    setCategory('Templates')
    setTags('')
    setImageUrl('')
    setVideoUrl('')
    setCreatorName('RGM Official')
    setCreatorHandle('rgm')
    setProductId('')
    setWebsiteUrl('')
    setLabel('inspiration')
    setStatus('approved')
  }

  function fill(item: CreatorPost) {
    setEditId(item.id)
    setTitle(item.title)
    setDescription(item.description)
    setCategory(item.category)
    setTags(item.tags.join(', '))
    setImageUrl(item.imageUrl)
    setVideoUrl(item.videoUrl || '')
    setCreatorName(item.creatorName)
    setCreatorHandle(item.creatorHandle)
    setProductId(item.productId || '')
    setWebsiteUrl(item.websiteUrl || '')
    setLabel(item.label)
    setStatus(item.status)
  }

  async function persist(next: CreatorPost[], message: string) {
    setBusy(true)
    setNote('')
    try {
      const reason = await onChange(next)
      if (typeof reason === 'string' && reason.trim()) {
        setNote(`Save failed: ${reason}`)
        return
      }
      setNote(message)
    } catch (error) {
      setNote(error instanceof Error ? error.message : 'Save failed')
    } finally {
      setBusy(false)
    }
  }

  async function submit() {
    if (!title.trim() || !imageUrl.trim()) {
      setNote('Title and image are required.')
      return
    }
    if (websiteUrl.trim() && !/^https:\/\//i.test(websiteUrl.trim())) {
      setNote('Website must be https://')
      return
    }
    const row: CreatorPost = {
      id: editId || `post-${Date.now().toString(36)}`,
      title: title.trim(),
      description: description.trim(),
      category: category.trim() || 'Templates',
      tags: tags
        .split(/[,#]/)
        .map((part) => part.trim().toLowerCase())
        .filter(Boolean)
        .slice(0, 12),
      imageUrl: imageUrl.trim(),
      videoUrl: videoUrl.trim() || undefined,
      creatorId: 'desk',
      creatorName: creatorName.trim() || 'Creator',
      creatorHandle: creatorHandle.trim().replace(/^@/, '').toLowerCase(),
      productId: productId.trim() || undefined,
      websiteUrl: websiteUrl.trim() || undefined,
      label,
      status,
      createdAt: rows.find((item) => item.id === editId)?.createdAt || new Date().toISOString(),
    }
    const next = editId ? rows.map((item) => (item.id === editId ? row : item)) : [row, ...rows]
    await persist(next, editId ? 'Post updated.' : 'Post saved.')
    reset()
  }

  async function uploadImage(file: File | null | undefined) {
    if (!file || !file.type.startsWith('image/')) return
    setBusy(true)
    try {
      const url = await uploadOptimizedThumbnail(`posts/${editId || 'new'}/pin`, file)
      if (!url) {
        setNote('Image upload failed.')
        return
      }
      setImageUrl(url)
    } finally {
      setBusy(false)
    }
  }

  const pending = rows.filter((item) => item.status === 'pending')

  return (
    <div className="panel">
      <h2>Discover posts</h2>
      <p className="lede">
        Moderate masonry Discover cards for Home. Approve only original content. Pending: {pending.length}.
      </p>

      <h3 className="subhead">{editId ? 'Edit post' : 'Add / approve post'}</h3>
      <label className="field">
        <span>Title</span>
        <input value={title} onChange={(e) => setTitle(e.target.value)} />
      </label>
      <label className="field">
        <span>Description</span>
        <textarea value={description} onChange={(e) => setDescription(e.target.value)} rows={2} />
      </label>
      <label className="field">
        <span>Category</span>
        <select value={category} onChange={(e) => setCategory(e.target.value)}>
          {DISCOVER_CATEGORIES.filter((item) => item !== 'All').map((item) => (
            <option key={item} value={item}>
              {item}
            </option>
          ))}
        </select>
      </label>
      <label className="field">
        <span>Tags (comma separated)</span>
        <input value={tags} onChange={(e) => setTags(e.target.value)} />
      </label>
      <label className="field">
        <span>Image URL</span>
        <input value={imageUrl} onChange={(e) => setImageUrl(e.target.value)} placeholder="https://…" />
      </label>
      <label className="btn" style={{ cursor: busy ? 'wait' : 'pointer', marginBottom: 10 }}>
        Upload image
        <input
          className="file-input"
          type="file"
          accept="image/*"
          disabled={busy}
          onChange={(e) => {
            const file = e.target.files?.[0]
            e.target.value = ''
            void uploadImage(file)
          }}
        />
      </label>
      <label className="field">
        <span>Creator name</span>
        <input value={creatorName} onChange={(e) => setCreatorName(e.target.value)} />
      </label>
      <label className="field">
        <span>Creator handle</span>
        <input value={creatorHandle} onChange={(e) => setCreatorHandle(e.target.value)} placeholder="name" />
      </label>
      <label className="field">
        <span>Product listing id (optional)</span>
        <input value={productId} onChange={(e) => setProductId(e.target.value)} />
      </label>
      <label className="field">
        <span>Website https (optional, verified sites preferred)</span>
        <input value={websiteUrl} onChange={(e) => setWebsiteUrl(e.target.value)} />
      </label>
      <label className="field">
        <span>Label</span>
        <select value={label} onChange={(e) => setLabel(e.target.value as typeof label)}>
          <option value="inspiration">inspiration</option>
          <option value="free">free</option>
          <option value="premium">premium</option>
        </select>
      </label>
      <label className="field">
        <span>Status</span>
        <select value={status} onChange={(e) => setStatus(e.target.value as CreatorPost['status'])}>
          <option value="draft">draft</option>
          <option value="pending">pending</option>
          <option value="approved">approved</option>
          <option value="rejected">rejected</option>
        </select>
      </label>
      <div className="row" style={{ gap: 8, flexWrap: 'wrap' }}>
        <button type="button" className="btn" disabled={busy} onClick={() => void submit()}>
          {editId ? 'Update post' : 'Save post'}
        </button>
        {editId ? (
          <button type="button" className="text-btn" disabled={busy} onClick={reset}>
            Cancel
          </button>
        ) : null}
      </div>

      <h3 className="subhead">All posts ({rows.length})</h3>
      {rows.length === 0 ? (
        <p className="empty">No discover posts yet.</p>
      ) : (
        <ul className="desk-list">
          {rows.map((item) => (
            <li key={item.id} className="desk-list-row">
              <div>
                <strong>
                  {item.title} · {item.status}
                </strong>
                <p className="lede tight">
                  @{item.creatorHandle || 'unknown'} · {item.category} · {item.label}
                </p>
              </div>
              <div className="row" style={{ gap: 6, flexWrap: 'wrap' }}>
                <button type="button" className="text-btn" disabled={busy} onClick={() => fill(item)}>
                  Edit
                </button>
                {item.status !== 'approved' ? (
                  <button
                    type="button"
                    className="text-btn"
                    disabled={busy}
                    onClick={() =>
                      void persist(
                        rows.map((row) => (row.id === item.id ? { ...row, status: 'approved' } : row)),
                        'Approved.',
                      )
                    }
                  >
                    Approve
                  </button>
                ) : null}
                <button
                  type="button"
                  className="text-btn"
                  disabled={busy}
                  onClick={() => void persist(rows.filter((row) => row.id !== item.id), 'Deleted.')}
                >
                  Delete
                </button>
              </div>
            </li>
          ))}
        </ul>
      )}
      {note ? <p className="lede">{note}</p> : null}
    </div>
  )
}

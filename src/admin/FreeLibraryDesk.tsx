import { useState } from 'react'
import {
  FREE_LIBRARY_CATEGORIES,
  emptyFreeLibrary,
  parseFreeLibrary,
  slugifyTitle,
  type FreeLibraryShelf,
  type FreeResource,
} from '../freeLibrary'
import { uploadOptimizedThumbnail } from '../imageOptimize'
import { uploadPrivateFile } from '../mediaSync'
import { supabase } from '../supabaseClient'
import { notifyIndexNow } from './notifyIndexNow'
import { PRODUCTION_ORIGIN } from '../siteUrl'

export function FreeLibraryDesk({
  shelf,
  onChange,
}: {
  shelf: FreeLibraryShelf
  onChange: (next: FreeLibraryShelf) => Promise<string> | void
}) {
  const parsed = parseFreeLibrary(shelf || emptyFreeLibrary)
  const resources = parsed.resources
  const [live, setLive] = useState(parsed.live !== false)
  const [editId, setEditId] = useState('')
  const [title, setTitle] = useState('')
  const [slug, setSlug] = useState('')
  const [description, setDescription] = useState('')
  const [category, setCategory] = useState<string>(FREE_LIBRARY_CATEGORIES[0])
  const [license, setLicense] = useState('Personal use only. Do not resell the file.')
  const [format, setFormat] = useState('PDF')
  const [sizeLabel, setSizeLabel] = useState('')
  const [image, setImage] = useState('')
  const [fileUrl, setFileUrl] = useState('')
  const [fileName, setFileName] = useState('')
  const [seoTitle, setSeoTitle] = useState('')
  const [seoDescription, setSeoDescription] = useState('')
  const [active, setActive] = useState(true)
  const [note, setNote] = useState('')
  const [busy, setBusy] = useState(false)

  function resetForm() {
    setEditId('')
    setTitle('')
    setSlug('')
    setDescription('')
    setCategory(FREE_LIBRARY_CATEGORIES[0])
    setLicense('Personal use only. Do not resell the file.')
    setFormat('PDF')
    setSizeLabel('')
    setImage('')
    setFileUrl('')
    setFileName('')
    setSeoTitle('')
    setSeoDescription('')
    setActive(true)
  }

  function fillForm(item: FreeResource) {
    setEditId(item.id)
    setTitle(item.title)
    setSlug(item.slug)
    setDescription(item.description)
    setCategory(item.category)
    setLicense(item.license)
    setFormat(item.format)
    setSizeLabel(item.sizeLabel)
    setImage(item.image)
    setFileUrl(item.fileUrl)
    setFileName(item.fileName)
    setSeoTitle(item.seoTitle)
    setSeoDescription(item.seoDescription)
    setActive(item.active !== false)
  }

  async function save(next: FreeLibraryShelf, message: string) {
    setBusy(true)
    setNote('')
    try {
      const reason = await onChange(next)
      if (typeof reason === 'string' && reason.trim()) {
        setNote(`Cloud save failed: ${reason}`)
        return
      }
      if (next.live) {
        const urls = [
          `${PRODUCTION_ORIGIN}/free`,
          ...next.resources
            .filter((item) => item.active)
            .slice(0, 40)
            .map((item) => `${PRODUCTION_ORIGIN}/free/${encodeURIComponent(item.slug || item.id)}`),
        ]
        void notifyIndexNow(urls)
      }
      setNote(`${message} (${next.resources.filter((item) => item.active).length} published).`)
    } catch (error) {
      setNote(error instanceof Error ? error.message : 'Save failed')
    } finally {
      setBusy(false)
    }
  }

  function buildRow(): FreeResource | null {
    if (!title.trim()) {
      setNote('Title is required.')
      return null
    }
    if (!fileUrl.trim() || !/^(https:\/\/|rgm-private:\/\/)/i.test(fileUrl.trim())) {
      setNote('Upload a private file or provide an https / rgm-private file URL.')
      return null
    }
    if (image.trim() && !/^https:\/\//i.test(image.trim())) {
      setNote('Preview image must be https (or leave blank).')
      return null
    }
    const id = editId || `free-${Date.now().toString(36)}`
    return {
      id,
      slug: (slug.trim() || slugifyTitle(title)).toLowerCase(),
      title: title.trim(),
      description: description.trim(),
      category: category.trim() || FREE_LIBRARY_CATEGORIES[0],
      license: license.trim() || 'Personal use only. Do not resell the file.',
      format: format.trim(),
      sizeLabel: sizeLabel.trim(),
      image: image.trim(),
      fileUrl: fileUrl.trim(),
      fileName: fileName.trim() || `${slugifyTitle(title)}.pdf`,
      seoTitle: seoTitle.trim(),
      seoDescription: seoDescription.trim(),
      active,
      createdAt: resources.find((item) => item.id === editId)?.createdAt || new Date().toISOString(),
    }
  }

  async function submitResource() {
    const row = buildRow()
    if (!row) return
    const nextResources = editId
      ? resources.map((item) => (item.id === editId ? row : item))
      : [row, ...resources.filter((item) => item.id !== row.id)]
    await save({ live, resources: nextResources }, editId ? 'Resource updated.' : 'Free resource listed.')
    resetForm()
  }

  async function uploadPreview(file: File | null | undefined) {
    if (!file || !file.type.startsWith('image/')) {
      setNote('Preview must be an image.')
      return
    }
    setBusy(true)
    try {
      const url = await uploadOptimizedThumbnail(`free/${editId || 'new'}/preview`, file)
      if (!url) {
        setNote('Preview upload failed.')
        return
      }
      setImage(url)
      setNote('Preview uploaded — save the resource to publish.')
    } finally {
      setBusy(false)
    }
  }

  async function uploadFile(file: File | null | undefined) {
    if (!file) return
    setBusy(true)
    try {
      const uid = (await supabase?.auth.getSession())?.data.session?.user?.id || ''
      if (!uid) {
        setNote('Sign in to the desk before uploading private files.')
        return
      }
      const path = `${uid}/free/${editId || Date.now().toString(36)}/${file.name.replace(/[^\w.\-]+/g, '-')}`
      const url = await uploadPrivateFile(path, file, file.type || 'application/octet-stream')
      if (!url) {
        setNote('Private file upload failed. Check admin auth / Storage.')
        return
      }
      setFileUrl(url)
      setFileName(file.name)
      if (!sizeLabel) setSizeLabel(`${Math.max(1, Math.round(file.size / 1024))} KB`)
      setNote('File uploaded privately — save the resource to publish.')
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="panel">
      <h2>Free Digital Library</h2>
      <p className="lede">
        Publish original free planners and templates only. Empty shelf is correct until you add real files. Public routes:{' '}
        <code>/free</code>, <code>/free/:slug</code>.
      </p>
      <label className="check-row">
        <input type="checkbox" checked={live} onChange={(e) => setLive(e.target.checked)} />
        <span>Library live on site</span>
      </label>
      <div className="row" style={{ gap: 8, flexWrap: 'wrap', marginTop: 10 }}>
        <button
          type="button"
          className="btn"
          disabled={busy}
          onClick={() => void save({ live, resources }, 'Free library shelf saved.')}
        >
          Save shelf
        </button>
        <a className="text-btn" href={`${PRODUCTION_ORIGIN}/free`} target="_blank" rel="noreferrer">
          Open /free
        </a>
      </div>

      <h3 className="subhead">{editId ? 'Edit free resource' : 'Add free resource'}</h3>
      <label className="field">
        <span>Title</span>
        <input value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Weekly budget planner printable" />
      </label>
      <label className="field">
        <span>URL slug</span>
        <input value={slug} onChange={(e) => setSlug(e.target.value)} placeholder="weekly-budget-planner-printable" />
      </label>
      <label className="field">
        <span>Category</span>
        <select value={category} onChange={(e) => setCategory(e.target.value)}>
          {FREE_LIBRARY_CATEGORIES.map((item) => (
            <option key={item} value={item}>
              {item}
            </option>
          ))}
        </select>
      </label>
      <label className="field">
        <span>Description</span>
        <textarea value={description} onChange={(e) => setDescription(e.target.value)} rows={3} />
      </label>
      <label className="field">
        <span>License</span>
        <textarea value={license} onChange={(e) => setLicense(e.target.value)} rows={2} />
      </label>
      <div className="row" style={{ gap: 10, flexWrap: 'wrap' }}>
        <label className="field" style={{ flex: '1 1 140px' }}>
          <span>Format</span>
          <input value={format} onChange={(e) => setFormat(e.target.value)} placeholder="PDF" />
        </label>
        <label className="field" style={{ flex: '1 1 140px' }}>
          <span>File size label</span>
          <input value={sizeLabel} onChange={(e) => setSizeLabel(e.target.value)} placeholder="240 KB" />
        </label>
      </div>
      <label className="field">
        <span>SEO title (optional)</span>
        <input value={seoTitle} onChange={(e) => setSeoTitle(e.target.value)} />
      </label>
      <label className="field">
        <span>SEO description (optional)</span>
        <textarea value={seoDescription} onChange={(e) => setSeoDescription(e.target.value)} rows={2} />
      </label>
      <label className="field">
        <span>Preview image https URL</span>
        <input value={image} onChange={(e) => setImage(e.target.value)} placeholder="https://…" />
      </label>
      <div className="row" style={{ gap: 8, flexWrap: 'wrap', marginBottom: 10 }}>
        <label className="btn" style={{ cursor: busy ? 'wait' : 'pointer' }}>
          Upload preview
          <input
            className="file-input"
            type="file"
            accept="image/*"
            disabled={busy}
            onChange={(e) => {
              const file = e.target.files?.[0]
              e.target.value = ''
              void uploadPreview(file)
            }}
          />
        </label>
        <label className="btn" style={{ cursor: busy ? 'wait' : 'pointer' }}>
          Upload free file (private)
          <input
            className="file-input"
            type="file"
            disabled={busy}
            onChange={(e) => {
              const file = e.target.files?.[0]
              e.target.value = ''
              void uploadFile(file)
            }}
          />
        </label>
      </div>
      <label className="field">
        <span>File URL</span>
        <input value={fileUrl} onChange={(e) => setFileUrl(e.target.value)} placeholder="rgm-private://… or https://…" />
      </label>
      <label className="field">
        <span>File name</span>
        <input value={fileName} onChange={(e) => setFileName(e.target.value)} />
      </label>
      <label className="check-row">
        <input type="checkbox" checked={active} onChange={(e) => setActive(e.target.checked)} />
        <span>Published (active)</span>
      </label>
      <div className="row" style={{ gap: 8, flexWrap: 'wrap', marginTop: 10 }}>
        <button type="button" className="btn" disabled={busy} onClick={() => void submitResource()}>
          {editId ? 'Update resource' : 'Save resource'}
        </button>
        {editId ? (
          <button type="button" className="text-btn" disabled={busy} onClick={resetForm}>
            Cancel edit
          </button>
        ) : null}
      </div>

      <h3 className="subhead">Resources ({resources.length})</h3>
      {resources.length === 0 ? (
        <p className="empty">No free resources yet — add original files only.</p>
      ) : (
        <ul className="desk-list">
          {resources.map((item) => (
            <li key={item.id} className="desk-list-row">
              <div>
                <strong>
                  {item.title}
                  {!item.active ? ' (inactive)' : ''}
                </strong>
                <p className="lede tight">
                  {item.category} · /free/{item.slug} · {item.format || 'file'}
                </p>
              </div>
              <div className="row" style={{ gap: 6, flexWrap: 'wrap' }}>
                <button type="button" className="text-btn" disabled={busy} onClick={() => fillForm(item)}>
                  Edit
                </button>
                <button
                  type="button"
                  className="text-btn"
                  disabled={busy}
                  onClick={() =>
                    void save(
                      {
                        live,
                        resources: resources.filter((row) => row.id !== item.id),
                      },
                      'Resource removed.',
                    )
                  }
                >
                  Delete
                </button>
              </div>
            </li>
          ))}
        </ul>
      )}
      {note ? <p className={/fail|required|must/i.test(note) ? 'warn' : 'lede'}>{note}</p> : null}
    </div>
  )
}

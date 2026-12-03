import { useEffect, useState } from 'react'
import {
  AFFILIATE_CATEGORIES,
  DEFAULT_AMAZON_ASSOCIATE_TAG,
  amazonAffiliateProducts,
  amazonProductUrlFromInput,
  extractAmazonAsin,
  isValidAffiliateUrl,
  type AmazonAffiliateProduct,
  type AmazonAffiliateShelf,
} from '../amazonAffiliate'
import { uploadOptimizedThumbnail } from '../imageOptimize'
import { notifyIndexNow } from './notifyIndexNow'
import { PRODUCTION_ORIGIN } from '../siteUrl'

/**
 * Desk panel: CRUD for Amazon physical affiliate products → live Affiliate tab.
 */
export function AmazonAffiliateDesk({
  shelf,
  onChange,
}: {
  shelf: AmazonAffiliateShelf
  onChange: (next: AmazonAffiliateShelf) => Promise<string> | void
}) {
  const [tag, setTag] = useState(shelf.associateTag || DEFAULT_AMAZON_ASSOCIATE_TAG)
  const [live, setLive] = useState(shelf.live !== false)
  const [editId, setEditId] = useState('')
  const [title, setTitle] = useState('')
  const [blurb, setBlurb] = useState('')
  const [highlights, setHighlights] = useState('')
  const [image, setImage] = useState('')
  const [amazonInput, setAmazonInput] = useState('')
  const [category, setCategory] = useState<string>('Kitchen')
  const [badge, setBadge] = useState('')
  const [active, setActive] = useState(true)
  const [featured, setFeatured] = useState(false)
  const [note, setNote] = useState('')
  const [busy, setBusy] = useState(false)
  const [uploadingImage, setUploadingImage] = useState(false)

  const products = Array.isArray(shelf.products) ? shelf.products : []

  async function uploadProductImage(file: File | null | undefined) {
    if (!file) return
    if (!file.type.startsWith('image/')) {
      setNote('Product picture must be an image file (JPG, PNG, WebP).')
      return
    }
    setUploadingImage(true)
    setNote('')
    try {
      const stem = `affiliate/${editId || `new-${Date.now().toString(36)}`}/cover`
      const url = await uploadOptimizedThumbnail(stem, file)
      if (!url) {
        setNote('Image upload failed. Check admin login / Storage, then try again.')
        return
      }
      setImage(url)
      setNote('Product picture uploaded. Save item to publish it on Affiliate.')
    } catch (error) {
      setNote(error instanceof Error ? error.message : 'Image upload failed')
    } finally {
      setUploadingImage(false)
    }
  }

  useEffect(() => {
    setTag(shelf.associateTag || DEFAULT_AMAZON_ASSOCIATE_TAG)
    setLive(shelf.live !== false)
  }, [shelf.associateTag, shelf.live])

  function resetForm() {
    setEditId('')
    setTitle('')
    setBlurb('')
    setHighlights('')
    setImage('')
    setAmazonInput('')
    setCategory('Kitchen')
    setBadge('')
    setActive(true)
    setFeatured(false)
  }

  function fillForm(item: AmazonAffiliateProduct) {
    setEditId(item.id)
    setTitle(item.title)
    setBlurb(item.blurb)
    setHighlights((item.highlights || []).join('\n'))
    setImage(item.image)
    setAmazonInput(item.amazonUrl)
    setCategory(item.category || 'Kitchen')
    setBadge(item.badge || '')
    setActive(item.active !== false)
    setFeatured(Boolean(item.featured))
  }

  async function save(next: AmazonAffiliateShelf, message: string) {
    setBusy(true)
    setNote('')
    try {
      const reason = await onChange(next)
      if (typeof reason === 'string' && reason.trim()) {
        setNote(`Cloud save failed: ${reason}. Check admin login / Supabase, then Save again.`)
        return
      }
      if (next.live) {
        const urls = [
          `${PRODUCTION_ORIGIN}/affiliate`,
          ...next.products
            .filter((item) => item.active !== false)
            .slice(0, 40)
            .map((item) => `${PRODUCTION_ORIGIN}/affiliate/${encodeURIComponent(item.id)}`),
        ]
        void notifyIndexNow(urls)
      }
      setNote(
        `${message} (${next.products.filter((item) => item.active !== false).length} active). Public site needs SQL public-read for rgm-amazon-affiliate.`,
      )
    } catch (error) {
      setNote(error instanceof Error ? error.message : 'Save failed')
    } finally {
      setBusy(false)
    }
  }

  function buildRow(): AmazonAffiliateProduct | null {
    const urlRaw = amazonInput.trim()
    if (!title.trim()) {
      setNote('Title is required.')
      return null
    }
    const amazonUrl = isValidAffiliateUrl(urlRaw)
      ? urlRaw
      : extractAmazonAsin(urlRaw)
        ? amazonProductUrlFromInput(urlRaw, '')
        : ''
    if (!amazonUrl || !isValidAffiliateUrl(amazonUrl)) {
      setNote('Affiliate URL must be a valid http/https link (amazon.com or amzn.to).')
      return null
    }
    if (image.trim() && !/^https:\/\//i.test(image.trim())) {
      setNote('Image must be an https URL (or leave blank).')
      return null
    }
    return {
      id: editId || `amz-${Date.now().toString(36)}`,
      title: title.trim(),
      blurb: blurb.trim(),
      highlights: highlights
        .split(/\n|•|;/)
        .map((part) => part.replace(/^[-*]\s*/, '').trim())
        .filter(Boolean)
        .slice(0, 5),
      image: image.trim(),
      amazonUrl,
      category: category.trim() || 'Kitchen',
      active,
      featured,
      badge: badge.trim() || undefined,
    }
  }

  async function submitProduct() {
    const row = buildRow()
    if (!row) return
    const nextProducts = editId
      ? products.map((item) => (item.id === editId ? row : item))
      : [row, ...products.filter((item) => item.id !== row.id)]
    await save(
      { associateTag: tag.trim() || DEFAULT_AMAZON_ASSOCIATE_TAG, live, products: nextProducts },
      editId ? 'Product updated.' : 'Product listed on Affiliate tab.',
    )
    resetForm()
  }

  async function removeProduct(id: string) {
    await save(
      {
        associateTag: tag.trim() || DEFAULT_AMAZON_ASSOCIATE_TAG,
        live,
        products: products.filter((item) => item.id !== id),
      },
      'Product removed.',
    )
    if (editId === id) resetForm()
  }

  async function toggleActive(id: string) {
    await save(
      {
        associateTag: tag.trim() || DEFAULT_AMAZON_ASSOCIATE_TAG,
        live,
        products: products.map((item) => (item.id === id ? { ...item, active: !item.active } : item)),
      },
      'Active state updated.',
    )
  }

  async function saveSettings() {
    await save(
      { associateTag: tag.trim() || DEFAULT_AMAZON_ASSOCIATE_TAG, live, products },
      'Affiliate shelf saved — live on /affiliate when Live is on.',
    )
  }

  async function loadStarters() {
    await save(
      {
        associateTag: tag.trim() || DEFAULT_AMAZON_ASSOCIATE_TAG,
        live: true,
        products: [...amazonAffiliateProducts],
      },
      'Starter Amazon picks loaded. Edit or add more, then Save.',
    )
  }

  return (
    <div className="panel">
      <h2>Affiliate</h2>
      <p className="lede">
        Amazon physical picks only (not RGM digital files). Save here → public <strong>Affiliate</strong> tab /{' '}
        <code>/affiliate</code> stays in sync.
      </p>

      <div className="warn" style={{ marginBottom: 16 }}>
        Disclosure on the public page: <em>As an Amazon Associate I earn from qualifying purchases.</em> Default tag:{' '}
        <code>{DEFAULT_AMAZON_ASSOCIATE_TAG}</code>
        <br />
        Agar desk me products hain lekin public <code>/affiliate</code> pe purani/starter list dikhe, Supabase SQL Editor
        me ye chalao: <code>supabase/migrations/20261201_amazon_affiliate_desk.sql</code> (public read for{' '}
        <code>rgm-amazon-affiliate</code>), phir yahan dobara <strong>Save shelf</strong>.
      </div>

      <h3 className="subhead">Shelf settings</h3>
      <label className="field">
        <span>Associate tag</span>
        <input
          value={tag}
          onChange={(e) => setTag(e.target.value)}
          placeholder={DEFAULT_AMAZON_ASSOCIATE_TAG}
          autoComplete="off"
        />
      </label>
      <label className="check-row">
        <input type="checkbox" checked={live} onChange={(e) => setLive(e.target.checked)} />
        <span>Live on Affiliate tab</span>
      </label>
      <div className="row" style={{ gap: 8, flexWrap: 'wrap', marginTop: 10 }}>
        <button type="button" className="btn" disabled={busy} onClick={() => void saveSettings()}>
          Save shelf
        </button>
        <button type="button" className="text-btn" disabled={busy} onClick={() => void loadStarters()}>
          Load starter products
        </button>
        <a className="text-btn" href={`${PRODUCTION_ORIGIN}/affiliate`} target="_blank" rel="noreferrer">
          Open live Affiliate
        </a>
      </div>

      <h3 className="subhead">{editId ? 'Edit affiliate item' : 'Add affiliate item'}</h3>
      <label className="field">
        <span>Title (required)</span>
        <input value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Acacia wood cutting board" />
      </label>
      <label className="field">
        <span>Category</span>
        <select value={category} onChange={(e) => setCategory(e.target.value)}>
          {AFFILIATE_CATEGORIES.map((item) => (
            <option key={item} value={item}>
              {item}
            </option>
          ))}
        </select>
      </label>
      <label className="field">
        <span>Affiliate URL (required)</span>
        <input
          value={amazonInput}
          onChange={(e) => setAmazonInput(e.target.value)}
          placeholder="https://amzn.to/… or https://www.amazon.com/dp/…"
        />
      </label>
      <label className="field">
        <span>Short summary</span>
        <textarea value={blurb} onChange={(e) => setBlurb(e.target.value)} rows={2} placeholder="One short line" />
      </label>
      <label className="field">
        <span>Bullet highlights (one per line, max 5)</span>
        <textarea
          value={highlights}
          onChange={(e) => setHighlights(e.target.value)}
          rows={3}
          placeholder={'Durable hardwood surface\nEasy to clean\nLooks great on camera'}
        />
      </label>
      <label className="field">
        <span>Product picture (shows on Affiliate card)</span>
        <input
          value={image}
          onChange={(e) => setImage(e.target.value)}
          placeholder="Upload below, or paste https://… image URL"
        />
      </label>
      <div className="row" style={{ gap: 8, flexWrap: 'wrap', alignItems: 'center', marginBottom: 10 }}>
        <label className="btn" style={{ cursor: uploadingImage || busy ? 'wait' : 'pointer' }}>
          {uploadingImage ? 'Uploading…' : 'Upload product picture'}
          <input
            className="file-input"
            type="file"
            accept="image/*"
            disabled={busy || uploadingImage}
            onChange={(e) => {
              const file = e.target.files?.[0]
              e.target.value = ''
              void uploadProductImage(file)
            }}
          />
        </label>
        {image ? (
          <button type="button" className="text-btn" disabled={busy || uploadingImage} onClick={() => setImage('')}>
            Clear picture
          </button>
        ) : null}
      </div>
      {image ? (
        <div className="affiliate-desk-preview">
          <img src={image} alt="" loading="lazy" referrerPolicy="no-referrer" />
          <p className="lede tight">Preview — this image appears on the public Affiliate card after Save item.</p>
        </div>
      ) : (
        <p className="lede tight" style={{ marginBottom: 10 }}>
          No picture yet — upload one here so shoppers see the product on /affiliate.
        </p>
      )}
      <label className="field">
        <span>Badge label (optional)</span>
        <input value={badge} onChange={(e) => setBadge(e.target.value)} placeholder="Kitchen pick" />
      </label>
      <label className="check-row">
        <input type="checkbox" checked={active} onChange={(e) => setActive(e.target.checked)} />
        <span>Active</span>
      </label>
      <label className="check-row">
        <input type="checkbox" checked={featured} onChange={(e) => setFeatured(e.target.checked)} />
        <span>Featured</span>
      </label>
      <div className="row" style={{ gap: 8, flexWrap: 'wrap', marginTop: 10 }}>
        <button type="button" className="btn" disabled={busy} onClick={() => void submitProduct()}>
          {editId ? 'Update item' : 'Save item'}
        </button>
        {editId ? (
          <button type="button" className="text-btn" disabled={busy} onClick={resetForm}>
            Cancel edit
          </button>
        ) : null}
      </div>

      <h3 className="subhead">Saved items ({products.length})</h3>
      {products.length === 0 ? (
        <p className="empty">No desk products yet — load starters or add an item.</p>
      ) : (
        <ul className="desk-list">
          {products.map((item) => (
            <li key={item.id} className="desk-list-row">
              {item.image ? (
                <img
                  className="affiliate-desk-thumb"
                  src={item.image}
                  alt=""
                  loading="lazy"
                  referrerPolicy="no-referrer"
                />
              ) : (
                <span className="affiliate-desk-thumb affiliate-desk-thumb-empty" aria-hidden="true">
                  No pic
                </span>
              )}
              <div>
                <strong>
                  {item.title}
                  {!item.active ? ' (inactive)' : ''}
                  {item.featured ? ' · featured' : ''}
                </strong>
                <p className="lede tight">
                  {item.category}
                  {item.badge ? ` · ${item.badge}` : ''}
                  {item.image ? ' · photo set' : ' · missing photo'} · {item.amazonUrl}
                </p>
              </div>
              <div className="row" style={{ gap: 6, flexWrap: 'wrap' }}>
                <button type="button" className="text-btn" disabled={busy} onClick={() => fillForm(item)}>
                  Edit
                </button>
                <button type="button" className="text-btn" disabled={busy} onClick={() => void toggleActive(item.id)}>
                  {item.active ? 'Deactivate' : 'Activate'}
                </button>
                <button type="button" className="text-btn" disabled={busy} onClick={() => void removeProduct(item.id)}>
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

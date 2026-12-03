import { useMemo, useState } from 'react'
import {
  FREE_LIBRARY_CATEGORIES,
  emptyFreeLibrary,
  filterFreeResources,
  freeLibraryKey,
  publicFreeResources,
  relatedFreeResources,
  type FreeResource,
} from '../freeLibrary'
import { useLive } from '../control'
import { claimAndDownload } from '../userLibrary'
import { PageH1 } from './ui'

export function FreeLibraryScreen({
  hidden,
  focusSlug = '',
  signedIn,
  onNeedAccount,
}: {
  hidden: boolean
  focusSlug?: string
  signedIn: boolean
  onNeedAccount: () => void
}) {
  const shelf = useLive(freeLibraryKey, emptyFreeLibrary)
  const resources = publicFreeResources(shelf)
  const [category, setCategory] = useState('All')
  const [query, setQuery] = useState('')
  const [note, setNote] = useState('')
  const [busyId, setBusyId] = useState('')
  const focus = String(focusSlug || '').trim().toLowerCase()

  const filtered = useMemo(
    () => filterFreeResources(resources, category === 'All' ? '' : category, query),
    [resources, category, query],
  )
  const featured = focus
    ? filtered.find((item) => item.slug.toLowerCase() === focus || item.id.toLowerCase() === focus) ||
      resources.find((item) => item.slug.toLowerCase() === focus || item.id.toLowerCase() === focus)
    : null
  const rest = featured ? filtered.filter((item) => item.id !== featured.id) : filtered

  async function download(item: FreeResource) {
    if (!signedIn) {
      onNeedAccount()
      return
    }
    setBusyId(item.id)
    setNote('')
    try {
      const result = await claimAndDownload({
        listingId: item.id,
        title: item.title,
        seller: 'RGM Free Library',
        fileUrl: item.fileUrl,
        fileName: item.fileName || item.title,
        image: item.image,
        price: 0,
        kind: 'file',
      })
      setNote(result.message || (result.ok ? 'Download started.' : 'Download failed.'))
    } catch (error) {
      setNote(error instanceof Error ? error.message : 'Download failed.')
    } finally {
      setBusyId('')
    }
  }

  function card(item: FreeResource, detail = false) {
    const related = detail ? relatedFreeResources(resources, item) : []
    return (
      <article key={item.id} id={`free-${item.id}`} className={`free-card${detail ? ' free-card-featured' : ''}`}>
        <a className="free-media" href={`/free/${encodeURIComponent(item.slug || item.id)}`}>
          {item.image ? (
            <img src={item.image} alt="" loading="lazy" decoding="async" width={400} height={400} />
          ) : (
            <span className="free-media-fallback">{item.category}</span>
          )}
        </a>
        <div className="free-body">
          <p className="free-cat">{item.category}</p>
          <h2 className="free-title">
            <a href={`/free/${encodeURIComponent(item.slug || item.id)}`}>{item.title}</a>
          </h2>
          {item.description ? <p className="free-desc">{item.description}</p> : null}
          <p className="free-meta">
            {[item.format, item.sizeLabel].filter(Boolean).join(' · ') || 'Free download'}
          </p>
          <p className="free-license">{item.license}</p>
          <div className="free-actions">
            <button
              type="button"
              className="free-cta"
              disabled={busyId === item.id}
              onClick={() => void download(item)}
            >
              {busyId === item.id ? 'Preparing…' : 'Free download'}
            </button>
          </div>
          {related.length > 0 ? (
            <div className="free-related">
              <h3>Related free resources</h3>
              <ul>
                {related.map((row) => (
                  <li key={row.id}>
                    <a href={`/free/${encodeURIComponent(row.slug || row.id)}`}>{row.title}</a>
                  </li>
                ))}
              </ul>
            </div>
          ) : null}
        </div>
      </article>
    )
  }

  return (
    <section className="screen free-screen" hidden={hidden}>
      <header className="free-hero">
        <p className="free-kicker">Royal Grand Market · Free Digital Library</p>
        <PageH1 active={!hidden} className="free-heading">
          Free resources
        </PageH1>
        <p className="free-lead">
          Original free planners and templates. No paid unlock. Download after sign-in via secure delivery.
        </p>
      </header>

      <div className="free-toolbar">
        <div className="free-filters" role="tablist" aria-label="Free categories">
          <button type="button" role="tab" aria-selected={category === 'All'} className={category === 'All' ? 'on' : ''} onClick={() => setCategory('All')}>
            All
          </button>
          {FREE_LIBRARY_CATEGORIES.map((item) => (
            <button
              key={item}
              type="button"
              role="tab"
              aria-selected={category === item}
              className={category === item ? 'on' : ''}
              onClick={() => setCategory(item)}
            >
              {item}
            </button>
          ))}
        </div>
        <label className="free-search">
          <span className="sr-only">Search free resources</span>
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search free files…"
            autoComplete="off"
          />
        </label>
      </div>

      {note ? <p className="free-note">{note}</p> : null}

      {resources.length === 0 ? (
        <p className="free-empty">No free resources published yet. Check back after the desk adds original files.</p>
      ) : filtered.length === 0 ? (
        <p className="free-empty">No matches for this filter.</p>
      ) : (
        <div className="free-grid" role="list">
          {featured ? card(featured, true) : null}
          {rest.map((item) => card(item))}
        </div>
      )}
    </section>
  )
}

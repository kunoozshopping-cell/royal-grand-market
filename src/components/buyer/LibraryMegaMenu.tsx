import { useMemo, useState } from 'react'
import { pagePixels, readDesigns, removeDesign, saveDesign, starterLayout } from '../../designStore'
import { libraryGroups } from '../../libraryCatalog'
import { downloadPng, paintShapes } from '../../sheetPdf'
import { Icon } from '../ui'

function TemplatePreview({ title, tall = false }: { title: string; tall?: boolean }) {
  const start = starterLayout(title)
  const px = pagePixels(start.page)
  return (
    <div className={`template-preview ${tall ? 'tall' : ''}`} style={{ aspectRatio: `${px.w} / ${px.h}`, background: start.paper }}>
      {start.shapes.slice(0, 16).map((shape) => (
        <span
          key={shape.id}
          style={{
            left: `${(shape.x / px.w) * 100}%`,
            top: `${(shape.y / px.h) * 100}%`,
            width: `${(shape.w / px.w) * 100}%`,
            height: `${(shape.h / px.h) * 100}%`,
            background: shape.kind === 'text' ? 'transparent' : shape.fill,
            borderRadius: shape.kind === 'ellipse' || shape.clip === 'circle' ? '50%' : 2,
            clipPath: shape.kind === 'arrow' ? 'polygon(0 0, 86% 0, 100% 50%, 86% 100%, 0 100%)' : undefined,
            color: shape.fill,
            fontWeight: shape.bold ? 700 : 600,
          }}
        >
          {shape.kind === 'text' ? shape.text : ''}
        </span>
      ))}
    </div>
  )
}

const exploreTiles = [
  { name: 'Post', title: 'Posts', slug: 'social-media-design-posts', wash: '#f6e2d2' },
  { name: 'Story', title: 'Stories', slug: 'social-media-design-stories', wash: '#dce7f6' },
  { name: 'Resume', title: 'Resumes', slug: 'documents-resumes', wash: '#e5f0e2' },
  { name: 'Invitation', title: 'Invitations', slug: 'print-design-invitations', wash: '#f6e3ee' },
  { name: 'Logo', title: 'Logos', slug: 'logo-and-branding-logos', wash: '#efe6c8' },
  { name: 'Poster', title: 'Posters', slug: 'business-and-marketing-posters', wash: '#e4efe8' },
  { name: 'Flyer', title: 'Flyers', slug: 'business-and-marketing-flyers', wash: '#f8e6d4' },
  { name: 'Property', title: 'Property posts', slug: 'real-estate-property-posts', wash: '#efe4d4' },
  { name: 'Menu', title: 'Restaurant menus', slug: 'food-and-restaurant-restaurant-menus', wash: '#f4efe4' },
  { name: 'Collage', title: 'Photo collage', slug: 'photo-and-image-editing-photo-collage', wash: '#e8e4f6' },
]

const lookTiles = [
  { name: 'Property posts', slug: 'real-estate-property-posts' },
  { name: 'Posters', slug: 'business-and-marketing-posters' },
  { name: 'Logos', slug: 'logo-and-branding-logos' },
  { name: 'Wedding invitations', slug: 'events-wedding-invitations' },
  { name: 'Food posters', slug: 'food-and-restaurant-food-posters' },
  { name: 'Stories', slug: 'social-media-design-stories' },
]

const libraryChips = [
  { id: 'social-media-design', label: 'Social' },
  { id: 'business-and-marketing', label: 'Business' },
  { id: 'logo-and-branding', label: 'Logo' },
  { id: 'print-design', label: 'Print' },
  { id: 'documents', label: 'Documents' },
  { id: 'food-and-restaurant', label: 'Food' },
  { id: 'real-estate', label: 'Property' },
  { id: 'events', label: 'Events' },
  { id: 'string-art', label: 'String art' },
]

export function LibraryMegaMenu({ onClose, onPick }: { onClose: () => void; onPick: (slug: string) => void }) {
  const [open, setOpen] = useState<string | null>(null)
  const [chip, setChip] = useState<string | null>(null)
  const [query, setQuery] = useState('')
  const [savedTick, setSavedTick] = useState(0)
  const saved = useMemo(() => readDesigns(), [savedTick])
  const needle = query.trim().toLowerCase()
  const groups = libraryGroups
    .filter((entry) => !chip || entry.slug === chip)
    .map((entry, index) => ({
      ...entry,
      index,
      items: needle ? entry.items.filter((item) => `${entry.name} ${item.name}`.toLowerCase().includes(needle)) : entry.items,
    }))
    .filter((entry) => entry.items.length > 0)

  function duplicateItem(name: string, slug: string, group: string) {
    const made = starterLayout(name)
    const copy = `copy:${Date.now()}:${slug}`
    const stringMode = slug.startsWith('string-art-') || slug.endsWith('-string-art')
    saveDesign({
      slug: copy,
      name: `${name} copy`,
      group,
      mode: stringMode ? 'string' : 'canvas',
      paper: made.paper,
      shapes: stringMode ? [] : made.shapes,
      strands: [],
      page: made.page,
      template: slug,
      updated: Date.now(),
    })
    setSavedTick((value) => value + 1)
    onPick(copy)
  }

  return (
    <div className="library-view">
      <header className="topbar">
        <button type="button" className="icon-btn" aria-label="Back" onClick={onClose}>
          <Icon name="back" size={18} />
        </button>
        <h1 className="page-title">Library</h1>
        <span className="library-count">{libraryGroups.length}</span>
      </header>
      <div className="library-hero">
        <h2>Start a design</h2>
        <p>Pick a layout, then change the words and photos on this device.</p>
        <label className="search library-search">
          <Icon name="search" size={18} />
          <input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search layouts" aria-label="Search layouts" />
        </label>
      </div>
      {!needle && (
        <div className="library-chips" role="tablist" aria-label="Layout groups">
          <button type="button" className={!chip ? 'on' : ''} onClick={() => { setChip(null); setOpen(null) }}>All</button>
          {libraryChips.map((item) => (
            <button key={item.id} type="button" className={chip === item.id ? 'on' : ''} onClick={() => { setChip(item.id); setOpen(item.id) }}>
              {item.label}
            </button>
          ))}
        </div>
      )}
      {!needle && !chip && (
        <>
          <h2 className="subhead library-block">Explore</h2>
          <div className="explore-grid">
            {exploreTiles.map((tile) => (
              <button key={tile.slug} type="button" className="explore-tile" style={{ background: tile.wash }} onClick={() => onPick(tile.slug)}>
                <TemplatePreview title={tile.title} />
                <strong>{tile.name}</strong>
              </button>
            ))}
          </div>
          <h2 className="subhead library-block">Layouts</h2>
          <div className="look-row">
            {lookTiles.map((tile) => (
              <button key={tile.slug} type="button" className="look-card" onClick={() => onPick(tile.slug)}>
                <TemplatePreview title={tile.name} tall />
                <strong>{tile.name}</strong>
              </button>
            ))}
          </div>
        </>
      )}
      {saved.length > 0 && !needle && (
        <div className="library-saved">
          <h2 className="subhead">My designs</h2>
          {saved.map((design) => (
            <div key={design.slug} className="library-saved-row">
              <button type="button" onClick={() => onPick(design.slug)}>
                <strong>{design.name}</strong>
                <span>{design.group}</span>
              </button>
              <button
                type="button"
                aria-label={`Remove ${design.name}`}
                onClick={() => {
                  removeDesign(design.slug)
                  setSavedTick((value) => value + 1)
                }}
              >
                Remove
              </button>
            </div>
          ))}
        </div>
      )}
      {groups.length === 0 && <p className="lede library-lede">No category matches that search.</p>}
      <div className="library-grid">
        {groups.map((entry) => {
          const shown = needle.length > 0 || Boolean(chip) || open === entry.slug
          return (
            <article key={entry.slug} className={`library-card ${shown ? 'on' : ''}`}>
              <button type="button" className="library-card-hit" aria-expanded={shown} onClick={() => setOpen(shown && !needle ? null : entry.slug)}>
                <span className="library-index">{entry.index + 1}</span>
                <strong>{entry.name}</strong>
                <span>{entry.items.length}</span>
              </button>
              {shown && (
                <div className="template-grid">
                  {entry.items.map((item) => {
                    const stringMode = item.slug.startsWith('string-art-') || item.slug.endsWith('-string-art')
                    return (
                      <article key={item.slug} className="template-card">
                        <button type="button" className="template-open" onClick={() => onPick(item.slug)}>
                          <TemplatePreview title={item.name} />
                          <strong>{item.name}</strong>
                        </button>
                        <div className="template-actions">
                          <button type="button" onClick={() => onPick(item.slug)}>Customize</button>
                          <button type="button" onClick={() => duplicateItem(item.name, item.slug, entry.name)}>Duplicate</button>
                          {!stringMode && (
                            <button
                              type="button"
                              onClick={() => {
                                const made = starterLayout(item.name)
                                void paintShapes(made.shapes, made.paper, made.page).then((canvas) => downloadPng(canvas, `${item.slug}.png`))
                              }}
                            >
                              Download
                            </button>
                          )}
                        </div>
                      </article>
                    )
                  })}
                </div>
              )}
            </article>
          )
        })}
      </div>
    </div>
  )
}

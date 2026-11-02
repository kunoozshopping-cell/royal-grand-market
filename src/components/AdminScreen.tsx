import { useState } from 'react'
import { bannerLibrary, type BannerPlace, type HomeBanner } from '../data'
import { Icon, Photo } from './ui'

const places: { id: BannerPlace; label: string }[] = [
  { id: 'above', label: 'Above templates' },
  { id: 'below', label: 'Below templates' },
]

function blankBanner(): HomeBanner {
  return {
    id: `banner-${Date.now()}`,
    place: 'above',
    kicker: '',
    title: '',
    text: '',
    cta: 'Browse templates',
    image: bannerLibrary[0].image,
    live: true,
  }
}

export function AdminScreen({
  banners,
  onChange,
  onClose,
}: {
  banners: HomeBanner[]
  onChange: (banners: HomeBanner[]) => void
  onClose: () => void
}) {
  const [draft, setDraft] = useState<HomeBanner | null>(null)
  const [isNew, setIsNew] = useState(false)

  function move(id: string, direction: -1 | 1) {
    const current = banners.find((banner) => banner.id === id)
    if (!current) return
    const group = banners.filter((banner) => banner.place === current.place)
    const index = group.findIndex((banner) => banner.id === id)
    const neighbor = group[index + direction]
    if (!neighbor) return
    const next = [...banners]
    const from = next.findIndex((banner) => banner.id === id)
    const to = next.findIndex((banner) => banner.id === neighbor.id)
    ;[next[from], next[to]] = [next[to], next[from]]
    onChange(next)
  }

  function save() {
    if (!draft || !draft.title.trim()) return
    const next = { ...draft, title: draft.title.trim() }
    onChange(isNew ? [...banners, next] : banners.map((banner) => (banner.id === next.id ? next : banner)))
    setDraft(null)
  }

  return (
    <section className="screen admin">
      <header className="topbar">
        <button type="button" className="back-text" onClick={draft ? () => setDraft(null) : onClose}>
          <Icon name="back" size={18} />
          {draft ? 'Banners' : 'Home'}
        </button>
      </header>
      <h1 className="page-title admin-title">{draft ? (isNew ? 'New banner' : 'Edit banner') : 'Banner admin'}</h1>

      {!draft && (
        <>
          <p className="admin-note">Home shows only the banners you mark live. Brand promotion stays on Profile.</p>
          {places.map((place) => {
            const group = banners.filter((banner) => banner.place === place.id)
            return (
              <div key={place.id}>
                <p className="group-label">{place.label}</p>
                {group.length === 0 && <div className="notice">No banner in this spot.</div>}
                {group.map((banner, index) => (
                  <article key={banner.id} className="banner-row">
                    <div className="banner-thumb">
                      <Photo src={banner.image} alt="" />
                    </div>
                    <div>
                      <h3>{banner.title || 'Untitled'}</h3>
                      <p className="banner-meta">{banner.live ? 'Live on Home' : 'Hidden'}</p>
                      <div className="banner-actions">
                        <button
                          type="button"
                          className="tiny"
                          onClick={() => onChange(banners.map((item) => (item.id === banner.id ? { ...item, live: !item.live } : item)))}
                        >
                          {banner.live ? 'Hide' : 'Show'}
                        </button>
                        <button
                          type="button"
                          className="tiny"
                          onClick={() => {
                            setIsNew(false)
                            setDraft(banner)
                          }}
                        >
                          Edit
                        </button>
                        <button type="button" className="tiny" onClick={() => move(banner.id, -1)} disabled={index === 0}>
                          Up
                        </button>
                        <button
                          type="button"
                          className="tiny"
                          onClick={() => move(banner.id, 1)}
                          disabled={index === group.length - 1}
                        >
                          Down
                        </button>
                        <button
                          type="button"
                          className="tiny danger"
                          onClick={() => onChange(banners.filter((item) => item.id !== banner.id))}
                        >
                          Remove
                        </button>
                      </div>
                    </div>
                  </article>
                ))}
              </div>
            )
          })}
          <div className="inset end">
            <button
              type="button"
              className="btn-primary btn-block"
              onClick={() => {
                setIsNew(true)
                setDraft(blankBanner())
              }}
            >
              Add a banner
            </button>
          </div>
        </>
      )}

      {draft && (
        <form
          className="admin-form"
          onSubmit={(event) => {
            event.preventDefault()
            save()
          }}
        >
          <label className="field">
            <span>Title</span>
            <input
              value={draft.title}
              onChange={(event) => setDraft({ ...draft, title: event.target.value })}
              placeholder="The grand edit."
            />
          </label>
          <label className="field">
            <span>Small label</span>
            <input
              value={draft.kicker}
              onChange={(event) => setDraft({ ...draft, kicker: event.target.value })}
              placeholder="This week"
            />
          </label>
          <label className="field">
            <span>Line</span>
            <input
              value={draft.text}
              onChange={(event) => setDraft({ ...draft, text: event.target.value })}
              placeholder="A short line under the title"
            />
          </label>
          <label className="field">
            <span>Button</span>
            <input
              value={draft.cta}
              onChange={(event) => setDraft({ ...draft, cta: event.target.value })}
              placeholder="Browse templates"
            />
          </label>
          <div className="field">
            <span>Place on Home</span>
            <div className="seg">
              {places.map((place) => (
                <button
                  key={place.id}
                  type="button"
                  className={draft.place === place.id ? 'on' : ''}
                  onClick={() => setDraft({ ...draft, place: place.id })}
                >
                  {place.id === 'above' ? 'Above' : 'Below'}
                </button>
              ))}
            </div>
          </div>
          <div className="field">
            <span>Picture</span>
            <div className="photo-picks">
              {bannerLibrary.map((shot) => (
                <button
                  key={shot.label}
                  type="button"
                  className={`photo-pick ${draft.image === shot.image ? 'on' : ''}`}
                  onClick={() => setDraft({ ...draft, image: shot.image })}
                >
                  <Photo src={shot.image} alt="" />
                  <span>{shot.label}</span>
                </button>
              ))}
            </div>
          </div>
          <label className="field">
            <span>Or paste an image link</span>
            <input
              value={draft.image}
              onChange={(event) => setDraft({ ...draft, image: event.target.value })}
              placeholder="https://"
            />
          </label>
          <button type="button" className={`tiny ${draft.live ? 'on' : ''}`} onClick={() => setDraft({ ...draft, live: !draft.live })}>
            {draft.live ? 'Live when saved' : 'Hidden when saved'}
          </button>
          <button type="submit" className="btn-primary btn-block" disabled={!draft.title.trim()}>
            Save banner
          </button>
        </form>
      )}
    </section>
  )
}

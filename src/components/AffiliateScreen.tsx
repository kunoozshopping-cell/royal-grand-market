import { useMemo, useState } from 'react'
import {
  AFFILIATE_FILTERS,
  AMAZON_DISCLOSURE,
  amazonAffiliateKey,
  amazonTaggedUrl,
  emptyAmazonShelf,
  filterAffiliateProducts,
  publicAmazonProducts,
  type AffiliateFilter,
  type AmazonAffiliateProduct,
} from '../amazonAffiliate'
import { useLive } from '../control'
import { PageH1 } from './ui'

type CategoryKind = 'kitchen' | 'home' | 'digital'

function categoryKind(category: string): CategoryKind {
  const cat = String(category || '').toLowerCase()
  if (cat.includes('kitchen')) return 'kitchen'
  if (cat.includes('home') || cat.includes('desk') || cat.includes('creator')) return 'home'
  return 'digital'
}

function categoryLabel(kind: CategoryKind) {
  if (kind === 'kitchen') return 'Kitchen'
  if (kind === 'home') return 'Home'
  return 'Digital'
}

function CategoryVisual({ category }: { category: string }) {
  const kind = categoryKind(category)
  return (
    <div className={`affiliate-fallback affiliate-fallback-${kind}`} aria-hidden="true">
      <span className="affiliate-fallback-icon">
        {kind === 'kitchen' ? (
          <svg viewBox="0 0 24 24" width="36" height="36">
            <path
              fill="currentColor"
              d="M7 3v8a2 2 0 0 0 2 2v8h2V3H9zm8 0c-1.1 0-2 .9-2 2v7c0 1.1.9 2 2 2v7h2V5c0-1.1-.9-2-2-2z"
            />
          </svg>
        ) : kind === 'home' ? (
          <svg viewBox="0 0 24 24" width="36" height="36">
            <path fill="currentColor" d="M12 3 4 9v12h5v-7h6v7h5V9z" />
          </svg>
        ) : (
          <svg viewBox="0 0 24 24" width="36" height="36">
            <path fill="currentColor" d="M4 5h16v2H4zm2 4h12v2H6zm-2 4h16v2H4zm2 4h12v2H6z" />
          </svg>
        )}
      </span>
      <span className="affiliate-fallback-label">{categoryLabel(kind)}</span>
    </div>
  )
}

export function AffiliateScreen({ hidden, focusId = '' }: { hidden: boolean; focusId?: string }) {
  const shelf = useLive(amazonAffiliateKey, emptyAmazonShelf)
  const products = publicAmazonProducts(shelf)
  const tag = String(shelf?.associateTag || '').trim()
  const [filter, setFilter] = useState<AffiliateFilter>('All')
  const [query, setQuery] = useState('')
  const [brokenImages, setBrokenImages] = useState<Record<string, boolean>>({})
  const focus = String(focusId || '').trim()

  const filtered = useMemo(() => filterAffiliateProducts(products, filter, query), [products, filter, query])
  const featured = focus ? filtered.find((item) => item.id === focus) || products.find((item) => item.id === focus) : null
  const rest = featured ? filtered.filter((item) => item.id !== featured.id) : filtered

  function card(item: AmazonAffiliateProduct, featuredCard = false) {
    const href = amazonTaggedUrl(item.amazonUrl, tag)
    const bullets = (item.highlights?.length ? item.highlights : item.blurb ? [item.blurb] : []).slice(0, 3)
    const imageUrl = String(item.image || '').trim()
    const showImage = Boolean(imageUrl) && !brokenImages[item.id]
    const detailHref = `/affiliate/${encodeURIComponent(item.id)}`

    return (
      <article
        key={item.id}
        id={`aff-${item.id}`}
        className={`affiliate-card${featuredCard ? ' affiliate-card-featured' : ''}`}
        role="listitem"
      >
        <a className="affiliate-media" href={detailHref} aria-label={item.title}>
          {showImage ? (
            <img
              src={imageUrl}
              alt=""
              loading="lazy"
              decoding="async"
              referrerPolicy="no-referrer"
              width={400}
              height={400}
              onError={() => setBrokenImages((current) => ({ ...current, [item.id]: true }))}
            />
          ) : (
            <CategoryVisual category={item.category} />
          )}
        </a>
        <div className="affiliate-body">
          <div className="affiliate-meta">
            <p className="affiliate-cat">{item.category}</p>
            {item.badge ? <span className="affiliate-badge">{item.badge}</span> : null}
          </div>
          <h2 className="affiliate-card-title">
            <a href={detailHref}>{item.title}</a>
          </h2>
          {item.blurb ? <p className="affiliate-blurb">{item.blurb}</p> : null}
          {bullets.length > 0 ? (
            <ul className="affiliate-bullets">
              {bullets.map((line) => (
                <li key={line}>{line}</li>
              ))}
            </ul>
          ) : null}
          <div className="affiliate-actions">
            <a className="affiliate-cta" href={href} target="_blank" rel="nofollow sponsored noopener noreferrer">
              View on Amazon
            </a>
          </div>
        </div>
      </article>
    )
  }

  return (
    <section className="screen affiliate-screen" hidden={hidden}>
      <header className="affiliate-hero">
        <p className="affiliate-kicker">Royal Grand Market · Affiliate Picks</p>
        <PageH1 active={!hidden} className="affiliate-title">
          Affiliate
        </PageH1>
        <p className="affiliate-lead">
          Curated Amazon physical products for kitchen, home, and digital creators. RGM digital downloads stay on the
          Buy tab.
        </p>
        <p className="affiliate-disclosure">{AMAZON_DISCLOSURE}</p>
      </header>

      <div className="affiliate-toolbar">
        <div className="affiliate-filters" role="tablist" aria-label="Affiliate categories">
          {AFFILIATE_FILTERS.map((item) => (
            <button
              key={item}
              type="button"
              role="tab"
              aria-selected={filter === item}
              className={filter === item ? 'on' : ''}
              onClick={() => setFilter(item)}
            >
              {item}
            </button>
          ))}
        </div>
        <label className="affiliate-search">
          <span className="sr-only">Search affiliate picks</span>
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search picks…"
            autoComplete="off"
          />
        </label>
      </div>

      {filtered.length === 0 ? (
        <p className="affiliate-empty">No picks match this filter. Try All or clear search.</p>
      ) : (
        <div className="affiliate-grid" role="list">
          {featured && (filter === 'All' || filtered.some((item) => item.id === featured.id))
            ? card(featured, true)
            : null}
          {rest.map((item) => card(item))}
        </div>
      )}

      <footer className="affiliate-foot">
        <p>{AMAZON_DISCLOSURE}</p>
        <p>
          <strong>Buy</strong> = RGM digital files. <strong>Affiliate</strong> = Amazon physical products.
        </p>
      </footer>
    </section>
  )
}

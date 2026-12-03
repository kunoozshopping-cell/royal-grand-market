import { useMemo, useState } from 'react'
import {
  DISCOVER_CATEGORIES,
  cleanCreatorPosts,
  cleanPostSaves,
  creatorPostsKey,
  emptyCreatorPosts,
  emptyPostSaves,
  filterDiscoverPosts,
  postSavesKey,
  publicDiscoverPosts,
  rotateDiscoverFeed,
  type CreatorPost,
} from '../creatorPosts'
import {
  analyticsEventsKey,
  buildAnalyticsEvent,
  cleanAnalyticsEvents,
  emptyAnalyticsEvents,
} from '../creatorAnalytics'
import {
  cleanCreatorWebsites,
  creatorWebsitesKey,
  emptyCreatorWebsites,
  isHttpsUrl,
  verifiedSiteForCreator,
} from '../creatorWebsites'
import { readJson, useLive, writeJson } from '../control'
import { allowAction } from '../rateLimit'
import { pushDocument } from '../supabaseClient'

function pinDestination(post: CreatorPost, sites: ReturnType<typeof cleanCreatorWebsites>) {
  if (post.websiteUrl && isHttpsUrl(post.websiteUrl)) return post.websiteUrl
  const linked = verifiedSiteForCreator(sites, post.creatorId, post.creatorHandle)
  return linked?.url && isHttpsUrl(linked.url) ? linked.url : ''
}

function siteHost(url: string) {
  try {
    return new URL(url).hostname.replace(/^www\./, '')
  } catch {
    return ''
  }
}

export function DiscoverFeed({
  signedIn,
  buyerEmail,
  onNeedAccount,
  onOpenProduct,
}: {
  signedIn: boolean
  buyerEmail: string
  onNeedAccount: () => void
  onOpenProduct?: (productId: string) => void
}) {
  const postsRaw = useLive(creatorPostsKey, emptyCreatorPosts, { idle: true })
  const savesRaw = useLive(postSavesKey, emptyPostSaves, { idle: true })
  const sitesRaw = useLive(creatorWebsitesKey, emptyCreatorWebsites, { idle: true })
  const [category, setCategory] = useState('All')
  const [query, setQuery] = useState('')
  const [shareNote, setShareNote] = useState('')

  const sites = useMemo(() => cleanCreatorWebsites(sitesRaw), [sitesRaw])
  const posts = useMemo(() => {
    const approved = publicDiscoverPosts(cleanCreatorPosts(postsRaw))
    return rotateDiscoverFeed(filterDiscoverPosts(approved, category, query), 60)
  }, [postsRaw, category, query])

  const saves = cleanPostSaves(savesRaw)
  const email = buyerEmail.trim().toLowerCase()

  async function track(partial: Parameters<typeof buildAnalyticsEvent>[0]) {
    if (!allowAction(`analytics:${partial.type}:${partial.postId || partial.listingId || 'x'}`, 8, 60_000)) return
    const event = buildAnalyticsEvent(partial)
    if (!event) return
    const current = cleanAnalyticsEvents(readJson(analyticsEventsKey, emptyAnalyticsEvents))
    const next = [...current, event].slice(-5000)
    writeJson(analyticsEventsKey, next)
    void pushDocument(analyticsEventsKey, next)
  }

  function openCreatorWebsite(post: CreatorPost) {
    const dest = pinDestination(post, sites)
    if (!dest) return false
    void track({
      type: 'website_click',
      creatorId: post.creatorId,
      creatorHandle: post.creatorHandle,
      postId: post.id,
    })
    window.open(dest, '_blank', 'noopener,noreferrer')
    return true
  }

  async function toggleSave(post: CreatorPost) {
    if (!signedIn || !email) {
      onNeedAccount()
      return
    }
    const existing = saves.find((row) => row.postId === post.id && row.email === email)
    const next = existing
      ? saves.filter((row) => row.id !== existing.id)
      : [
          ...saves,
          {
            id: `${post.id}|${email}`,
            postId: post.id,
            email,
            savedAt: new Date().toISOString(),
          },
        ]
    writeJson(postSavesKey, next)
    void pushDocument(postSavesKey, next)
    if (!existing) {
      void track({
        type: 'save',
        creatorId: post.creatorId,
        creatorHandle: post.creatorHandle,
        postId: post.id,
      })
    }
  }

  async function sharePost(post: CreatorPost) {
    const url = `${window.location.origin}/?discover=${encodeURIComponent(post.id)}`
    try {
      if (navigator.share) {
        await navigator.share({ title: post.title, text: post.description, url })
      } else {
        await navigator.clipboard.writeText(url)
        setShareNote('Link copied.')
        window.setTimeout(() => setShareNote(''), 2000)
      }
    } catch {
      setShareNote('Share cancelled.')
      window.setTimeout(() => setShareNote(''), 2000)
    }
  }

  if (posts.length === 0 && category === 'All' && !query.trim()) {
    return (
      <section className="discover-feed" aria-label="Discover">
        <div className="section-head">
          <h3>Discover</h3>
        </div>
        <p className="discover-empty">
          Creators connect a website, publish RGM Home pins, and reach buyers fairly. When a pin is approved, tapping it
          opens the creator’s site — RGM keeps Save on-platform.
        </p>
      </section>
    )
  }

  return (
    <section className="discover-feed" aria-label="Discover">
      <div className="section-head discover-head">
        <div>
          <h3>Discover</h3>
          <p className="discover-lead">
            Tap a pin → creator’s verified website. Fair rotation. Save stays on RGM.
          </p>
        </div>
        <span className="discover-count" aria-live="polite">
          {posts.length} pin{posts.length === 1 ? '' : 's'}
        </span>
      </div>
      <div className="discover-toolbar">
        <div className="discover-filters" role="tablist" aria-label="Discover categories">
          {DISCOVER_CATEGORIES.map((item) => (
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
        <label className="discover-search">
          <span className="sr-only">Search discover</span>
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search creators, pins, sites…"
            autoComplete="off"
          />
        </label>
      </div>
      {shareNote ? <p className="discover-note">{shareNote}</p> : null}
      {posts.length === 0 ? (
        <p className="discover-empty">No posts match this filter.</p>
      ) : (
        <div className="discover-masonry">
          {posts.map((post) => {
            const saved = saves.some((row) => row.postId === post.id && row.email === email)
            const dest = pinDestination(post, sites)
            const host = dest ? siteHost(dest) : ''
            return (
              <article key={post.id} className="discover-card" id={`discover-${post.id}`}>
                <button
                  type="button"
                  className="discover-media discover-media-hit"
                  aria-label={dest ? `Open ${post.title} on ${host || 'creator website'}` : post.title}
                  onClick={() => {
                    void track({
                      type: 'view',
                      creatorId: post.creatorId,
                      creatorHandle: post.creatorHandle,
                      postId: post.id,
                    })
                    if (dest) {
                      openCreatorWebsite(post)
                      return
                    }
                    if (post.productId && onOpenProduct) {
                      void track({
                        type: 'product_click',
                        creatorId: post.creatorId,
                        creatorHandle: post.creatorHandle,
                        postId: post.id,
                        listingId: post.productId,
                      })
                      onOpenProduct(post.productId)
                    }
                  }}
                >
                  <img
                    src={post.imageUrl}
                    alt=""
                    loading="lazy"
                    decoding="async"
                    onLoad={() => {
                      void track({
                        type: 'impression',
                        creatorId: post.creatorId,
                        creatorHandle: post.creatorHandle,
                        postId: post.id,
                      })
                    }}
                  />
                  <span className={`discover-label discover-label-${post.label}`}>{post.label}</span>
                  {host ? <span className="discover-dest-chip">{host}</span> : null}
                </button>
                <div className="discover-body">
                  <h4>
                    {dest ? (
                      <button type="button" className="discover-title-link" onClick={() => openCreatorWebsite(post)}>
                        {post.title}
                      </button>
                    ) : (
                      post.title
                    )}
                  </h4>
                  {post.description ? <p>{post.description}</p> : null}
                  <p className="discover-creator">
                    {post.creatorHandle ? (
                      <a href={`/@${encodeURIComponent(post.creatorHandle)}`}>@{post.creatorHandle}</a>
                    ) : (
                      post.creatorName
                    )}
                    · {post.category}
                    {host ? ` · ${host}` : ''}
                  </p>
                  <div className="discover-actions">
                    <button type="button" className="text-btn" onClick={() => void toggleSave(post)}>
                      {saved ? 'Saved' : 'Save'}
                    </button>
                    <button type="button" className="text-btn" onClick={() => void sharePost(post)}>
                      Share
                    </button>
                    {dest ? (
                      <button type="button" className="discover-cta-site" onClick={() => openCreatorWebsite(post)}>
                        Visit website
                      </button>
                    ) : null}
                    {post.productId && onOpenProduct ? (
                      <button
                        type="button"
                        className="text-btn"
                        onClick={() => {
                          void track({
                            type: 'product_click',
                            creatorId: post.creatorId,
                            creatorHandle: post.creatorHandle,
                            postId: post.id,
                            listingId: post.productId,
                          })
                          onOpenProduct(post.productId!)
                        }}
                      >
                        View on RGM
                      </button>
                    ) : null}
                  </div>
                </div>
              </article>
            )
          })}
        </div>
      )}
    </section>
  )
}

import { useEffect, useRef, useState } from 'react'
import { dealPin, defaultFeed, deletedVideosKey, emptyIds, feedKey, filmsKey, followsKey, liveFeed, rankFeed, readJson, shopPin, subscriptionsKey, toggleSubscription, useLive, writeJson, type ChannelSubscription } from '../control'
import { accountRequiredMessage, addVideoComment, emptyVideoComments, emptyVideoLikes, toggleVideoLike, videoCommentsKey, videoLikesKey } from '../videoTalk'
import { compact, initials, listings, money, shorts, templates, toneFor, type Short, type Uploaded } from '../data'
import { publicVideosKey, type SharedVideo } from '../mediaSync'
import { downloadFilm } from '../filmStore'
import { recordWatch, useWatchLog, viewsFor } from '../watchLog'
import { adsKey, liveOfficialShorts, starterShops, useGovernance } from '../governance'
import { dealsKey, starterAds, starterDeals } from './CreatorStudio'
import { asShopListing, sellerListingsKey, type SellerFileListing } from '../sellerFiles'
import { FilmClip, OfficialMark, RgmBadge } from './FilmClip'
import { ShortsActionOverlay } from './shorts/ShortsActionOverlay'
import { BlueTick, Icon, Overlay, Photo, Sheet } from './ui'
import { sitePath } from '../siteUrl'

function handleOf(name: string) {
  return `@${name.toLowerCase().replace(/[^a-z0-9]+/g, '')}`
}

export function ShortsScreen({
  hidden,
  uploads = [],
  channelName = 'Creator',
  viewerEmail = '',
  onOpenTemplate,
  onOpenShop,
  onOpenLong,
  onToast,
}: {
  hidden: boolean
  uploads?: Uploaded[]
  channelName?: string
  viewerEmail?: string
  onOpenTemplate: (id: string) => void
  onOpenShop: (name: string) => void
  onOpenLong: (id: string) => void
  onToast: (text: string) => void
}) {
  const [feed, setFeed] = useState<'foryou' | 'following'>('foryou')
  const [saved, setSaved] = useState<Record<string, boolean>>({})
  const [reposted, setReposted] = useState<Record<string, boolean>>({})
  const [follows, setFollows] = useState<string[]>(() => {
    const saved = readJson<string[]>(followsKey, [])
    return Array.isArray(saved) ? saved : []
  })
  const [commentFor, setCommentFor] = useState<string | null>(null)
  const videoLikes = useLive(videoLikesKey, emptyVideoLikes)
  const videoComments = useLive(videoCommentsKey, emptyVideoComments)
  const [draft, setDraft] = useState('')
  const [searchOpen, setSearchOpen] = useState(false)
  const [query, setQuery] = useState('')
  const [creatorOpen, setCreatorOpen] = useState<string | null>(null)
  const [creatorTab, setCreatorTab] = useState<'videos' | 'templates'>('videos')

  const hiddenFilms = useLive(filmsKey, emptyIds)
  const sharedVideos = useLive(publicVideosKey, [] as SharedVideo[])
  const deletedIds = useLive(deletedVideosKey, [] as string[])
  const subscriptions = useLive(subscriptionsKey, [] as ChannelSubscription[])
  const gone = new Set(Array.isArray(deletedIds) ? deletedIds : [])
  const feedRank = liveFeed(useLive(feedKey, defaultFeed))
  useEffect(() => {
    function sync() {
      const saved = readJson<string[]>(followsKey, [])
      setFollows(Array.isArray(saved) ? saved : [])
    }
    window.addEventListener('rgm-follows', sync)
    window.addEventListener('storage', sync)
    return () => {
      window.removeEventListener('rgm-follows', sync)
      window.removeEventListener('storage', sync)
    }
  }, [])
  const { videos, closedChannels, verified, films, shops, copyrights } = useGovernance()
  const ads = useLive(adsKey, starterAds)
  const deals = useLive(dealsKey, starterDeals)
  const sellerRows = useLive(sellerListingsKey, [] as SellerFileListing[])
  const blocked = new Set(videos.filter((item) => item.status !== 'live').map((item) => item.id))
  const uploadedShorts: Short[] = uploads
    .filter((item) => item.kind === 'Short')
    .map((item) => ({
      id: item.id,
      creator: channelName,
      caption: item.title,
      likes: item.likes ?? 0,
      comments: 0,
      saves: 0,
      reposts: 0,
      image: item.thumb || '',
      tone: toneFor(channelName),
      templateId: '',
      audio: item.title,
      videoKey: item.videoKey,
      videoUrl: item.videoUrl,
    }))
  const sharedShorts: Short[] = (Array.isArray(sharedVideos) ? sharedVideos : [])
    .filter((item) => item.kind === 'Short' && item.videoUrl)
    .map((item) => ({
      id: item.id,
      creator: item.channel,
      caption: item.title,
      likes: 0,
      comments: 0,
      saves: 0,
      reposts: 0,
      image: item.thumb,
      tone: toneFor(item.channel),
      templateId: '',
      audio: item.title,
      videoUrl: item.videoUrl,
    }))
  const seenShorts = new Set<string>()
  const liveShorts = [...uploadedShorts, ...sharedShorts, ...liveOfficialShorts(films), ...shorts].filter(
    (item) => {
      if (seenShorts.has(item.id)) return false
      seenShorts.add(item.id)
      return !gone.has(item.id) && !hiddenFilms.includes(item.id) && !blocked.has(item.id) && !copyrights.has(item.id) && !closedChannels.includes(item.creator.toLowerCase())
    },
  )
  const followedNames = new Set(follows.map((name) => name.toLowerCase()))
  const rankedShorts = rankFeed(liveShorts, feedRank)
  const needle = query.trim().toLowerCase()
  const visible = (feed === 'foryou' ? rankedShorts : rankedShorts.filter((item) => followedNames.has(item.creator.toLowerCase()))).filter((item) => {
    if (!needle) return true
    return `${item.caption} ${item.creator} ${item.audio}`.toLowerCase().includes(needle)
  })
  const sellerTemplates = (Array.isArray(sellerRows) ? sellerRows : []).map(asShopListing)
  type Spot =
    | { kind: 'shop'; id: string; name: string }
    | { kind: 'deal'; id: string; title: string; text: string; href: string }
    | { kind: 'ad'; id: string; title: string; text: string; href: string; video: boolean }
    | { kind: 'file'; id: string; title: string; seller: string }
  const spots: Spot[] = []
  if (feed === 'foryou') {
    for (const pin of feedRank.trending) {
      if (pin.startsWith('name:')) continue
      if (pin.startsWith('shop:')) {
        const shop = (Array.isArray(shops) ? shops : starterShops).find((item) => shopPin(item.name) === pin && item.status !== 'blocked' && item.status !== 'rejected')
        if (shop) spots.push({ kind: 'shop', id: pin, name: shop.name })
        continue
      }
      if (pin.startsWith('deal:')) {
        const deal = (Array.isArray(deals) ? deals : starterDeals).find((item) => dealPin(item.id) === pin)
        if (deal) spots.push({ kind: 'deal', id: pin, title: deal.brand, text: deal.deliverable, href: deal.draft.startsWith('https://') ? deal.draft : '' })
        continue
      }
      const ad = (Array.isArray(ads) ? ads : []).find((item) => item.id === pin)
      if (ad) {
        spots.push({ kind: 'ad', id: pin, title: ad.name, text: ad.website, href: ad.destination || ad.website, video: ad.goal === 'Video mention sponsorship' })
        continue
      }
      const template = [...listings, ...sellerTemplates].find((item) => item.id === pin)
      if (template && !copyrights.has(template.id)) spots.push({ kind: 'file', id: pin, title: template.title, seller: template.seller })
    }
  }
  const active = liveShorts.find((item) => item.id === commentFor)

  const scrollerRef = useRef<HTMLDivElement>(null)
  const hiddenRef = useRef(hidden)
  hiddenRef.current = hidden
  const [playingId, setPlayingId] = useState('')
  const playingRef = useRef('')

  const visibleKey = visible.map((item) => item.id).join('|')
  useEffect(() => {
    const root = scrollerRef.current
    if (!root || !hidden) return
    root.querySelectorAll('video').forEach((video) => {
      video.dataset.live = '0'
      video.pause()
      video.muted = true
    })
  }, [hidden])

  useEffect(() => {
    const scroller = scrollerRef.current
    if (!scroller) return
    const feed: HTMLDivElement = scroller
    function settle() {
      if (hiddenRef.current) {
        feed.querySelectorAll('video').forEach((video) => {
          video.dataset.live = '0'
          video.pause()
          video.muted = true
        })
        return
      }
      const box = feed.getBoundingClientRect()
      const mid = box.top + box.height / 2
      const pick: { node: HTMLElement | null; dist: number } = { node: null, dist: Number.POSITIVE_INFINITY }
      feed.querySelectorAll<HTMLElement>('[data-film]').forEach((slide) => {
        const rect = slide.getBoundingClientRect()
        const dist = Math.abs(rect.top + rect.height / 2 - mid)
        if (dist < pick.dist) {
          pick.dist = dist
          pick.node = slide
        }
      })
      const id = pick.node?.dataset.film
      if (id && id !== playingRef.current && pick.dist < box.height * 0.5) {
        playingRef.current = id
        setPlayingId(id)
        recordWatch(id)
      }
      feed.querySelectorAll('video').forEach((video) => {
        const keep = video.closest('[data-film]') === pick.node
        if (!keep) {
          video.dataset.live = '0'
          video.pause()
          video.muted = true
          return
        }
        if (!(video.paused && video.dataset.live === '0')) video.dataset.live = '1'
      })
    }
    settle()
    scroller.addEventListener('scroll', settle, { passive: true })
    const observer = new IntersectionObserver(() => settle(), { root: scroller, threshold: [0.5, 0.75] })
    scroller.querySelectorAll<HTMLElement>('[data-film]').forEach((node) => observer.observe(node))
    return () => {
      scroller.removeEventListener('scroll', settle)
      observer.disconnect()
    }
  }, [visibleKey, hidden])

  async function saveVideo(id: string, title: string, videoUrl?: string, videoKey?: string) {
    const savedFile = await downloadFilm(title, videoUrl, videoKey || id)
    onToast(savedFile ? 'Download started' : 'This video is not ready to download.')
  }

  function openCreator(name: string) {
    setCreatorTab('videos')
    setCreatorOpen(name)
  }

  function playFromList(id: string, kind: string) {
    setCreatorOpen(null)
    if (kind === 'Long') {
      onOpenLong(id)
      return
    }
    setPlayingId(id)
    scrollerRef.current?.querySelector(`[data-film="${CSS.escape(id)}"]`)?.scrollIntoView({ block: 'start' })
  }

  function toggleFollow(creator: string) {
    setFollows((prev) => {
      const has = prev.some((name) => name.toLowerCase() === creator.toLowerCase())
      const next = has ? prev.filter((name) => name.toLowerCase() !== creator.toLowerCase()) : [creator, ...prev]
      writeJson(followsKey, next)
      return next
    })
  }

  return (
    <section className="screen screen-shorts" hidden={hidden}>
      <div className="short-tabs">
        <button type="button" className={feed === 'following' ? 'on' : ''} onClick={() => setFeed('following')}>
          Following
        </button>
        <button type="button" className={feed === 'foryou' ? 'on' : ''} onClick={() => setFeed('foryou')}>
          For You
        </button>
        <button type="button" className="find" aria-label="Search" onClick={() => setSearchOpen((open) => !open)}>
          <Icon name="search" size={16} />
        </button>
      </div>
      {searchOpen && (
        <label className="short-find">
          <input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search videos" aria-label="Search videos" />
        </label>
      )}

      <div className="shorts-scroller" ref={scrollerRef}>
        {spots.map((spot) => (
          <article key={spot.id} className="short-slide short-spot">
            <p className="kicker">{spot.kind === 'shop' ? 'Shop' : spot.kind === 'deal' ? 'Brand deal' : spot.kind === 'ad' ? (spot.video ? 'Brand video' : 'Brand website') : 'Template'}</p>
            <h2>{spot.kind === 'shop' ? spot.name : spot.title}</h2>
            {spot.kind === 'shop' ? (
              <button type="button" onClick={() => onOpenShop(spot.name)}>
                Open shop
              </button>
            ) : spot.kind === 'file' ? (
              <button type="button" onClick={() => onOpenTemplate(spot.id)}>
                Open file
              </button>
            ) : spot.href ? (
              <a href={spot.href}>{spot.kind === 'deal' ? spot.text : 'Open'}</a>
            ) : (
              <p>{spot.kind === 'deal' ? spot.text : spot.text}</p>
            )}
          </article>
        ))}
        {visible.length === 0 && spots.length === 0 && (
          <article className="short-slide short-empty">
            <p>{feed === 'following' ? 'Follow a creator. Their films will sit here.' : 'No films in this feed.'}</p>
            {feed === 'following' && (
              <button type="button" onClick={() => setFeed('foryou')}>
                Back to For You
              </button>
            )}
          </article>
        )}
        {visible.map((item) => {
          const currentId = visible.some((row) => row.id === playingId) ? playingId : visible[0]?.id
          const playing = !hidden && !creatorOpen && item.id === currentId
          const linked = templates.find((template) => template.id === item.templateId)
          const who = viewerEmail.trim().toLowerCase()
          const likes = Array.isArray(videoLikes) ? videoLikes : []
          const notes = (Array.isArray(videoComments) ? videoComments : []).filter((row) => row.filmId === item.id)
          const isLiked = likes.some((row) => row.filmId === item.id && row.email === who)
          const isSaved = saved[item.id] ?? false
          const isReposted = reposted[item.id] ?? false
          const isFollowed = followedNames.has(item.creator.toLowerCase())
          const commentCount = notes.length
          return (
            <article key={item.id} className="short-slide" data-film={item.id} style={{ background: item.tone }}>
              {item.videoUrl || item.videoKey ? (
                <FilmClip filmId={item.videoKey} videoUrl={item.videoUrl} poster={item.image} mode="short" active={playing} />
              ) : (
                <Photo src={item.image} alt="" />
              )}
              <RgmBadge />
              <div className="short-shade" />
              <div className="short-copy">
                <div className="creator-row">
                  <button type="button" className="name-hit" onClick={() => openCreator(item.creator)}>
                    {item.creator === 'RGM Official' ? 'RGM Official' : handleOf(item.creator)}
                    <BlueTick on={verified.has(item.creator.toLowerCase())} />
                  </button>
                  <button
                    type="button"
                    className={`follow ${isFollowed ? 'on' : ''}`}
                    onClick={() => toggleFollow(item.creator)}
                  >
                    {isFollowed ? 'Following' : 'Follow'}
                  </button>
                </div>
                <p>{item.caption}</p>
                <em className="audio">{item.audio}</em>
                {linked && (
                  <button type="button" className="link-pill" onClick={() => onOpenTemplate(linked.id)}>
                    File · {linked.title}
                  </button>
                )}
              </div>
              <ShortsActionOverlay
                viewerEmail={viewerEmail}
                viewerName={channelName}
                avatar={
                  <div className="dp-wrap">
                    <button type="button" className="dp" aria-label={item.creator} onClick={() => openCreator(item.creator)}>
                      <CreatorFace name={item.creator} image={sellerFace(item.creator, sellerTemplates)} />
                    </button>
                    {!isFollowed && (
                      <button type="button" className="follow-plus" aria-label={`Follow ${item.creator}`} onClick={() => toggleFollow(item.creator)}>
                        <Icon name="plus" size={12} />
                      </button>
                    )}
                  </div>
                }
                filmId={item.id}
                title={item.caption}
                liked={isLiked}
                likeCount={compact(likes.filter((row) => row.filmId === item.id).length)}
                commentCount={compact(commentCount)}
                saved={isSaved}
                saveCount={compact(item.saves + (isSaved ? 1 : 0))}
                onLike={() => {
                  if (!who) {
                    onToast(accountRequiredMessage)
                    return
                  }
                  void toggleVideoLike(item.id, who)
                }}
                onComment={() => {
                  if (!who) {
                    onToast(accountRequiredMessage)
                    return
                  }
                  setCommentFor(item.id)
                }}
                onSave={() => {
                  setSaved((prev) => ({ ...prev, [item.id]: !isSaved }))
                  onToast(isSaved ? 'Removed from saved' : 'Saved')
                }}
                onDownload={() => void saveVideo(item.id, item.caption, item.videoUrl, item.videoKey)}
                onRepost={() => {
                  setReposted((prev) => ({ ...prev, [item.id]: !isReposted }))
                  onToast(isReposted ? 'Repost removed' : 'Reposted')
                }}
                onCopy={() => {
                  const slug = item.creator.toLowerCase().replace(/[^a-z0-9]+/g, '') || 'rgm'
                  void navigator.clipboard.writeText(sitePath(`/@${slug}`)).then(
                    () => onToast('Link copied'),
                    () => onToast('Could not copy the link'),
                  )
                }}
                onToast={onToast}
              />
            </article>
          )
        })}
      </div>

      {creatorOpen && (
        <Overlay>
          <Sheet title={creatorOpen} onClose={() => setCreatorOpen(null)}>
            <div className="creator-sub">
              <span className="channel-dp">
                <CreatorFace name={creatorOpen} image={sellerFace(creatorOpen, sellerTemplates)} />
              </span>
              <button
                type="button"
                className={`sub ${(Array.isArray(subscriptions) ? subscriptions : []).some((item) => item.channel.toLowerCase() === creatorOpen.toLowerCase() && item.email === viewerEmail.toLowerCase()) ? 'on' : ''}`}
                onClick={() => {
                  if (creatorOpen.toLowerCase() === channelName.toLowerCase()) {
                    onToast('Other users subscribe to you from their own account.')
                    return
                  }
                  void toggleSubscription(creatorOpen, viewerEmail).then((next) => {
                    onToast(next ? `Subscribed to ${creatorOpen}` : `Left ${creatorOpen}`)
                  })
                }}
              >
                {(Array.isArray(subscriptions) ? subscriptions : []).some((item) => item.channel.toLowerCase() === creatorOpen.toLowerCase() && item.email === viewerEmail.toLowerCase())
                  ? 'Subscribed'
                  : 'Subscribe'}
              </button>
              <button
                type="button"
                className="btn-line"
                onClick={() => {
                  const key = creatorOpen.toLowerCase()
                  const shop = (Array.isArray(shops) ? shops : []).find(
                    (item) =>
                      item.status !== 'blocked' &&
                      item.status !== 'rejected' &&
                      (item.name.toLowerCase() === key || (item.channelName ?? '').toLowerCase() === key || item.owner.toLowerCase() === key),
                  )
                  if (!shop) {
                    onToast('This user has not opened a shop.')
                    return
                  }
                  setCreatorOpen(null)
                  onOpenShop(shop.name)
                }}
              >
                Seller
              </button>
            </div>
            <div className="seg">
              <button type="button" className={creatorTab === 'videos' ? 'on' : ''} onClick={() => setCreatorTab('videos')}>
                Videos {creatorFilmRows(creatorOpen, liveShorts, Array.isArray(sharedVideos) ? sharedVideos : [], uploads, channelName).length}
              </button>
              <button type="button" className={creatorTab === 'templates' ? 'on' : ''} onClick={() => setCreatorTab('templates')}>
                Templates {sellerTemplates.filter((item) => item.seller.toLowerCase() === creatorOpen.toLowerCase()).length}
              </button>
            </div>
            {creatorTab === 'videos' ? (
              <CreatorVideos
                name={creatorOpen}
                shorts={liveShorts}
                shared={(Array.isArray(sharedVideos) ? sharedVideos : []).filter((item) => !gone.has(item.id))}
                uploads={uploads.filter((item) => !gone.has(item.id))}
                channelName={channelName}
                onOpen={playFromList}
              />
            ) : (
              <CreatorTemplates
                name={creatorOpen}
                templates={sellerTemplates}
                onOpen={(id) => {
                  setCreatorOpen(null)
                  onOpenTemplate(id)
                }}
              />
            )}
          </Sheet>
        </Overlay>
      )}

      {active && (
        <Overlay>
          <Sheet title="Comments" onClose={() => setCommentFor(null)}>
            <ul className="comments">
              {(Array.isArray(videoComments) ? videoComments : []).filter((row) => row.filmId === active.id).length === 0 && <li>No comments yet.</li>}
              {(Array.isArray(videoComments) ? videoComments : [])
                .filter((row) => row.filmId === active.id)
                .map((comment, index) => (
                  <li key={`${comment.email}-${comment.text}-${index}`}>
                    <strong>{comment.name}</strong>
                    <p>{comment.text}</p>
                  </li>
                ))}
            </ul>
            <form
              className="comment-form"
              onSubmit={(event) => {
                event.preventDefault()
                const text = draft.trim()
                if (!text) return
                if (!viewerEmail.trim()) {
                  onToast(accountRequiredMessage)
                  return
                }
                void addVideoComment(active.id, viewerEmail, channelName, text)
                setDraft('')
              }}
            >
              <input
                value={draft}
                onChange={(event) => setDraft(event.target.value)}
                placeholder="Add a comment"
                aria-label="Add a comment"
              />
              <button type="submit" className="btn-primary" disabled={!draft.trim()}>
                Post
              </button>
            </form>
          </Sheet>
        </Overlay>
      )}
    </section>
  )
}

function sellerFace(name: string, items: { seller: string; image: string }[]) {
  return items.find((item) => item.seller.toLowerCase() === name.toLowerCase() && item.image)?.image ?? ''
}

function CreatorFace({ name, image }: { name: string; image: string }) {
  if (name === 'RGM Official') return <OfficialMark />
  if (image) return <Photo src={image} alt="" />
  return <span className="dp-letter">{initials(name)}</span>
}

function creatorFilmRows(name: string, films: Short[], shared: SharedVideo[], uploads: Uploaded[], channelName: string) {
  const key = name.toLowerCase()
  return [
    ...films.filter((item) => item.creator.toLowerCase() === key).map((item) => ({ id: item.id, title: item.caption, kind: 'Short' as const, image: item.image, videoUrl: item.videoUrl || '' })),
    ...shared.filter((item) => item.channel.toLowerCase() === key).map((item) => ({ id: item.id, title: item.title, kind: item.kind, image: item.thumb, videoUrl: item.videoUrl })),
    ...(channelName.toLowerCase() === key
      ? uploads.map((item) => ({ id: item.id, title: item.title, kind: item.kind, image: item.thumb || '', videoUrl: item.videoUrl || '' }))
      : []),
  ].filter((item, index, all) => all.findIndex((row) => row.id === item.id) === index)
}

function CreatorVideos({
  name,
  shorts: films,
  shared,
  uploads,
  channelName,
  onOpen,
}: {
  name: string
  shorts: Short[]
  shared: SharedVideo[]
  uploads: Uploaded[]
  channelName: string
  onOpen: (id: string, kind: string) => void
}) {
  const hits = useWatchLog()
  const rows = creatorFilmRows(name, films, shared, uploads, channelName)
  if (rows.length === 0) return <p className="lede">No videos from this user yet.</p>
  return (
    <div className="play-grid">
      {rows.map((item) => {
        const count = viewsFor(item.id, hits)
        return (
          <button key={item.id} type="button" onClick={() => onOpen(item.id, item.kind)} aria-label={`${item.title}, ${count.toLocaleString()} ${count === 1 ? 'view' : 'views'}`}>
            {item.image ? <Photo src={item.image} alt="" /> : item.videoUrl ? <video src={`${item.videoUrl}#t=0.1`} muted playsInline preload="metadata" /> : <span className="dp-letter">{initials(name)}</span>}
            <em>
              <Icon name="play" size={12} />
              {count.toLocaleString()}
            </em>
          </button>
        )
      })}
    </div>
  )
}

function CreatorTemplates({
  name,
  templates: files,
  onOpen,
}: {
  name: string
  templates: { id: string; title: string; seller: string; price: number }[]
  onOpen: (id: string) => void
}) {
  const rows = files.filter((item) => item.seller.toLowerCase() === name.toLowerCase())
  if (rows.length === 0) return <p className="lede">No templates from this seller yet.</p>
  return (
    <div className="creator-list">
      {rows.map((item) => (
        <article key={item.id} className="glass-card">
          <strong>{item.title}</strong>
          <p className="lede tight">{item.price === 0 ? 'Free' : money(item.price)}</p>
          <button type="button" className="btn-primary" onClick={() => onOpen(item.id)}>
            {item.price === 0 ? 'Get this file' : 'Buy'}
          </button>
        </article>
      ))}
    </div>
  )
}

import { useEffect, useMemo, useRef, useState, type FormEvent } from 'react'
import { applyShelf, bannerKey, catalogKey, dealPin, defaultFeed, emptyCatalog, emptyIds, feedKey, holdsKey, liveFeed, rankFeed, shopPin, useLive, writeJson } from '../control'
import { adsKey, officialName, starterShops } from '../governance'
import { adRuns, dealsKey, starterAds, starterDeals } from './CreatorStudio'
import { asShopListing, sellerListingsKey, type SellerFileListing } from '../sellerFiles'
import { freeSellerBanner, listings, money, starterBanners, type HomeBanner } from '../data'
import { pushDocument } from '../supabaseClient'
import { bannerScheduled, officialTemplates, useGovernance } from '../governance'
import { pageOf, PageBar, usePage } from '../listPage'
import { useImpressions } from '../templateStats'
import { BlueTick, Icon, Photo } from './ui'
import {
  addHousePostComment,
  emptyHousePostComments,
  emptyHousePostLikes,
  emptyHousePosts,
  housePostCommentsKey,
  housePostLikesKey,
  housePostsKey,
  postTimeLabel,
  toggleHousePostLike,
  type HousePost,
  type HousePostComment,
} from '../housePosts'

export function HomeScreen({
  hidden,
  saved,
  onToggleSave,
  onOpenTemplate,
  onShop,
  onOpenShop,
  onOpenSeller,
  onBell,
  signedIn = false,
  buyerName = '',
  buyerEmail = '',
  onNeedAccount,
}: {
  hidden: boolean
  saved: string[]
  onToggleSave: (id: string) => void
  onOpenTemplate: (id: string) => void
  onShop: () => void
  onOpenShop: (name: string) => void
  onOpenSeller: () => void
  onBell: () => void
  signedIn?: boolean
  buyerName?: string
  buyerEmail?: string
  onNeedAccount?: () => void
}) {
  const [query, setQuery] = useState('')
  const catalog = useLive(catalogKey, emptyCatalog)
  const holds = useLive(holdsKey, emptyIds)
  const { assets, closedSellers, verified, shops, copyrights } = useGovernance()
  const allAds = useLive(adsKey, starterAds, { idle: true })
  const ads = allAds.filter((ad) => adRuns(ad))
  const deals = useLive(dealsKey, starterDeals, { idle: true })
  const sellerRows = useLive(sellerListingsKey, [] as SellerFileListing[])
  const feedRank = liveFeed(useLive(feedKey, defaultFeed))
  const approved = new Set([
    officialName.toLowerCase(),
    ...(Array.isArray(shops) ? shops : starterShops).filter((item) => item.status === 'approved').map((item) => item.name.toLowerCase()),
  ])
  const sellerTemplates = (Array.isArray(sellerRows) ? sellerRows : []).filter((item) => approved.has(item.seller.toLowerCase())).map(asShopListing)
  const shelf = useMemo(() => {
    const seen = new Set<string>()
    const items = [...officialTemplates(assets), ...listings, ...sellerTemplates].filter((item) => {
      if (seen.has(item.id)) return false
      seen.add(item.id)
      return true
    })
    return rankFeed(applyShelf(items, catalog, [...holds, ...closedSellers]).filter((item) => !copyrights.has(item.id)), feedRank)
  }, [assets, catalog, closedSellers, copyrights, feedRank, holds, sellerTemplates])
  const adsOnTop = feedRank.adsOnTop !== false
  const pins = feedRank.trending
  const pinAt = (id: string) => {
    const index = pins.indexOf(id)
    return index === -1 ? 10000 : index
  }
  const pinnedAds = [...allAds].filter((ad) => pinAt(ad.id) < 10000).sort((a, b) => pinAt(a.id) - pinAt(b.id))
  const restAds = ads.filter((ad) => pinAt(ad.id) === 10000)
  const pinnedDeals = (Array.isArray(deals) ? deals : []).filter((deal) => pins.includes(dealPin(deal.id))).sort((a, b) => pinAt(dealPin(a.id)) - pinAt(dealPin(b.id)))
  const pinnedShops = (Array.isArray(shops) ? shops : []).filter((shop) => shop.status !== 'blocked' && shop.status !== 'rejected' && pins.includes(shopPin(shop.name)))
  const featured = shelf.slice(0, 5)
  const more = shelf.slice(5)
  const needle = query.trim().toLowerCase()
  const searching = needle.length > 0
  const [resultPage, setResultPage] = usePage(needle)
  const [morePage, setMorePage] = usePage('home-templates')
  const results = useMemo(() => {
    if (!searching) return []
    return shelf.filter((item) =>
      `${item.title} ${item.seller} ${'category' in item ? item.category : item.market} ${item.files.join(' ')}`.toLowerCase().includes(needle),
    )
  }, [needle, searching, shelf])
  useImpressions(
    (searching ? pageOf(results, resultPage) : [...featured, ...pageOf(more, morePage)]).map((item) => item.id),
    !hidden,
  )
  const housePosts = (useLive(housePostsKey, emptyHousePosts) as HousePost[])
    .filter((item) => item.live && item.imageUrl)
    .sort((left, right) => Date.parse(right.createdAt) - Date.parse(left.createdAt) || right.id.localeCompare(left.id))
  const houseLikes = useLive(housePostLikesKey, emptyHousePostLikes, { idle: true })
  const houseComments = useLive(housePostCommentsKey, emptyHousePostComments, { idle: true })
  const deskBanners = useLive(bannerKey, starterBanners)
  useEffect(() => {
    let saved: HomeBanner[] = []
    try {
      const raw = localStorage.getItem(bannerKey)
      const parsed: unknown = raw ? JSON.parse(raw) : []
      saved = Array.isArray(parsed) ? (parsed as HomeBanner[]) : []
    } catch {
      saved = []
    }
    if (saved.some((item) => item.id === freeSellerBanner.id)) return
    if (localStorage.getItem('rgm-seed-free-banner') === '1') return
    const next = [freeSellerBanner, ...saved]
    writeJson(bannerKey, next)
    localStorage.setItem('rgm-seed-free-banner', '1')
    void pushDocument(bannerKey, next)
  }, [deskBanners])
  const banners = (Array.isArray(deskBanners) ? deskBanners : []).map((banner) => ({
    ...banner,
    place: banner.place === 'below' ? 'below' : 'above',
    live: banner.live !== false,
  })) as HomeBanner[]
  const above = banners.filter((banner) => bannerScheduled(banner) && banner.place === 'above')
  const below = banners.filter((banner) => bannerScheduled(banner) && banner.place === 'below')

  return (
    <section className="screen" hidden={hidden}>
      <header className="topbar home-top">
        <div className="home-top-row">
          <div className="brand-lockup">
            <div className="mark">R</div>
            <div className="brand-name">
              <strong>Royal Grand</strong>
              <em>Market</em>
            </div>
          </div>
          <button type="button" className="icon-btn" aria-label="Notices" onClick={onBell}>
            <Icon name="bell" size={18} />
          </button>
        </div>
        <div className="search">
          <Icon name="search" size={18} />
          <input
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Search templates or sellers"
            aria-label="Search templates"
          />
          {query && (
            <button type="button" className="search-clear" aria-label="Clear search" onClick={() => setQuery('')}>
              <Icon name="close" size={16} />
            </button>
          )}
        </div>
      </header>

      {searching ? (
        <>
          <div className="count-row">
            <span>
              {results.length} {results.length === 1 ? 'file' : 'files'}
            </span>
            <button type="button" className="text-link" onClick={onShop}>
              Open Buy
            </button>
          </div>
          {results.length === 0 ? (
            <div className="notice">Nothing under that name. Try a seller, or a file type like PDF.</div>
          ) : (
            <>
            <div className="result-list">
              {pageOf(results, resultPage).map((item) => (
                <button key={item.id} type="button" className="result" data-listing-id={item.id} onClick={() => onOpenTemplate(item.id)}>
                  <span className="result-img" style={{ background: item.tone }}>
                    <Photo src={item.image} alt={item.title} />
                  </span>
                  <span>
                    <strong>{item.title}</strong>
                    <span>
                      {item.seller}
                      <BlueTick on={verified.has(item.seller.toLowerCase())} />
                    </span>
                  </span>
                  <em>{money(item.price)}</em>
                </button>
              ))}
            </div>
            <PageBar page={resultPage} total={results.length} onPage={setResultPage} />
            </>
          )}
        </>
      ) : (
        <>
          {housePosts.length > 0 && (
            <>
              <div className="section-head">
                <h2>RGM posts</h2>
              </div>
              <div className="house-feed">
                {housePosts.map((post) => (
                  <HousePostCard
                    key={post.id}
                    post={post}
                    liked={(Array.isArray(houseLikes) ? houseLikes : []).some(
                      (row) => row.postId === post.id && row.email === buyerEmail.trim().toLowerCase(),
                    )}
                    likeCount={(Array.isArray(houseLikes) ? houseLikes : []).filter((row) => row.postId === post.id).length}
                    comments={(Array.isArray(houseComments) ? houseComments : []).filter((row) => row.postId === post.id)}
                    signedIn={signedIn}
                    buyerName={buyerName}
                    buyerEmail={buyerEmail}
                    onNeedAccount={onNeedAccount}
                  />
                ))}
              </div>
            </>
          )}

          {pinnedShops.length > 0 && (
            <>
              <div className="section-head">
                <h2>Shops</h2>
              </div>
              <div className="result-list">
                {pinnedShops.map((shop) => (
                  <button key={shop.id} type="button" className="result" onClick={() => onOpenShop(shop.name)}>
                    <span>
                      <strong>
                        {shop.name}
                        <BlueTick on={verified.has(shop.name.toLowerCase())} />
                      </strong>
                      <span>Seller shop</span>
                    </span>
                  </button>
                ))}
              </div>
            </>
          )}

          {(pinnedAds.length > 0 || pinnedDeals.length > 0) && (
            <div className="inset">
              {pinnedAds.map((ad) => (
                <a key={ad.id} className="hero mid" href={ad.destination || ad.website}>
                  <span className="hero-copy">
                    <span className="kicker">{ad.goal === 'Video mention sponsorship' ? 'Brand video' : 'Brand website'}</span>
                    <h2>{ad.name}</h2>
                    <p>{ad.website}</p>
                    <span className="hero-cta">{ad.cta}</span>
                  </span>
                </a>
              ))}
              {pinnedDeals.map((deal) => (
                <a key={deal.id} className="hero mid" href={deal.draft.startsWith('https://') ? deal.draft : undefined}>
                  <span className="hero-copy">
                    <span className="kicker">Brand deal</span>
                    <h2>{deal.brand}</h2>
                    <p>{deal.deliverable}</p>
                  </span>
                </a>
              ))}
            </div>
          )}

          {adsOnTop && restAds.length > 0 && (
            <div className="inset">
              {restAds.map((ad) => (
                <a key={ad.id} className="hero mid" href={ad.destination || ad.website}>
                  <span className="hero-copy">
                    <span className="kicker">Sponsored</span>
                    <h2>{ad.name}</h2>
                    <p>{ad.website}</p>
                    <span className="hero-cta">{ad.cta}</span>
                  </span>
                </a>
              ))}
            </div>
          )}

          {above.length > 0 && (
            <div className="inset">
              {above.map((banner) => (
                <BannerCard key={banner.id} banner={banner} onShop={banner.id === freeSellerBanner.id ? onOpenSeller : onShop} />
              ))}
            </div>
          )}

          <div className="section-head">
            <h2>Five to start</h2>
            <button type="button" onClick={onShop}>
              See all
            </button>
          </div>

          <div className="h-bleed">
            {featured.map((item) => (
              <TemplateCard
                key={item.id}
                item={item}
                saved={saved.includes(item.id)}
                onOpen={() => onOpenTemplate(item.id)}
                onSave={() => onToggleSave(item.id)}
                verified={verified.has(item.seller.toLowerCase())}
              />
            ))}
          </div>

          {!adsOnTop && restAds.length > 0 && (
            <div className="inset">
              {restAds.map((ad) => (
                <a key={ad.id} className="hero mid" href={ad.destination || ad.website}>
                  <span className="hero-copy">
                    <span className="kicker">Sponsored</span>
                    <h2>{ad.name}</h2>
                    <p>{ad.website}</p>
                    <span className="hero-cta">{ad.cta}</span>
                  </span>
                </a>
              ))}
            </div>
          )}

          {below.length > 0 && (
            <div className="inset end">
              {below.map((banner) => (
                <BannerCard key={banner.id} banner={banner} compact onShop={banner.id === freeSellerBanner.id ? onOpenSeller : onShop} />
              ))}
            </div>
          )}

          {more.length > 0 && (
            <>
              <div className="section-head">
                <h2>Templates</h2>
                <button type="button" onClick={onShop}>
                  Browse Buy
                </button>
              </div>
              <div className="grid home-grid">
                {pageOf(more, morePage).map((item) => (
                  <TemplateCard
                    key={item.id}
                    item={item}
                    saved={saved.includes(item.id)}
                    onOpen={() => onOpenTemplate(item.id)}
                    onSave={() => onToggleSave(item.id)}
                    verified={verified.has(item.seller.toLowerCase())}
                  />
                ))}
              </div>
              <PageBar page={morePage} total={more.length} onPage={setMorePage} />
            </>
          )}
        </>
      )}
    </section>
  )
}

function TemplateCard({
  item,
  saved,
  verified,
  onOpen,
  onSave,
}: {
  item: { id: string; title: string; seller: string; price: number; image: string; tone: string }
  saved: boolean
  verified: boolean
  onOpen: () => void
  onSave: () => void
}) {
  return (
    <article className="tcard" data-listing-id={item.id}>
      <button type="button" className="tcard-hit" onClick={onOpen}>
        <div className="tcard-img" style={{ background: item.tone }}>
          <Photo src={item.image} alt={item.title} />
          <span className="price-pill">{money(item.price)}</span>
        </div>
        <div className="tcard-meta">
          <strong>{item.title}</strong>
          <span>
            {item.seller}
            <BlueTick on={verified} />
          </span>
        </div>
      </button>
      <button
        type="button"
        className={`heart ${saved ? 'on' : ''}`}
        aria-label={saved ? 'Saved' : 'Save'}
        aria-pressed={saved}
        onClick={onSave}
      >
        <Icon name={saved ? 'heartFill' : 'heart'} size={16} />
      </button>
    </article>
  )
}

function HousePostCard({
  post,
  liked,
  likeCount,
  comments,
  signedIn,
  buyerName,
  buyerEmail,
  onNeedAccount,
}: {
  post: HousePost
  liked: boolean
  likeCount: number
  comments: HousePostComment[]
  signedIn: boolean
  buyerName: string
  buyerEmail: string
  onNeedAccount?: () => void
}) {
  const [draft, setDraft] = useState('')
  const [openAll, setOpenAll] = useState(false)
  const [pop, setPop] = useState(false)
  const tapAt = useRef(0)
  const sorted = [...comments].sort((left, right) => Date.parse(left.at) - Date.parse(right.at) || left.id.localeCompare(right.id))
  const shown = openAll ? sorted : sorted.slice(-2)

  async function like() {
    if (!signedIn || !buyerEmail.trim()) {
      onNeedAccount?.()
      return
    }
    await toggleHousePostLike(post.id, buyerEmail)
  }

  function onPhotoTap() {
    const now = Date.now()
    if (now - tapAt.current < 320) {
      tapAt.current = 0
      setPop(true)
      window.setTimeout(() => setPop(false), 420)
      if (!liked) void like()
      return
    }
    tapAt.current = now
  }

  function send(event: FormEvent) {
    event.preventDefault()
    const text = draft.trim()
    if (!text) return
    if (!signedIn || !buyerEmail.trim() || !buyerName.trim()) {
      onNeedAccount?.()
      return
    }
    void addHousePostComment({ postId: post.id, email: buyerEmail, name: buyerName, text })
    setDraft('')
    setOpenAll(true)
  }

  return (
    <article className="house-post">
      <header className="house-post-who">
        <strong>{officialName}</strong>
        <BlueTick on />
        <span>{postTimeLabel(post.createdAt)}</span>
      </header>
      <div className="house-post-media">
        {post.videoUrl ? (
          <video src={post.videoUrl} poster={post.imageUrl} controls playsInline preload="metadata" />
        ) : (
          <button type="button" className="house-post-photo" onClick={onPhotoTap} aria-label="Post photo">
            <Photo src={post.imageUrl} alt="" />
          </button>
        )}
        {pop && (
          <span className="house-post-pop heart-pop" aria-hidden="true">
            <Icon name="heartFill" size={72} />
          </span>
        )}
      </div>
      <div className="house-post-acts">
        <button
          type="button"
          className={liked ? 'on' : ''}
          aria-label={liked ? 'Unlike' : 'Like'}
          aria-pressed={liked}
          onClick={() => void like()}
        >
          <Icon name={liked ? 'heartFill' : 'heart'} size={22} />
        </button>
        <button type="button" aria-label="Comments" onClick={() => setOpenAll(true)}>
          <Icon name="chat" size={22} />
        </button>
      </div>
      {likeCount > 0 && (
        <p className="house-post-likes">
          {likeCount} {likeCount === 1 ? 'like' : 'likes'}
        </p>
      )}
      {post.caption && (
        <p className="house-post-caption">
          <strong>{officialName}</strong>
          {post.caption}
        </p>
      )}
      {sorted.length > 2 && !openAll && (
        <button type="button" className="house-post-more" onClick={() => setOpenAll(true)}>
          View all {sorted.length} comments
        </button>
      )}
      <ul className="house-post-notes">
        {shown.map((note) => (
          <li key={note.id}>
            <strong>{note.name}</strong>
            {note.text}
          </li>
        ))}
      </ul>
      <form className="house-post-form" onSubmit={send}>
        <input
          value={draft}
          onChange={(event) => setDraft(event.target.value)}
          placeholder="Add a comment"
          aria-label="Add a comment"
          maxLength={500}
        />
        <button type="submit" disabled={!draft.trim()}>
          Post
        </button>
      </form>
    </article>
  )
}

function BannerCard({
  banner,
  compact,
  onShop,
}: {
  banner: HomeBanner
  compact?: boolean
  onShop: () => void
}) {
  return (
    <button type="button" className={`hero ${compact ? 'mid' : ''}`} onClick={onShop}>
      <Photo src={banner.image} alt="" eager={!compact} />
      <span className="hero-copy">
        {banner.kicker && <span className="kicker">{banner.kicker}</span>}
        <h2>{banner.title}</h2>
        {banner.text && <p>{banner.text}</p>}
        {banner.cta && <span className="hero-cta">{banner.cta}</span>}
      </span>
    </button>
  )
}

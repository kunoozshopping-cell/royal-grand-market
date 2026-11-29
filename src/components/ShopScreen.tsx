import { useEffect, useMemo, useState } from 'react'
import { applyShelf, catalogKey, couponKey, defaultFeed, emptyCatalog, emptyIds, feedKey, holdsKey, liveFeed, rankFeed, starterCoupons, useDeskRules, useLive, writeJson } from '../control'
import { fileReport, officialListings, officialName, starterThreads, supportKey, useGovernance, type SupportThread } from '../governance'
import { marketLabel, normalizeMarket, subsForMarket } from '../catalogTaxonomy'
import { isFacelessListing } from '../demoPlayer'
import { DemoPlayer } from './DemoPlayer'
import {
  banners,
  initials,
  listings,
  marketCategories,
  money,
  scoreReviews,
  toneFor,
  type Listing,
  type MarketCategory,
  type ProductReview,
} from '../data'
import { canRefund, needsSeller, type Purchase } from '../paypal'
import { claimAndDownload } from '../userLibrary'
import { saveToDevice, savedOnPhone } from '../fileDownload'
import { listingTwinKey } from '../listingTwin'
import { asShopListing, loadSaleFile, sellerListingsKey, type SellerFileListing } from '../sellerFiles'
import { emptyListingLikes, emptyListingReviews, listingLikesKey, listingReviewsKey, saveListingReview, setListingLike } from '../buyerMarket'
import { OfficialMark } from './FilmClip'
import { CanvasEditor } from './buyer/CanvasEditor'
import { builderSlug } from '../libraryCatalog'
import { pageOf, PageBar, usePage } from '../listPage'
import { countStat, useImpressions } from '../templateStats'
import { resizedMediaUrl } from '../mediaUrl'
import { t, useBuyerLocale } from '../buyerLocale'
import { BlueTick, Icon, Overlay, PageH1, Photo, Sheet, Stars } from './ui'
import { categoryBySlug, cleanTitle, marketToSlug, normalizeMarket as seoNormalizeMarket, usePageSeo } from '../seo'
import { isCommercialLicense } from '../trustContent'
import { EmailCapture } from './EmailCapture'
import { BuyMarketIntro } from './buy/BuyMarketIntro'

function isHouseListing(item: Listing) {
  return item.seller.toLowerCase() === officialName.toLowerCase()
}

function OfficialHouse({
  items,
  saved,
  onOpen,
  onBack,
  onToggleSave,
  chargeFor,
}: {
  items: Listing[]
  saved: string[]
  onOpen: (id: string) => void
  onBack: () => void
  onToggleSave: (id: string) => void
  chargeFor: (item: Listing) => number
}) {
  const [tab, setTab] = useState<'items' | 'about'>('items')
  const [sort, setSort] = useState<'new' | 'low' | 'high'>('new')
  const [needle, setNeedle] = useState('')
  const shown = useMemo(() => {
    const text = needle.trim().toLowerCase()
    const matched = items.filter((item) => `${item.title} ${item.blurb} ${(item.tags || []).join(' ')} ${item.files.join(' ')}`.toLowerCase().includes(text))
    const next = [...matched]
    if (sort === 'low') next.sort((a, b) => chargeFor(a) - chargeFor(b))
    if (sort === 'high') next.sort((a, b) => chargeFor(b) - chargeFor(a))
    return next
  }, [chargeFor, items, needle, sort])
  const [itemPage, setItemPage] = usePage(`${needle}|${sort}`)
  const pageItems = pageOf(shown, itemPage)
  useImpressions(
    pageItems.map((item) => item.id),
    tab === 'items',
  )

  return (
    <div className="house-shop">
      <header className="topbar">
        <button type="button" className="library-trigger" onClick={onBack}>
          <Icon name="back" size={16} />
          Buy
        </button>
        <p className="page-title">Shop</p>
      </header>
      <div className="house-cover">
        <Photo src={banners.shop} alt="RGM Official shop cover" />
      </div>
      <div className="house-id">
        <OfficialMark />
        <div>
          <strong>
            RGM Official
            <BlueTick on />
          </strong>
          <span>{items.length} {items.length === 1 ? 'digital file' : 'digital files'}</span>
        </div>
      </div>
      <div className="house-tabs" role="tablist">
        <button type="button" className={tab === 'items' ? 'on' : ''} onClick={() => setTab('items')}>
          Items
        </button>
        <button type="button" className={tab === 'about' ? 'on' : ''} onClick={() => setTab('about')}>
          About
        </button>
      </div>
      {tab === 'about' ? (
        <div className="house-about">
          <p>Digital files from the house shop. Every listing is a file you download on this device.</p>
          <p>Free files download inside a buyer account. Priced files stay on the listing until checkout is open.</p>
          <p>The first photo on a listing is the cover. Up to five photos can show inside the file.</p>
        </div>
      ) : (
        <>
          <label className="search">
            <Icon name="search" size={18} />
            <input value={needle} onChange={(event) => setNeedle(event.target.value)} placeholder="Search this shop" aria-label="Search this shop" />
          </label>
          <label className="house-sort">
            <span>Sort</span>
            <select value={sort} onChange={(event) => setSort(event.target.value as 'new' | 'low' | 'high')}>
              <option value="new">Newest</option>
              <option value="low">Lowest price</option>
              <option value="high">Highest price</option>
            </select>
          </label>
          {shown.length === 0 && <div className="notice">No files in this shop yet.</div>}
          <div className="grid house-grid">
            {pageItems.map((item, index) => {
              const on = saved.includes(item.id)
              return (
                <article key={item.id} className="pcard" data-listing-id={item.id}>
                  <a
                    className="pcard-hit"
                    href={`/item/${encodeURIComponent(item.id)}`}
                    onClick={(event) => {
                      event.preventDefault()
                      onOpen(item.id)
                    }}
                  >
                    <div className="pcard-img" style={{ background: item.tone || undefined }}>
                      <Photo src={item.image} alt={item.title} priority={index < 4} width={400} height={300} />
                    </div>
                    <div className="pcard-body">
                      <h3>{item.title}</h3>
                      <div className="pcard-foot">
                        <div className={`cost ${item.price === 0 ? 'is-free' : ''}`}>{item.price === 0 ? t('common.free') : money(chargeFor(item))}</div>
                        <div className="mini-file">
                          <span>Digital download</span>
                        </div>
                      </div>
                    </div>
                  </a>
                  <button
                    type="button"
                    className={`heart ${on ? 'on' : ''}`}
                    aria-label={on ? 'Saved' : 'Save'}
                    aria-pressed={on}
                    onClick={() => onToggleSave(item.id)}
                  >
                    <Icon name={on ? 'heartFill' : 'heart'} size={16} />
                  </button>
                </article>
              )
            })}
          </div>
          <PageBar page={itemPage} total={shown.length} onPage={setItemPage} />
        </>
      )}
    </div>
  )
}

export function ShopScreen({
  hidden,
  sellerQuery = '',
  initialCategorySlug = '',
  templateId,
  saved,
  owned,
  orders,
  onToggleSave,
  onOpen,
  onBack,
  onBuy,
  onMarkDownload,
  onRefund,
  shopVisit = 0,
  buyerName = '',
  buyerEmail = '',
  signedIn = false,
  onNeedAccount,
}: {
  hidden: boolean
  sellerQuery?: string
  initialCategorySlug?: string
  templateId: string | null
  saved: string[]
  owned: string[]
  orders: Purchase[]
  onToggleSave: (id: string) => void
  onOpen: (id: string) => void
  onBack: () => void
  onBuy: (id: string) => void
  onMarkDownload: (listingId: string) => void
  onRefund: (listingId: string) => void
  shopVisit?: number
  buyerName?: string
  buyerEmail?: string
  signedIn?: boolean
  onNeedAccount?: () => void
}) {
  useBuyerLocale()
  const [query, setQuery] = useState(sellerQuery)
  useEffect(() => {
    if (sellerQuery) setQuery(sellerQuery)
  }, [sellerQuery])
  const starterCategory = (() => {
    const cat = categoryBySlug(initialCategorySlug)
    if (!cat) return 'All' as (typeof marketCategories)[number]
    return (marketCategories.includes(cat.market as (typeof marketCategories)[number])
      ? cat.market
      : 'All') as (typeof marketCategories)[number]
  })()
  const [category, setCategory] = useState<(typeof marketCategories)[number]>(starterCategory)
  const [categorySeeded, setCategorySeeded] = useState(Boolean(initialCategorySlug))
  useEffect(() => {
    if (categorySeeded || !initialCategorySlug) return
    const cat = categoryBySlug(initialCategorySlug)
    if (!cat) return
    if (marketCategories.includes(cat.market as (typeof marketCategories)[number])) {
      setCategory(cat.market as (typeof marketCategories)[number])
      setCategorySeeded(true)
    }
  }, [initialCategorySlug, categorySeeded])
  const [subFilter, setSubFilter] = useState('All')
  const [buyerView, setBuyerView] = useState<'shop' | 'downloads' | 'favorites' | 'reviews'>('shop')
  const [redeemOpen, setRedeemOpen] = useState(false)
  const [shopOff, setShopOff] = useState(0)
  const [brandOff, setBrandOff] = useState(0)
  const [freeOn, setFreeOn] = useState(false)
  const catalog = useLive(catalogKey, emptyCatalog)
  const holds = useLive(holdsKey, emptyIds)
  const rules = useDeskRules()
  const refundWindow = rules.refundHours * 60 * 60 * 1000
  const { assets, closedSellers, verified, shops: shopRows, copyrights } = useGovernance()
  const sellerRows = useLive(sellerListingsKey, [] as SellerFileListing[])
  const likeRows = useLive(listingLikesKey, emptyListingLikes)
  const reviewRows = useLive(listingReviewsKey, emptyListingReviews)
  const likes = Array.isArray(likeRows) ? likeRows : []
  const notes = Array.isArray(reviewRows) ? reviewRows : []
  const who = buyerEmail.trim().toLowerCase()
  const sellerListings = (Array.isArray(sellerRows) ? sellerRows : []).map(asShopListing)
  const approvedSellers = new Set([
    officialName.toLowerCase(),
    ...(Array.isArray(shopRows) ? shopRows : []).filter((item) => item.status === 'approved').map((item) => item.name.toLowerCase()),
  ])
  const publicSellerListings = sellerListings.filter((item) => approvedSellers.has(item.seller.toLowerCase()))
  const coupons = useLive(couponKey, starterCoupons).filter((offer) => offer.live)
  const feedRank = liveFeed(useLive(feedKey, defaultFeed))
  const { shelf, twinOf } = useMemo(() => {
    const seen = new Set<string>()
    // twin key (seller|title|file) -> id of the copy that stays on the shelf
    const keeperOf = new Map<string, string>()
    // id of a hidden duplicate -> id of the visible copy, so old links still open the product
    const twins = new Map<string, string>()
    const merged = [...officialListings(assets), ...listings, ...publicSellerListings].filter((item) => {
      if (!item?.id) return false
      const twin = listingTwinKey(item)
      if (seen.has(item.id)) return false
      const keeper = keeperOf.get(twin)
      if (keeper) {
        twins.set(item.id, keeper)
        return false
      }
      seen.add(item.id)
      keeperOf.set(twin, item.id)
      return true
    })
    return {
      shelf: rankFeed(applyShelf(merged, catalog, [...holds, ...closedSellers]).filter((item) => !copyrights.has(item.id)), feedRank),
      twinOf: twins,
    }
  }, [assets, catalog, closedSellers, copyrights, feedRank, holds, publicSellerListings])
  const ownedFile = [...listings, ...sellerListings].find((item) => item.id === templateId && owned.includes(item.id))
  const ownedPrice = ownedFile ? catalog[ownedFile.id]?.price : null
  const shelfId = templateId && !shelf.some((item) => item.id === templateId) ? twinOf.get(templateId) ?? templateId : templateId
  const listing =
    shelf.find((item) => item.id === shelfId) ??
    (ownedFile ? { ...ownedFile, price: typeof ownedPrice === 'number' ? ownedPrice : ownedFile.price } : null)
  // One URL-driven head sync for buy/detail/category/shop. Never write home head from a child cleanup.
  usePageSeo({
    listing,
    categoryMarket: category !== 'All' ? category : null,
    shopName: sellerQuery || query || null,
  })

  function chargeFor(item: Listing) {
    if (item.price === 0) return 0
    if (item.offer === 'custom' && brandOff) return Math.round((item.price * (100 - brandOff)) / 100)
    if (item.offer !== 'free' && item.offer !== 'custom' && shopOff) return Math.round((item.price * (100 - shopOff)) / 100)
    return item.price
  }

  const reviewsFor = (item: Listing): ProductReview[] => {
    const shared = notes
      .filter((row) => row.listingId === item.id)
      .map((row) => ({ id: row.id, author: row.name, rating: row.rating, text: row.text, verified: true }))
    const ids = new Set(shared.map((row) => row.id))
    return [...item.reviewList.filter((row) => !ids.has(row.id)), ...shared]
  }

  function likesFor(id: string) {
    return likes.filter((row) => row.listingId === id).length
  }

  function keepFile(id: string) {
    if (!signedIn || !who) {
      onNeedAccount?.()
      return
    }
    const next = !saved.includes(id)
    onToggleSave(id)
    void setListingLike(id, who, next)
  }

  const visible = useMemo(() => {
    const needle = query.trim().toLowerCase()
    return shelf.filter((item) => {
      if (!needle && category === 'All' && isHouseListing(item)) return false
      const market = normalizeMarket(item.market)
      const inCategory = category === 'All' || market === category
      const inSub = category === 'All' || subFilter === 'All' || (item.subcategory || '') === subFilter
      const haystack = `${item.title} ${item.seller} ${market} ${item.subcategory || ''} ${item.blurb} ${(item.tags || []).join(' ')} ${item.files.join(' ')}`.toLowerCase()
      return inCategory && inSub && (!needle || haystack.includes(needle))
    })
  }, [query, category, subFilter, shelf])

  const categoryCounts = useMemo(() => {
    const counts: Record<string, number> = { All: 0 }
    for (const item of shelf) {
      const market = normalizeMarket(item.market)
      // "All" shows every file on the shop (RGM Official files sit in the shelves above the grid).
      counts.All += 1
      counts[market] = (counts[market] || 0) + 1
    }
    return counts
  }, [shelf, query])

  const subOptions = category === 'All' ? [] : ['All', ...subsForMarket(category)]

  const houseShelf = shelf.filter(isHouseListing)
  const freeOfficial = houseShelf.filter((item) => item.price === 0)
  const paidOfficial = houseShelf.filter((item) => item.price > 0)
  const [freePage, setFreePage] = usePage(`official-free|${freeOfficial.length}`)
  const [paidPage, setPaidPage] = usePage(`official-paid|${paidOfficial.length}`)
  const freePageItems = pageOf(freeOfficial, freePage)
  const paidPageItems = pageOf(paidOfficial, paidPage)
  const pickListed = (ids: string[]) => {
    const pool = [...shelf, ...sellerListings]
    const seen = new Set<string>()
    return ids.flatMap((id) => {
      const item = pool.find((row) => row.id === id)
      if (!item || seen.has(item.id)) return []
      seen.add(item.id)
      return [item]
    })
  }
  const gridItems = buyerView === 'downloads' ? pickListed(owned) : buyerView === 'favorites' ? pickListed(saved) : visible
  const [gridPage, setGridPage] = usePage(`${query}|${category}|${subFilter}|${buyerView}`)
  const gridPageItems = pageOf(gridItems, gridPage)
  const myReviews = notes.filter((row) => who && row.email === who)

  const [houseShop, setHouseShop] = useState(false)
  const [demoCard, setDemoCard] = useState<Listing | null>(null)
  const [builder, setBuilder] = useState<string | null>(builderSlug)
  const houseItems = shelf.filter((item) => item.seller.toLowerCase() === officialName.toLowerCase())
  const shelfTop = buyerView === 'shop' && category === 'All' && !query.trim()
  useImpressions(
    [...(shelfTop ? [...freePageItems, ...paidPageItems] : []), ...gridPageItems].map((item) => item.id),
    !hidden && !listing && !houseShop && !builder,
  )

  useEffect(() => {
    setHouseShop(false)
  }, [shopVisit])

  useEffect(() => {
    if (sellerQuery.trim().toLowerCase() === officialName.toLowerCase()) setHouseShop(true)
  }, [sellerQuery])

  useEffect(() => {
    const sync = () => setBuilder(builderSlug())
    window.addEventListener('popstate', sync)
    return () => window.removeEventListener('popstate', sync)
  }, [])

  function closeBuilder() {
    window.history.pushState({ rgm: 'buy' }, '', '/')
    setBuilder(null)
  }

  return (
    <section className={`screen ${listing && !builder ? 'screen-lock' : ''}`} hidden={hidden}>
      {builder && <CanvasEditor category={builder} onBack={closeBuilder} />}
      {!builder && (
      <>
      {houseShop && !listing && (
        <OfficialHouse
          items={houseItems}
          saved={saved}
          onOpen={onOpen}
          onBack={() => setHouseShop(false)}
          onToggleSave={keepFile}
          chargeFor={chargeFor}
        />
      )}
      <div hidden={!!listing || houseShop}>
        <header className={`topbar buy-top${shelfTop ? ' buy-top--splash' : ''}`}>
          <div>
            <PageH1 active={!hidden && !listing && !houseShop} className="page-title">
              {category === 'All' ? 'Buy' : marketLabel(category)}
            </PageH1>
            {!shelfTop && <p className="page-note">Digital files from sellers worldwide</p>}
          </div>
          {signedIn && (
            <span className="buyer-face" aria-label={`Signed in as ${buyerName || 'Buyer'}`} title={buyerName || 'Buyer'}>
              {initials(buyerName || 'You')}
            </span>
          )}
        </header>
        {!signedIn && (
          <button type="button" className="buyer-signin" onClick={() => onNeedAccount?.()}>
            <span className="buyer-signin-copy">
              <strong>Sign in to save favorites and leave a star review.</strong>
              <span>Free files download without an account.</span>
            </span>
            <span className="buyer-signin-cta">Sign in</span>
          </button>
        )}
        <div className="chips buyer-tabs seg-tabs" role="tablist" aria-label="Buyer account">
          {([
            ['shop', 'Shop'],
            ['downloads', 'Downloads'],
            ['favorites', 'Favorites'],
            ['reviews', 'Reviews'],
          ] as const).map(([id, label]) => (
            <button
              key={id}
              type="button"
              role="tab"
              aria-selected={buyerView === id}
              className={`chip ${buyerView === id ? 'on' : ''}`}
              onClick={() => setBuyerView(id)}
            >
              {label}
              {id === 'downloads' && <em className="chip-count">{owned.length}</em>}
              {id === 'favorites' && <em className="chip-count">{saved.length}</em>}
            </button>
          ))}
        </div>

        <div className="buy-filters">
          <label className="search">
            <Icon name="search" size={18} />
            <input
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder="Search products, sellers, or files"
              aria-label="Search products"
            />
            {query && (
              <button type="button" className="search-clear" aria-label="Clear search" onClick={() => setQuery('')}>
                <Icon name="close" size={16} />
              </button>
            )}
          </label>

          {buyerView === 'shop' && (
            <>
              <div className="chips" role="tablist" aria-label="Product categories">
                {marketCategories.map((item) =>
                  item === 'All' ? (
                    <button
                      key={item}
                      type="button"
                      className={`chip ${category === item ? 'on' : ''}`}
                      onClick={() => {
                        setCategory(item)
                        setSubFilter('All')
                      }}
                    >
                      All
                      <em className="chip-count">{categoryCounts[item] ?? 0}</em>
                    </button>
                  ) : (
                    <a
                      key={item}
                      href={`/c/${marketToSlug(item)}`}
                      className={`chip ${category === item ? 'on' : ''}`}
                      role="tab"
                      aria-selected={category === item}
                      onClick={(event) => {
                        event.preventDefault()
                        setCategory(item)
                        setSubFilter('All')
                        window.history.replaceState(null, '', `/c/${marketToSlug(item)}`)
                      }}
                    >
                      {marketLabel(item)}
                      <em className="chip-count">{categoryCounts[item] ?? 0}</em>
                    </a>
                  ),
                )}
              </div>
              {subOptions.length > 1 && (
                <div className="chips sub-chips" role="tablist" aria-label="Sub categories">
                  {subOptions.map((item) => (
                    <button
                      key={item}
                      type="button"
                      className={`chip ${subFilter === item ? 'on' : ''}`}
                      onClick={() => setSubFilter(item)}
                    >
                      {item}
                    </button>
                  ))}
                </div>
              )}
            </>
          )}
        </div>

        {shelfTop ? (
          <BuyMarketIntro
            listingCount={shelf.length}
            officialCount={houseItems.length}
            freeCount={freeOfficial.length}
          />
        ) : (
          <div className="inset">
            <div className="hero slim" role="note">
              <Photo src={banners.shop} />
              <button type="button" className="hero-more" aria-label="Coupon code" onClick={() => setRedeemOpen(true)}>
                <i />
                <i />
                <i />
                <span>Coupon code</span>
              </button>
              <div className="hero-copy">
                <span className="kicker">RGM Official</span>
                <h2>Free files, and paid ones.</h2>
                <p>Digital templates from the house.</p>
              </div>
            </div>
          </div>
        )}
        {shelfTop && (
          <div className="buy-coupon-row">
            <button type="button" className="buy-coupon-btn" onClick={() => setRedeemOpen(true)}>
              Have a coupon code?
            </button>
          </div>
        )}
        <button type="button" className="official-shop" onClick={() => setHouseShop(true)}>
          <OfficialMark />
          <div>
            <strong>
              RGM Official
              <BlueTick on />
            </strong>
            <span>{houseItems.length} {houseItems.length === 1 ? 'file' : 'files'} · Open shop</span>
          </div>
          <span className="official-shop-go" aria-hidden="true">
            <Icon name="back" size={16} />
          </span>
        </button>
        {(freeOn || shopOff > 0 || brandOff > 0) && (
          <p className="code-live">
            {[freeOn ? 'RGMFREE' : '', shopOff ? 'SHOP10' : '', brandOff ? 'BRAND15' : ''].filter(Boolean).join(' · ')} applied
          </p>
        )}

        {buyerView === 'shop' && category === 'All' && !query.trim() && (
          <>
            <OfficialShelf
              title="RGM Official · Free"
              items={freeOfficial}
              pageItems={freePageItems}
              page={freePage}
              onPage={setFreePage}
              onOpen={onOpen}
              priceOf={() => t('common.free')}
            />
            <OfficialShelf
              title="RGM Official · Paid"
              items={paidOfficial}
              pageItems={paidPageItems}
              page={paidPage}
              onPage={setPaidPage}
              onOpen={onOpen}
              priceOf={(item) => money(chargeFor(item))}
            />
          </>
        )}

        {/* RGM Official files already sit in the shelves above; an empty seller grid must not read as "no files". */}
        {shelfTop && gridItems.length > 0 && <h2 className="block-title">From sellers</h2>}
        {!(shelfTop && gridItems.length === 0) && (
        <div className="count-row">
          <span>
            {buyerView === 'reviews'
              ? `${myReviews.length} ${myReviews.length === 1 ? 'review' : 'reviews'}`
              : `${gridItems.length} ${gridItems.length === 1 ? 'file' : 'files'}${buyerView === 'shop' && category !== 'All' ? ` · ${category}` : ''}`}
          </span>
        </div>
        )}

        {buyerView === 'reviews' ? (
          <div className="review-list buyer-reviews">
            {myReviews.length === 0 && <div className="notice">Download a file, then leave 1 to 5 stars. Other buyers see the same review.</div>}
            {myReviews.map((review) => (
              <blockquote key={review.id} className="quote">
                <p>“{review.text}”</p>
                <span>
                  <Stars value={review.rating} /> {review.name}
                </span>
              </blockquote>
            ))}
          </div>
        ) : (
        <>
        {gridItems.length === 0 && !shelfTop && (
          <div className="notice">
            {buyerView === 'downloads'
              ? 'No downloads yet. Open a free file and download it.'
              : buyerView === 'favorites'
                ? 'No favorites yet. Tap the heart on a file.'
                : 'Nothing in this filter. Try another category, or clear the search.'}
          </div>
        )}

        <div className="grid">
          {gridPageItems.map((item, index) => {
            const on = saved.includes(item.id)
            const score = scoreReviews(reviewsFor(item))
            const likeCount = likesFor(item.id)
            return (
              <article key={item.id} className="pcard" data-listing-id={item.id}>
                <a
                  className="pcard-hit"
                  href={`/item/${encodeURIComponent(item.id)}`}
                  onClick={(event) => {
                    event.preventDefault()
                    onOpen(item.id)
                  }}
                >
                  <div className="pcard-img" style={{ background: item.tone || undefined }}>
                    <Photo src={item.image} alt={item.title} priority={index < 4} width={400} height={300} />
                    <span className="file-flag">{flagFor(item.market)}</span>
                    {item.previewVideo && (
                      <span className="demo-flag">{isFacelessListing(item.market) ? 'Faceless demo' : 'Demo'}</span>
                    )}
                  </div>
                  <div className="pcard-body">
                    <h3>{item.title}</h3>
                    <div className="seller">
                      {item.seller}
                      <BlueTick on={verified.has(item.seller.toLowerCase())} />
                    </div>
                    {(score.count > 0 || likeCount > 0) && (
                      <div className="meta-line">
                        {score.count > 0 && (
                          <>
                            <Stars value={score.average} />
                            <span>({score.count})</span>
                          </>
                        )}
                        {likeCount > 0 && (
                          <span>
                            {score.count > 0 ? '· ' : ''}
                            {likeCount} {likeCount === 1 ? 'like' : 'likes'}
                          </span>
                        )}
                      </div>
                    )}
                    <div className="pcard-foot">
                      <div className={`cost ${item.price === 0 ? 'is-free' : ''}`}>
                        {chargeFor(item) < item.price && <span className="price-was">{money(item.price)}</span>}
                        {item.price === 0 ? t('common.free') : money(chargeFor(item))}
                      </div>
                      <div className="mini-file">
                        <span>{isFacelessListing(item.market) ? 'Faceless pack' : 'Digital file'}</span>
                        <em>· {item.files[0]}</em>
                      </div>
                    </div>
                  </div>
                </a>
                {item.previewVideo && (
                  <button
                    type="button"
                    className="pcard-demo"
                    onClick={(event) => {
                      event.stopPropagation()
                      setDemoCard(item)
                    }}
                  >
                    Watch demo
                  </button>
                )}
                <button
                  type="button"
                  className={`heart ${on ? 'on' : ''}`}
                  aria-label={on ? 'Saved' : 'Save'}
                  aria-pressed={on}
                  onClick={() => keepFile(item.id)}
                >
                  <Icon name={on ? 'heartFill' : 'heart'} size={16} />
                </button>
              </article>
            )
          })}
        </div>
        <PageBar page={gridPage} total={gridItems.length} onPage={setGridPage} />
        </>
        )}
      </div>

      {listing && (
        <ProductDetail
          key={listing.id}
          headingActive={!hidden}
          item={listing}
          related={shelf
            .filter(
              (row) =>
                row.id !== listing.id &&
                seoNormalizeMarket(row.market) === seoNormalizeMarket(listing.market),
            )
            .slice(0, 8)}
          relatedPaid={
            listing.price === 0 && listing.relatedPaidId
              ? shelf.find((row) => row.id === listing.relatedPaidId && row.price > 0) || null
              : null
          }
          onOpenRelated={onOpen}
          onOpenCategory={(market) => {
            if (marketCategories.includes(market as (typeof marketCategories)[number])) {
              setCategory(market as (typeof marketCategories)[number])
              setSubFilter('All')
              window.history.replaceState(null, '', `/c/${marketToSlug(market)}`)
            }
            onBack()
          }}
          saved={saved.includes(listing.id)}
          owned={owned.includes(listing.id)}
          order={orders.find((order) => order.listingId === listing.id && !order.refunded)}
          reviews={reviewsFor(listing)}
          alreadyReviewed={notes.some((row) => row.listingId === listing.id && row.email === who)}
          onToggleSave={() => keepFile(listing.id)}
          onBack={onBack}
          due={chargeFor(listing)}
          freeCode={coupons.find((offer) => offer.kind === 'free')?.code || 'RGMFREE'}
          onGetFree={() => {
            onBuy(listing.id)
          }}
          signedIn={signedIn}
          buyerName={buyerName}
          buyerEmail={buyerEmail}
          onPay={() => {
            if (!signedIn) onNeedAccount?.()
          }}
          onMarkDownload={() => onMarkDownload(listing.id)}
          onRefund={() => onRefund(listing.id)}
          onReview={(review) => {
            if (!who) {
              onNeedAccount?.()
              return
            }
            void saveListingReview({
              id: `${listing.id}-${who}`,
              listingId: listing.id,
              email: who,
              name: buyerName || 'Buyer',
              rating: review.rating,
              text: review.text,
            })
          }}
          verified={verified.has(listing.seller.toLowerCase())}
          refundWindow={refundWindow}
        />
      )}

      {demoCard && demoCard.previewVideo && (
        <Overlay>
          <Sheet title={demoCard.title} onClose={() => setDemoCard(null)}>
            <p className="lede tight">
              {isFacelessListing(demoCard.market)
                ? 'Watermarked Faceless AI Video / B-Roll demo. The full pack unlocks after free download or purchase.'
                : 'Watermarked demo preview. The full file unlocks after free download or purchase.'}
            </p>
            <DemoPlayer src={demoCard.previewVideo} poster={demoCard.image} title={`${demoCard.title} demo`} />
            <button
              type="button"
              className="btn-primary btn-block"
              onClick={() => {
                const id = demoCard.id
                setDemoCard(null)
                onOpen(id)
              }}
            >
              Open product
            </button>
          </Sheet>
        </Overlay>
      )}

      {redeemOpen && (
        <Overlay>
          <Sheet title="Redeem code" onClose={() => setRedeemOpen(false)}>
            <p className="lede">RGM Official codes. Tap one to use it.</p>
            {coupons.length === 0 && <p className="lede">No codes are live.</p>}
            <div className="redeem-list">
              {coupons.map((offer) => {
                const on =
                  (offer.kind === 'free' && freeOn) ||
                  (offer.kind === 'shop' && shopOff > 0) ||
                  (offer.kind === 'brand' && brandOff > 0)
                return (
                  <button
                    key={offer.code}
                    type="button"
                    className={`redeem-row ${on ? 'on' : ''}`}
                    onClick={() => {
                      if (offer.kind === 'free') {
                        setFreeOn(true)
                        if (listing?.price === 0) onBuy(listing.id)
                        setRedeemOpen(false)
                      }
                      if (offer.kind === 'shop') setShopOff(offer.percent)
                      if (offer.kind === 'brand') setBrandOff(offer.percent)
                    }}
                  >
                    <span>
                      <strong>{offer.title}</strong>
                      <em>{offer.code}</em>
                    </span>
                    <span>{on ? 'Applied' : offer.text}</span>
                  </button>
                )
              })}
            </div>
          </Sheet>
        </Overlay>
      )}
      </>
      )}
    </section>
  )
}

function isHiddenFileLink(value: string) {
  return /^https?:\/\//i.test(value.trim()) || /drive\.google|dropbox\.com|mega\.nz|mediafire/i.test(value)
}

function publicFileLabel(file: string) {
  if (!isHiddenFileLink(file)) return file
  const ext = file.split('?')[0].split('.').pop()?.toLowerCase() || ''
  if (ext === 'mp4' || ext === 'mov') return 'MP4 file'
  if (ext === 'zip') return 'ZIP pack'
  if (ext === 'pdf') return 'PDF file'
  return 'Digital file'
}

function publicBlurb(text: string, owned: boolean) {
  if (owned) return text
  return text.replace(/https?:\/\/\S+/gi, '').replace(/\s{2,}/g, ' ').trim()
}

function flagFor(market: MarketCategory) {
  const key = normalizeMarket(market)
  const flags: Partial<Record<MarketCategory, string>> = {
    'Planners & trackers': 'Planner',
    'Social media & templates': 'Social',
    'Faceless video & B-roll': 'Video',
    'Custom web & design': 'Web',
    'Graphics & SVGs': 'SVG',
    'Business & branding': 'Brand',
    'Educational & MRR/PLR': 'Bundle',
  }
  return flags[key] ?? 'File'
}

function OfficialShelf({
  title,
  items,
  pageItems,
  page,
  onPage,
  onOpen,
  priceOf,
}: {
  title: string
  items: Listing[]
  pageItems: Listing[]
  page: number
  onPage: (page: number) => void
  onOpen: (id: string) => void
  priceOf: (item: Listing) => string
}) {
  return (
    <>
      <h2 className="block-title">{title}</h2>
      <p className="file-only">
        {items.length} {items.length === 1 ? 'file' : 'files'}
        {items.length > 0 ? ' · open one to watch the demo, then download the video file' : ''}
      </p>
      {items.length > 0 && (
        <>
          <div className="grid">
            {pageItems.map((item, index) => (
              <article key={item.id} className="pcard" data-listing-id={item.id}>
                <a
                  className="pcard-hit"
                  href={`/item/${encodeURIComponent(item.id)}`}
                  onClick={(event) => {
                    event.preventDefault()
                    onOpen(item.id)
                  }}
                >
                  <div className="pcard-img" style={{ background: item.tone || undefined }}>
                    <Photo src={item.image} alt={item.title} priority={index < 4} width={400} height={300} />
                    {item.previewVideo && <span className="demo-flag">Demo video</span>}
                    <span className="price-pill">{priceOf(item)}</span>
                  </div>
                  <div className="pcard-body">
                    <h3>{item.title}</h3>
                    <div className="seller">
                      RGM Official
                      <BlueTick on />
                    </div>
                    <div className="pcard-foot">
                      <div className="mini-file">
                        <span>{isFacelessListing(item.market) ? 'Faceless pack' : 'Digital file'}</span>
                        <em>· {item.files[0] || 'MP4'}</em>
                      </div>
                    </div>
                  </div>
                </a>
              </article>
            ))}
          </div>
          <PageBar page={page} total={items.length} onPage={onPage} />
        </>
      )}
    </>
  )
}

function ProductDetail({
  headingActive = true,
  item,
  related = [],
  relatedPaid = null,
  onOpenRelated,
  onOpenCategory,
  saved,
  owned,
  order,
  reviews,
  alreadyReviewed,
  due,
  freeCode,
  onToggleSave,
  onBack,
  onMarkDownload,
  onRefund,
  onGetFree,
  onPay,
  signedIn,
  onReview,
  buyerName,
  buyerEmail,
  verified,
  refundWindow,
}: {
  headingActive?: boolean
  item: Listing
  related?: Listing[]
  relatedPaid?: Listing | null
  onOpenRelated?: (id: string) => void
  onOpenCategory?: (market: string) => void
  saved: boolean
  owned: boolean
  order?: Purchase
  reviews: ProductReview[]
  alreadyReviewed: boolean
  due: number
  freeCode: string
  onToggleSave: () => void
  onBack: () => void
  onMarkDownload: () => void
  onRefund: () => void
  onGetFree: () => void
  onPay: () => void
  signedIn: boolean
  onReview: (review: ProductReview) => void
  buyerName: string
  buyerEmail: string
  verified: boolean
  refundWindow: number
}) {
  const [frame, setFrame] = useState(0)
  const [zoom, setZoom] = useState(false)
  const [scale, setScale] = useState(1)
  const [checkout, setCheckout] = useState(false)
  const [sellerOpen, setSellerOpen] = useState(false)
  const [sellerText, setSellerText] = useState(order ? `Order ${order.id}` : '')
  const [sellerThread, setSellerThread] = useState<{ from: 'you' | 'seller'; text: string }[]>([])
  const supportThreads = useLive(supportKey, starterThreads)
  const support = supportThreads.find((thread) => thread.person.toLowerCase() === item.seller.toLowerCase())
  const [stars, setStars] = useState(0)
  const [text, setText] = useState('')
  const [filed, setFiled] = useState(false)
  const [reportWhy, setReportWhy] = useState('')
  const [sent, setSent] = useState(alreadyReviewed)
  const [mine, setMine] = useState<ProductReview | null>(null)
  const [fileNote, setFileNote] = useState('')
  const [codeOpen, setCodeOpen] = useState(false)
  const [codeValue, setCodeValue] = useState(freeCode)
  const [codeError, setCodeError] = useState('')
  const [personalize, setPersonalize] = useState('')
  const { verified: badgeNames } = useGovernance()
  const score = scoreReviews(reviews)
  const frames = (item.gallery.length > 0 ? item.gallery : item.image ? [item.image] : []).filter(Boolean).slice(0, 5)
  const hasDemo = Boolean(item.previewVideo)
  const [stage, setStage] = useState<'demo' | 'photo'>(hasDemo ? 'demo' : 'photo')
  const shot = frames[frame] ?? item.image
  useEffect(() => {
    countStat([item.id], 'views')
  }, [item.id])
  useEffect(() => {
    setStage(hasDemo ? 'demo' : 'photo')
    setFrame(0)
    setPersonalize('')
    setCodeOpen(false)
    setCheckout(false)
    setFileNote('')
    setCodeValue(freeCode)
    setCodeError('')
    setFiled(false)
    setReportWhy('')
    setStars(0)
    setText('')
    setSent(alreadyReviewed)
    setMine(null)
  }, [item.id, hasDemo, freeCode, alreadyReviewed])
  const [shareNote, setShareNote] = useState('')

  async function shareItem() {
    const url = `${window.location.origin}/item/${encodeURIComponent(item.id)}`
    if (navigator.share) {
      try {
        await navigator.share({ title: item.title, url })
      } catch {
        /* the buyer closed the share sheet */
      }
      return
    }
    try {
      await navigator.clipboard.writeText(url)
      setShareNote('Link copied')
    } catch {
      setShareNote(url)
    }
  }

  const [downloading, setDownloading] = useState(false)
  async function download(granted = false) {
    setFileNote('')
    const guestFree = item.price === 0
    if (!signedIn && !guestFree) {
      onPay()
      setFileNote('Sign in to download this file.')
      return
    }
    if (item.price > 0 && !owned && !granted) {
      setFileNote('Buy this file to unlock the download.')
      return
    }
    setDownloading(true)
    try {
      const result = await claimAndDownload({
        listingId: item.id,
        title: item.title,
        seller: item.seller,
        fileUrl: item.fileUrl,
        fileName: item.files[0] || item.title,
        image: item.image,
        price: item.price,
        kind: isFacelessListing(item.market) ? 'video' : 'file',
      })
      if (result.needAuth) {
        onPay()
        setFileNote(result.message)
        return
      }
      if (result.ok) {
        countStat([item.id], 'downloads')
        onMarkDownload()
        setFileNote(result.message)
        return
      }
      const saved = item.fileKey ? await loadSaleFile(item.fileKey).catch(() => null) : null
      if (!saved) {
        setFileNote(result.message || 'The file is on the seller device that listed it. It is not in storage yet, so this phone cannot download it.')
        return
      }
      await saveToDevice(saved, item.files[0] || item.title)
      countStat([item.id], 'downloads')
      onMarkDownload()
      setFileNote(savedOnPhone)
    } finally {
      setDownloading(false)
    }
  }

  function openRedeem() {
    setCodeValue(freeCode)
    setCodeError('')
    setCodeOpen(true)
  }

  function takeFreeFile() {
    onGetFree()
    void download(true)
  }

  function redeemFree() {
    if (!signedIn) {
      setCodeOpen(false)
      takeFreeFile()
      return
    }
    const typed = codeValue.trim().toUpperCase()
    const expected = freeCode.trim().toUpperCase()
    if (!typed || typed !== expected) {
      setCodeError('Enter the valid RGM free code to claim this file.')
      return
    }
    onGetFree()
    setCodeOpen(false)
    setCodeError('')
    void download(true)
  }

  if (checkout) {
    return (
      <PaymentView
        item={item}
        onBack={() => setCheckout(false)}
        due={due}
      />
    )
  }

  return (
    <div className="detail-wrap">
      <div className="detail-scroll">
        <div className="detail-hero preview-stage" style={{ background: item.tone }}>
          {stage === 'demo' && item.previewVideo ? (
            <>
              <DemoPlayer src={item.previewVideo} poster={shot || item.image} title={`${item.title} demo`} />
              <span className="demo-live-flag">Demo video</span>
            </>
          ) : shot ? (
            <>
              <Photo src={shot} alt={item.title} variant="detail" width={1200} height={900} priority />
              <span className="watermark">Preview</span>
            </>
          ) : (
            <div className="preview-empty">No preview photo yet</div>
          )}
          <button type="button" className="float-btn" onClick={onBack} aria-label="Back">
            <Icon name="back" size={18} />
          </button>
          <button
            type="button"
            className={`float-btn right ${saved ? 'on' : ''}`}
            aria-label={saved ? 'Saved' : 'Save'}
            aria-pressed={saved}
            onClick={onToggleSave}
          >
            <Icon name={saved ? 'heartFill' : 'heart'} size={18} />
          </button>
          {stage === 'photo' && frames.length > 1 && (
            <div className="preview-tools">
              <button
                type="button"
                aria-label="Previous preview"
                disabled={frame === 0}
                onClick={() => setFrame((current) => Math.max(0, current - 1))}
              >
                <Icon name="back" size={16} />
              </button>
              <button type="button" onClick={() => { setScale(1); setZoom(true) }}>
                Zoom
              </button>
              <button
                type="button"
                aria-label="Next preview"
                disabled={frame === frames.length - 1}
                onClick={() => setFrame((current) => Math.min(frames.length - 1, current + 1))}
              >
                <Icon name="back" size={16} />
              </button>
            </div>
          )}
          {stage === 'photo' && frames.length === 1 && shot && (
            <div className="preview-tools">
              <button type="button" onClick={() => { setScale(1); setZoom(true) }}>
                Zoom
              </button>
            </div>
          )}
        </div>
        {(hasDemo || frames.length > 0) && (
          <div className="preview-strip" role="tablist" aria-label="Template previews">
            {hasDemo && (
              <button
                type="button"
                className={`preview-thumb preview-demo ${stage === 'demo' ? 'on' : ''}`}
                aria-label="Demo video"
                onClick={() => setStage('demo')}
              >
                <img
                  src={resizedMediaUrl(item.image || shot, { width: 160, quality: 70 })}
                  alt={item.title}
                  width={72}
                  height={72}
                  loading="lazy"
                  decoding="async"
                />
                <span className="preview-play" aria-hidden="true">
                  <Icon name="play" size={16} />
                </span>
                <em>Demo video</em>
              </button>
            )}
            {frames.map((src, index) => (
              <button
                key={`${src}-${index}`}
                type="button"
                className={`preview-thumb ${stage === 'photo' && index === frame ? 'on' : ''}`}
                aria-label={`Photo ${index + 1}`}
                onClick={() => {
                  setStage('photo')
                  setFrame(index)
                }}
              >
                <img
                  src={resizedMediaUrl(src, { width: 160, quality: 70 })}
                  alt={item.title}
                  width={72}
                  height={72}
                  loading="lazy"
                  decoding="async"
                />
              </button>
            ))}
          </div>
        )}
        <div className="detail-body">
          <nav className="seo-crumb" aria-label="Breadcrumb">
            <a
              href="/"
              onClick={(event) => {
                event.preventDefault()
                onBack()
              }}
            >
              Home
            </a>
            <span> › </span>
            <a
              href={`/c/${marketToSlug(normalizeMarket(item.market))}`}
              onClick={(event) => {
                event.preventDefault()
                onOpenCategory?.(normalizeMarket(item.market))
              }}
            >
              {marketLabel(normalizeMarket(item.market))}
            </a>
          </nav>
          <p className="kicker dark">
            {isFacelessListing(item.market)
              ? 'Faceless AI Video / B-Roll Asset'
              : marketLabel(normalizeMarket(item.market))}
            {item.subcategory ? ` · ${item.subcategory}` : ''}
            {item.delivery === 'custom' ? ' · Custom service' : ' · Digital download'}
          </p>
          <PageH1 active={headingActive}>{cleanTitle(item.title) || item.title}</PageH1>
          <div className="seller-row">
            <span className="avatar-sm" style={{ background: toneFor(item.seller) }}>
              {initials(item.seller)}
            </span>
            <p>
              <strong>
                {isHouseListing(item) ? (
                  item.seller
                ) : (
                  <a
                    href={`/shop/${encodeURIComponent(item.seller)}`}
                    onClick={(event) => {
                      event.preventDefault()
                      window.history.pushState(null, '', `/shop/${encodeURIComponent(item.seller)}`)
                      window.dispatchEvent(new PopStateEvent('popstate'))
                    }}
                  >
                    {item.seller}
                  </a>
                )}
                <BlueTick on={verified} />
              </strong>
              <span>
                {score.count > 0 || item.sold > 0 ? (
                  <>
                    {score.count > 0 && (
                      <>
                        <Stars value={score.average} /> {score.average} · {score.count} reviews
                      </>
                    )}
                    {score.count > 0 && item.sold > 0 ? ' · ' : ''}
                    {item.sold > 0 ? `${item.sold.toLocaleString()} sold` : ''}
                  </>
                ) : (
                  'New on RGM'
                )}
              </span>
            </p>
          </div>
          <div className="price-lg">
            {due < item.price && <span className="price-was">{money(item.price)}</span>}
            {item.price === 0 ? t('common.free') : money(due)}
          </div>
          {item.license ? (
            <p className="license-row">
              {isCommercialLicense(item.license) ? (
                <span className="license-badge">Commercial</span>
              ) : null}
              <span>{item.license}</span>
              <a href="/license">License guide</a>
            </p>
          ) : null}
          {hasDemo && !owned && (
            <p className="lede tight">
              Watch the watermarked demo above. The full deliverable stays locked until you {item.price === 0 ? 'download the free file' : 'complete checkout'}.
            </p>
          )}
          {owned ? (
            <div className="unlock-card">
              <strong>Unlocked · Your file</strong>
              <p>Your file is unlocked. Tap Download File and it saves on this phone — Files, Downloads, or Gallery.</p>
              <button type="button" className="btn-primary btn-block" disabled={downloading} onClick={() => void download()}>
                {downloading ? 'Downloading…' : 'Download File'}
              </button>
              {fileNote && <p className="lede tight">{fileNote}</p>}
            </div>
          ) : item.price === 0 ? (
            <div className="unlock-card">
              <strong>Free file</strong>
              <p>Download this file on this phone. You do not need an account.</p>
              <button type="button" className="btn-primary btn-block" disabled={downloading} onClick={takeFreeFile}>
                {downloading ? 'Downloading…' : 'Download File'}
              </button>
              <button type="button" className="btn-line btn-block" onClick={openRedeem}>
                Have a promo code
              </button>
              {fileNote && <p className="lede tight">{fileNote}</p>}
            </div>
          ) : (
            <div className="unlock-card locked">
              <strong>Locked deliverable</strong>
              <p>Buy now to unlock Download File. The full file link is not shown on this page.</p>
              <button
                type="button"
                className="btn-primary btn-block"
                onClick={() => {
                  onPay()
                  if (signedIn) setCheckout(true)
                }}
              >
                Buy Now
              </button>
            </div>
          )}
          <p className="blurb">{publicBlurb(item.blurb, owned)}</p>
          {(item.tags?.length ?? 0) > 0 && (
            <div className="tag-row">
              {item.tags?.map((tag) => (
                <span key={tag}>#{tag}</span>
              ))}
            </div>
          )}
          {item.delivery === 'custom' && (
            <p className="lede tight">
              Custom service delivery
              {item.deliveryDays ? ` · estimated ${item.deliveryDays}` : ''}. Add your personalization below before you order.
            </p>
          )}
          {(item.delivery === 'custom' || item.personalizationPrompt) && (
            <label className="field">
              <span>Add personalization</span>
              <textarea
                value={personalize}
                onChange={(event) => setPersonalize(event.target.value)}
                rows={4}
                placeholder={item.personalizationPrompt || 'Business name, colors, and project details'}
              />
            </label>
          )}
          <button type="button" className="btn-line btn-block" onClick={() => void shareItem()}>
            {shareNote || 'Share this file'}
          </button>
          <h2 className="subhead">Files in the download</h2>
          <div className="files">
            {(owned ? item.files.filter(Boolean) : item.files.filter(Boolean).map(publicFileLabel).filter((file, index, all) => all.indexOf(file) === index)).map((file) => (
              <span key={file}>{owned ? (isHiddenFileLink(file) ? publicFileLabel(file) : file) : file}</span>
            ))}
          </div>
          {item.price === 0 && !owned && (
            <p className="lede tight">Tap Download File. You can save it on this phone without creating an account.</p>
          )}
          {item.price > 0 && !owned && (
            <p className="lede tight">The deliverable stays locked until checkout is complete.</p>
          )}
          <h2 className="subhead">What you get</h2>
          <ul className="gets">
            {item.formats?.length ? <li>Format: {item.formats.join(', ')}</li> : null}
            {item.pageSize ? <li>Page size: {item.pageSize}</li> : null}
            {typeof item.pages === 'number' && item.pages > 0 ? <li>Pages: {item.pages}</li> : null}
            {(item.includes || []).map((row) => (
              <li key={row}>{row}</li>
            ))}
            <li>{item.price === 0 ? t('common.free') : money(item.price)}</li>
            <li>
              {item.delivery === 'custom'
                ? `Custom delivery${item.deliveryDays ? `: ${item.deliveryDays}` : ''}`
                : 'Instant download'}
            </li>
            <li>{item.price === 0 ? 'Download File with no account needed' : 'Download File after a successful payment'}</li>
            {item.license ? <li>License: {item.license}</li> : null}
          </ul>
          {item.longDescription ? <p className="lede">{item.longDescription}</p> : null}
          {item.useCases && item.useCases.length > 0 ? (
            <>
              <h2 className="subhead">How to use</h2>
              <ul className="gets">
                {item.useCases.map((row) => (
                  <li key={row}>{row}</li>
                ))}
              </ul>
            </>
          ) : null}

          <h2 className="subhead">Reviews</h2>
          {score.count > 0 ? (
            <div className="rating-box">
              <div>
                <strong>{score.average.toFixed(1)}</strong>
                <Stars value={score.average} />
                <span>{score.count} reviews</span>
              </div>
              <div className="bars">
                {[5, 4, 3, 2, 1].map((star) => {
                  const count = reviews.filter((review) => review.rating === star).length
                  const width = Math.round((count / score.count) * 100)
                  return (
                    <div key={star} className="bar-row">
                      <span>{star}</span>
                      <span className="bar">
                        <i style={{ width: `${width}%` }} />
                      </span>
                      <span>{count}</span>
                    </div>
                  )
                })}
              </div>
            </div>
          ) : (
            <p className="lede tight">No reviews yet. Be the first after you unlock this file.</p>
          )}
          {relatedPaid ? (
            <aside className="pro-upsell">
              <strong>Get the paid / Pro version</strong>
              <p>
                {relatedPaid.title} · {money(relatedPaid.price)}
              </p>
              <button type="button" className="btn-line btn-block" onClick={() => onOpenRelated?.(relatedPaid.id)}>
                View Pro listing
              </button>
            </aside>
          ) : null}
          {(owned || item.price === 0) && <EmailCapture source="download" />}

          {owned && !sent && signedIn ? (
            <form
              className="review-form"
              onSubmit={(event) => {
                event.preventDefault()
                const note = text.trim()
                if (stars < 1 || note.length < 2) return
                onReview({
                  id: `${item.id}-you-${Date.now()}`,
                  author: buyerName || 'You',
                  rating: stars,
                  text: note,
                  verified: true,
                })
                setSent(true)
                setMine({
                  id: `${item.id}-you-${Date.now()}`,
                  author: buyerName || 'You',
                  rating: stars,
                  text: note,
                  verified: true,
                })
                setText('')
              }}
            >
              <h2 className="subhead">Your review</h2>
              <p className="lede tight">
                {isFacelessListing(item.market)
                  ? 'Give this faceless video 1 to 5 stars and a short note. Other buyers see it.'
                  : 'Give this template 1 to 5 stars and a short note. Other buyers see it.'}
              </p>
              <StarPick value={stars} onChange={setStars} />
              <label className="field">
                <span>Review</span>
                <textarea
                  value={text}
                  onChange={(event) => setText(event.target.value)}
                  placeholder="What did this file do for you?"
                  rows={3}
                />
              </label>
              <button type="submit" className="btn-primary btn-block" disabled={stars < 1 || text.trim().length < 2}>
                Submit review
              </button>
            </form>
          ) : owned && sent ? (
            <p className="lede">Your review is on this product.</p>
          ) : signedIn ? (
            <p className="lede">
              {item.price === 0
                ? 'Claim this free file, then you can leave stars and a short review.'
                : 'Buy this file, then you can leave stars and a short review.'}
            </p>
          ) : (
            <p className="lede">Sign in, then claim or buy this file to leave stars and a review.</p>
          )}

          <div className="review-list">
            {(mine && !reviews.some((row) => row.id === mine.id || row.author === mine.author)
              ? [mine, ...reviews]
              : reviews
            ).map((review) => (
              <blockquote key={review.id} className="quote">
                <p>“{review.text}”</p>
                <span>
                  <Stars value={review.rating} /> {review.author}
                  <BlueTick on={badgeNames.has(review.author.toLowerCase())} />
                  {review.verified && <em className="verified">Verified buyer</em>}
                </span>
              </blockquote>
            ))}
          </div>

          {related.length > 0 && (
            <section className="related-block">
              <h2>More like this</h2>
              <div className="grid">
                {related.map((row) => (
                  <article key={row.id} className="pcard" data-listing-id={row.id}>
                    <a
                      className="pcard-hit"
                      href={`/item/${encodeURIComponent(row.id)}`}
                      onClick={(event) => {
                        event.preventDefault()
                        onOpenRelated?.(row.id)
                      }}
                    >
                      <div className="pcard-img" style={{ background: row.tone || undefined }}>
                        <Photo src={row.image} alt={row.title} width={400} height={300} />
                      </div>
                      <div className="pcard-body">
                        <h3>{row.title}</h3>
                        <div className="seller">{row.seller}</div>
                        <div className={`cost ${row.price === 0 ? 'is-free' : ''}`}>{row.price === 0 ? t('common.free') : money(row.price)}</div>
                      </div>
                    </a>
                  </article>
                ))}
              </div>
            </section>
          )}

          <details className="report-box">
            <summary>Report this file</summary>
            {filed ? (
              <p className="lede tight">Report sent. It is on the admin desk.</p>
            ) : (
              <>
                <label className="field">
                  <span>What is wrong?</span>
                  <textarea
                    value={reportWhy}
                    onChange={(event) => setReportWhy(event.target.value)}
                    placeholder="What is wrong with this template or faceless video?"
                    rows={2}
                  />
                </label>
                <button
                  type="button"
                  className="btn-line btn-block"
                  disabled={reportWhy.trim().length < 4}
                  onClick={() => {
                    void fileReport({
                      targetId: item.id,
                      target: item.title,
                      kind: 'template',
                      reason: reportWhy.trim().slice(0, 400),
                      fromEmail: buyerEmail,
                      fromName: buyerName,
                    })
                    setFiled(true)
                  }}
                >
                  Send report
                </button>
              </>
            )}
          </details>

          {owned && order && (
            <div className="refund-note">
              <p>
                Within 24 hours of buying this template, the payment is returned if the file has not been downloaded.
              </p>
              {canRefund(order, Date.now(), refundWindow) && (
                <button type="button" className="btn-line btn-block" onClick={onRefund}>
                  Return payment
                </button>
              )}
              {needsSeller(order, Date.now(), refundWindow) && (
                <button type="button" className="btn-line btn-block" onClick={() => setSellerOpen(true)}>
                  Contact seller
                </button>
              )}
            </div>
          )}
      </div>

      {codeOpen && item.price === 0 && !owned && (
        <Overlay>
          <Sheet title="Redeem free code" onClose={() => setCodeOpen(false)}>
            <p className="lede">Enter the RGM free promo code if you have one, or close this and tap Download File. Free files download without an account.</p>
            <p className="free-code">{freeCode}</p>
            <label className="field">
              <span>Promo code</span>
              <input
                value={codeValue}
                onChange={(event) => {
                  setCodeValue(event.target.value)
                  setCodeError('')
                }}
                autoComplete="off"
                spellCheck={false}
                aria-label="RGM free promo code"
              />
            </label>
            {codeError && <p className="lede tight">{codeError}</p>}
            <button type="button" className="btn-primary btn-block" disabled={downloading} onClick={redeemFree}>
              {downloading ? 'Claiming…' : 'Claim Deliverable'}
            </button>
          </Sheet>
        </Overlay>
      )}

      {zoom && (
        <div className="zoom-layer" role="dialog" aria-label="Zoom preview">
          <div className="zoom-bar">
            <button type="button" onClick={() => setScale((current) => Math.max(1, current - 0.4))}>
              Smaller
            </button>
            <button type="button" onClick={() => setScale((current) => Math.min(2.6, current + 0.4))}>
              Larger
            </button>
            <button type="button" onClick={() => setZoom(false)} aria-label="Close zoom">
              Close
            </button>
          </div>
          <div className="zoom-frame">
            <img src={shot} alt={item.title} style={{ transform: `scale(${scale})` }} />
            <span className="watermark">Preview</span>
          </div>
        </div>
      )}

      {sellerOpen && order && (
        <Overlay>
          <Sheet title={item.seller} onClose={() => setSellerOpen(false)}>
            <p className="lede">Order {order.id}. Ask about the file or a change.</p>
            <div className="thread">
              {support?.messages.map((message, index) => (
                <p key={`${message.at}-${index}`} className={`bubble ${message.from === 'user' ? 'seller' : ''}`}>
                  {message.text}
                </p>
              ))}
              {sellerThread.map((message, index) => (
                <p key={`${message.from}-${index}`} className={`bubble ${message.from === 'you' ? 'seller' : ''}`}>
                  {message.text}
                </p>
              ))}
            </div>
            <form
              onSubmit={(event) => {
                event.preventDefault()
                const text = sellerText.trim()
                if (!text) return
                setSellerThread((current) => [...current, { from: 'you', text }])
                const at = new Date().toISOString()
                const next: SupportThread[] = support
                  ? supportThreads.map((thread) =>
                      thread.id === support.id ? { ...thread, messages: [...thread.messages, { from: 'user', text, at }] } : thread,
                    )
                  : [
                      {
                        id: `thread-${Date.now()}`,
                        person: item.seller,
                        role: 'seller',
                        topic: `Order ${order.id}`,
                        messages: [{ from: 'user', text, at }],
                      },
                      ...supportThreads,
                    ]
                writeJson(supportKey, next)
                setSellerText(`Order ${order.id}`)
              }}
            >
              <label className="field">
                <span>Message</span>
                <input value={sellerText} onChange={(event) => setSellerText(event.target.value)} />
              </label>
              <button type="submit" className="btn-primary btn-block" disabled={!sellerText.trim()}>
                Send
              </button>
            </form>
          </Sheet>
        </Overlay>
      )}

      </div>
    </div>
  )
}

function PaymentView({
  item,
  due,
  onBack,
}: {
  item: Listing
  due: number
  onBack: () => void
}) {
  return (
    <div className="detail-wrap">
      <div className="detail-scroll">
        <header className="topbar pay-top">
          <button type="button" className="icon-btn" onClick={onBack} aria-label="Back">
            <Icon name="back" size={18} />
          </button>
          <p className="page-title">Checkout</p>
        </header>
        <div className="detail-body">
          <p className="kicker dark">Digital file · Worldwide</p>
          <h2 className="checkout-title">{item.title}</h2>
          <div className="mini-file">
            <span>Locked deliverable</span>
            <em>Download File unlocks after payment</em>
          </div>
          <div className="price-lg">
            {due < item.price && <span className="price-was">{money(item.price)}</span>}
            {money(due)}
          </div>
          <p className="lede tight">{t('pay.note')}</p>
          <h2 className="subhead">Checkout</h2>
          <p className="lede">Complete payment to unlock this file in Your library. The deliverable stays hidden until checkout succeeds.</p>
          <p className="lede tight">The shop wallet is not connected yet, so payment cannot finish. The file stays locked.</p>
        </div>
      </div>
      <div className="buybar">
        <div>
          <span className="buy-label">Closed</span>
          <strong>{money(due)}</strong>
        </div>
        <button type="button" className="btn-primary" disabled>
          {`${t('pay.pay')} ${money(due)}`}
        </button>
      </div>
    </div>
  )
}

function StarPick({ value, onChange }: { value: number; onChange: (value: number) => void }) {
  return (
    <div className="star-pick" role="radiogroup" aria-label="Your rating">
      {[1, 2, 3, 4, 5].map((star) => (
        <button
          key={star}
          type="button"
          className={star <= value ? 'on' : ''}
          aria-checked={star === value}
          role="radio"
          onClick={() => onChange(star)}
        >
          ★
        </button>
      ))}
    </div>
  )
}

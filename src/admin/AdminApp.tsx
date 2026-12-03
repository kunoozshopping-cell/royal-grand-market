import { useEffect, useRef, useState } from 'react'
import { enrollTotp, unlockDeskSession, verifyTotp } from './deskAuth'
import { DeskCover } from './DeskCover'
import { deskLockClear, deskLockFail, deskLockStatus } from './deskLock'
import { DESK_IDLE_MS, DESK_UNLOCK_STORE } from './deskPath'
import { uploadPublicFile } from '../mediaSync'
import { AccountsDesk, AdsDesk, BadgeDesk, ChannelDesk, CopyrightDesk, DashboardDesk, DownloadLogDesk, FeedDesk, NoticeDesk, OfficialDesk, ReportDesk, SellerNotesDesk, ShopDesk, SupportDesk, UpdatesDesk, VideoDesk } from './ops'
import { AnthropicAgentDesk } from './AnthropicAgentDesk'
import { AmazonAffiliateDesk } from './AmazonAffiliateDesk'
import { FreeLibraryDesk } from './FreeLibraryDesk'
import { DiscoverPostsDesk } from './DiscoverPostsDesk'
import { amazonAffiliateKey, emptyAmazonShelf, parseAmazonShelf, type AmazonAffiliateShelf } from '../amazonAffiliate'
import { emptyFreeLibrary, freeLibraryKey, parseFreeLibrary, type FreeLibraryShelf } from '../freeLibrary'
import { cleanCreatorPosts, creatorPostsKey, emptyCreatorPosts, type CreatorPost } from '../creatorPosts'
import { YouTubeDesk } from './YouTubeDesk'
import { bannerLibrary, listings, money, starterBanners, type HomeBanner } from '../data'
import { dealsKey, starterAds, starterDeals, type Campaign, type Sponsorship } from '../components/CreatorStudio'
import {
  adsKey,
  badgesKey,
  channelsKey,
  copyrightKey,
  emptyBadges,
  emptyCopyright,
  parseBanners,
  emptyAssets,
  emptyFilms,
  officialListings,
  officialAssetsKey,
  officialFilmsKey,
  reportsKey,
  salesKey,
  shopsKey,
  starterChannels,
  starterReports,
  starterShops,
  starterThreads,
  starterVideos,
  supportKey,
  videosKey,
  type BlueBadge,
  type ChannelRecord,
  type CopyrightMark,
  type OfficialAsset,
  type OfficialFilm,
  type ShopRecord,
  type SupportThread,
  type VideoCase,
} from '../governance'
import type { Purchase } from '../paypal'
import {
  bannerKey,
  catalogKey,
  couponKey,
  dealPin,
  defaultFeed,
  defaultRules,
  emptyCatalog,
  feedKey,
  emptyIds,
  emptyOrders,
  filmsKey,
  holdsKey,
  namePin,
  ordersKey,
  ownerKey,
  payoutKey,
  rulesKey,
  shopPin,
  starterCoupons,
  starterInbox,
  useDesk,
  useLive,
  type CatalogMap,
  type CouponLive,
  type DeskRules,
  type FeedRank,
} from '../control'
import { publicVideosKey, removeSharedVideo, type SharedVideo } from '../mediaSync'
import { asShopListing, sellerListingsKey, type SellerFileListing } from '../sellerFiles'
import { buyerChatKey, type BuyerMessage } from '../buyerChat'
import { sellerMailKey, useSellerMail, warnCopyrightSeller } from '../sellerMail'
import { catalogTaxonomyKey, taxonomyPayload } from '../catalogTaxonomy'
import { writeJson } from '../control'
import { emptyUpdates, updatesKey, type AppUpdate } from '../updates'
import { grantGuestShop, readGuestShops, revokeGuestShop } from '../sellerSeat'
import { publishDocuments, pushDocument, supabase } from '../supabaseClient'

const deskKeys = [
  bannerKey,
  ordersKey,
  payoutKey,
  ownerKey,
  catalogKey,
  holdsKey,
  couponKey,
  filmsKey,
  rulesKey,
  feedKey,
  shopsKey,
  channelsKey,
  videosKey,
  copyrightKey,
  sellerMailKey,
  reportsKey,
  supportKey,
  officialAssetsKey,
  officialFilmsKey,
  badgesKey,
  adsKey,
  dealsKey,
  updatesKey,
  salesKey,
  catalogTaxonomyKey,
  amazonAffiliateKey,
  freeLibraryKey,
  creatorPostsKey,
]

type Desk =
  | 'dashboard'
  | 'overview'
  | 'accounts'
  | 'shops'
  | 'notes'
  | 'guests'
  | 'channels'
  | 'videos'
  | 'copyright'
  | 'notice'
  | 'updates'
  | 'feed'
  | 'banners'
  | 'catalog'
  | 'orders'
  | 'payouts'
  | 'coupons'
  | 'support'
  | 'reports'
  | 'official'
  | 'downloads'
  | 'ytdownload'
  | 'badges'
  | 'ads'
  | 'rules'
  | 'anthropic'
  | 'amazon'
  | 'freelibrary'
  | 'discover'

type DeskPayout = {
  id: string
  amount: number
  method: string
  holder: string
  status: string
  reference: string
  createdAt: string
  currency?: string
  detail?: string
}

const emptyPayouts: DeskPayout[] = []

const nav: { id: Desk; label: string }[] = [
  { id: 'dashboard', label: 'Dashboard' },
  { id: 'overview', label: 'Overview' },
  { id: 'accounts', label: 'All users' },
  { id: 'shops', label: 'Shops' },
  { id: 'notes', label: 'Seller notes' },
  { id: 'guests', label: 'Free shops' },
  { id: 'channels', label: 'Channels' },
  { id: 'videos', label: 'Videos' },
  { id: 'copyright', label: 'Copyright' },
  { id: 'notice', label: 'Buyer email' },
  { id: 'updates', label: 'Updates' },
  { id: 'feed', label: 'For You' },
  { id: 'banners', label: 'Home banners' },
  { id: 'catalog', label: 'Catalog' },
  { id: 'orders', label: 'Orders' },
  { id: 'payouts', label: 'Payouts' },
  { id: 'coupons', label: 'Coupons' },
  { id: 'support', label: 'Support' },
  { id: 'reports', label: 'Reports' },
  { id: 'official', label: 'RGM Official' },
  { id: 'downloads', label: 'Downloads' },
  { id: 'ytdownload', label: 'YT downloader' },
  { id: 'badges', label: 'Blue tick' },
  { id: 'ads', label: 'Client ads' },
  { id: 'rules', label: 'Rules' },
  { id: 'anthropic', label: 'Anthropic AI' },
  { id: 'amazon', label: 'Affiliate' },
  { id: 'freelibrary', label: 'Free library' },
  { id: 'discover', label: 'Discover posts' },
]

const payoutStatuses = ['Request submitted', 'Processing', 'Payout completed']

function usd(amount: number) {
  return `$${amount.toFixed(2)}`
}

function feedRows(input: {
  shops: ShopRecord[]
  videos: VideoCase[]
  films: OfficialFilm[]
  shared: SharedVideo[]
  assets: OfficialAsset[]
  sellerListings: SellerFileListing[]
  ads: Campaign[]
  deals: Sponsorship[]
  ticked: Set<string>
}) {
  const rows = [
    ...input.shops.map((item) => ({
      id: item.id,
      pin: shopPin(item.name),
      title: item.name,
      channel: item.name,
      kind: 'Shop',
      ticked: input.ticked.has(item.name.toLowerCase()),
    })),
    ...input.assets.map((item) => ({ id: item.id, pin: item.id, title: item.title, channel: 'RGM Official', kind: 'Template' })),
    ...listings.map((item) => ({ id: item.id, pin: item.id, title: item.title, channel: item.seller, kind: 'Template' })),
    ...input.sellerListings.map((item) => ({ id: item.id, pin: item.id, title: item.title, channel: item.seller, kind: 'Template' })),
    ...input.ads.map((item) => ({
      id: item.id,
      pin: item.id,
      title: item.name,
      channel: item.website,
      kind: item.goal === 'Video mention sponsorship' ? 'Brand video' : 'Brand website',
    })),
    ...input.deals.map((item) => ({
      id: item.id,
      pin: dealPin(item.id),
      extraPins: [namePin(item.brand)],
      title: item.brand,
      channel: item.deliverable,
      kind: 'Brand deal',
    })),
    ...input.videos.map((item) => ({ id: item.id, pin: item.id, title: item.title, channel: item.channel, kind: item.kind })),
    ...input.films.map((item) => ({ id: item.id, pin: item.id, title: item.title, channel: 'RGM Official', kind: item.kind })),
    ...input.shared.map((item) => ({ id: item.id, pin: item.id, title: item.title, channel: item.channel, kind: item.kind })),
  ]
  const seen = new Set<string>()
  return rows.filter((row) => {
    if (seen.has(row.pin)) return false
    seen.add(row.pin)
    return true
  })
}

export function AdminApp() {
  const [desk, setDesk] = useState<Desk>('overview')
  const [banners, setBanners] = useDesk<HomeBanner[]>(bannerKey, starterBanners)
  const [catalog, setCatalog] = useDesk<CatalogMap>(catalogKey, emptyCatalog)
  const [holds, setHolds] = useDesk<string[]>(holdsKey, emptyIds)
  const [orders, setOrders] = useDesk<Purchase[]>(ordersKey, emptyOrders)
  const [payouts, setPayouts] = useDesk<DeskPayout[]>(payoutKey, emptyPayouts)
  const [coupons, setCoupons] = useDesk<CouponLive[]>(couponKey, starterCoupons)
  const [hiddenFilms, setHiddenFilms] = useDesk<string[]>(filmsKey, emptyIds)
  const [inbox, setInbox] = useDesk(ownerKey, starterInbox)
  const [rules, setRules] = useDesk<DeskRules>(rulesKey, defaultRules)
  const [feed, setFeed] = useDesk<FeedRank>(feedKey, defaultFeed)
  const sharedVideos = useLive(publicVideosKey, [] as SharedVideo[])
  const sellerListings = useLive(sellerListingsKey, [] as SellerFileListing[])
  const [shops, setShops] = useDesk<ShopRecord[]>(shopsKey, starterShops)
  const [channels, setChannels] = useDesk<ChannelRecord[]>(channelsKey, starterChannels)
  const [videos, setVideos] = useDesk<VideoCase[]>(videosKey, starterVideos)
  const [copyrights, setCopyrights] = useDesk<CopyrightMark[]>(copyrightKey, emptyCopyright)
  const sellerLetters = useSellerMail()
  const buyerChats = useLive(buyerChatKey, [] as BuyerMessage[])
  const [reports, setReports] = useDesk(reportsKey, starterReports)
  const [threads, setThreads] = useDesk<SupportThread[]>(supportKey, starterThreads)
  const [assets, setAssets] = useDesk<OfficialAsset[]>(officialAssetsKey, emptyAssets)
  const [officialFilms, setOfficialFilms] = useDesk<OfficialFilm[]>(officialFilmsKey, emptyFilms)
  const [badges, setBadges] = useDesk<BlueBadge[]>(badgesKey, emptyBadges)
  const [ads, setAds] = useDesk<Campaign[]>(adsKey, starterAds)
  const [deals] = useDesk<Sponsorship[]>(dealsKey, starterDeals)
  const [updates, setUpdates] = useDesk<AppUpdate[]>(updatesKey, emptyUpdates)
  const [amazonShelf, setAmazonShelf] = useDesk<AmazonAffiliateShelf>(amazonAffiliateKey, emptyAmazonShelf)
  const [freeShelf, setFreeShelf] = useDesk<FreeLibraryShelf>(freeLibraryKey, emptyFreeLibrary)
  const [discoverPosts, setDiscoverPosts] = useDesk<CreatorPost[]>(creatorPostsKey, emptyCreatorPosts)
  const [session, setSession] = useState(false)
  const [gateNote, setGateNote] = useState('')
  const [query, setQuery] = useState('')
  const [authReady, setAuthReady] = useState(!supabase)
  const [adminId, setAdminId] = useState<string | null>(null)
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [mfaCode, setMfaCode] = useState('')
  const [mfaFactorId, setMfaFactorId] = useState('')
  const [mfaQr, setMfaQr] = useState('')
  const [mfaSecret, setMfaSecret] = useState('')
  const [needMfa, setNeedMfa] = useState(false)
  const [authNote, setAuthNote] = useState('')
  const [publishNote, setPublishNote] = useState('')
  const [gateOpen, setGateOpen] = useState(() => {
    if (typeof window === 'undefined') return false
    try {
      return sessionStorage.getItem(DESK_UNLOCK_STORE) === '1'
    } catch {
      return false
    }
  })
  const idleTimer = useRef<number | null>(null)

  const unlocked = session

  useEffect(() => {
    if (!unlocked) return
    const tree = taxonomyPayload()
    writeJson(catalogTaxonomyKey, tree)
    void pushDocument(catalogTaxonomyKey, tree)
  }, [unlocked])

  useEffect(() => {
    if (!gateOpen) {
      setAuthReady(true)
      return
    }
    // Cover unlock must always land on password + 2FA — never resume an old aal2 session.
    let alive = true
    setAuthReady(false)
    setSession(false)
    setAdminId(null)
    setNeedMfa(false)
    setMfaQr('')
    setMfaSecret('')
    setMfaFactorId('')
    void (supabase?.auth.signOut() ?? Promise.resolve()).finally(() => {
      if (!alive) return
      setAuthReady(true)
      setGateNote('Enter account + password. 2FA code is required next.')
    })
    return () => {
      alive = false
    }
  }, [gateOpen])

  useEffect(() => {
    if (!unlocked) return
    const bump = () => {
      if (idleTimer.current) window.clearTimeout(idleTimer.current)
      idleTimer.current = window.setTimeout(() => {
        signOut()
        setGateNote('Session locked after idle timeout. Sign in again.')
      }, DESK_IDLE_MS)
    }
    bump()
    const events: Array<keyof WindowEventMap> = ['pointerdown', 'keydown', 'mousemove', 'touchstart']
    events.forEach((name) => window.addEventListener(name, bump))
    return () => {
      if (idleTimer.current) window.clearTimeout(idleTimer.current)
      events.forEach((name) => window.removeEventListener(name, bump))
    }
  }, [unlocked])

  async function finishUnlock() {
    if (!supabase) return
    const gate = await unlockDeskSession(supabase)
    if (gate.ok) {
      setAdminId(gate.userId)
      setSession(true)
      setNeedMfa(false)
      setMfaCode('')
      setMfaQr('')
      setGateNote('')
      setPassword('')
      setAuthNote('Signed in.')
      return
    }
    if (gate.needMfa) {
      setNeedMfa(true)
      setEmail('')
      setPassword('')
      setMfaFactorId(gate.factorId)
      setGateNote(gate.message)
      if (gate.needEnroll || !gate.factorId) {
        setGateNote('Preparing 2FA QR…')
        const enrolled = await enrollTotp(supabase)
        if (enrolled.ok) {
          setMfaFactorId(enrolled.factorId)
          setMfaQr(enrolled.qr)
          setMfaSecret(enrolled.secret)
          setGateNote('Scan this QR in Google Authenticator / Authy, then enter the 6-digit code.')
        } else {
          setMfaQr('')
          setMfaSecret('')
          setGateNote(enrolled.message)
        }
      } else {
        setMfaQr('')
        setMfaSecret('')
      }
      return
    }
    setSession(false)
    setAdminId(null)
    setGateNote(gate.message)
  }

  async function signInBackend() {
    if (!supabase) return
    setAuthNote('')
    setGateNote('')
    const lock = deskLockStatus()
    if (lock.locked) {
      setGateNote(lock.message)
      return
    }
    if (!email.trim() || !password.trim()) {
      setGateNote('Email and password are required.')
      return
    }
    const mail = email.trim()
    const pass = password
    // Clear identity fields from the form immediately — never keep them on screen after submit.
    setEmail('')
    setPassword('')
    const { data, error } = await supabase.auth.signInWithPassword({ email: mail, password: pass })
    if (error || !data.user) {
      const next = deskLockFail()
      setGateNote(next.message || error?.message || 'Sign-in failed.')
      return
    }
    deskLockClear()
    await finishUnlock()
  }

  async function confirmMfa() {
    if (!supabase || !mfaFactorId || !mfaCode.trim()) {
      setGateNote('Enter the 6-digit authenticator code.')
      return
    }
    const lock = deskLockStatus()
    if (lock.locked) {
      setGateNote(lock.message)
      return
    }
    const verified = await verifyTotp(supabase, mfaFactorId, mfaCode)
    if (!verified.ok) {
      const next = deskLockFail()
      setGateNote(next.message || verified.message)
      return
    }
    deskLockClear()
    await finishUnlock()
  }

  function saveCopyright(next: CopyrightMark[]) {
    const previous = Array.isArray(copyrights) ? copyrights : []
    const wasBlocked = new Set(previous.filter((item) => item.status === 'copyright').map((item) => item.id))
    const seeded = next.filter((item) => item.status === 'copyright' && !wasBlocked.has(item.id))
    let cascaded = next.map((item) => (item.status === 'copyright' && !item.signal ? { ...item, signal: 'manual' as const } : item))
    for (const seed of seeded) {
      if (!seed.hash) continue
      cascaded = cascaded.map((row) =>
        row.hash === seed.hash && row.status !== 'copyright'
          ? {
              ...row,
              status: 'copyright' as const,
              signal: 'match' as const,
              flagNote: `System flag: same file as copyright strike “${seed.title}”. Taken off live automatically.`,
            }
          : row,
      )
    }
    const newlyBlocked = cascaded.filter((item) => item.status === 'copyright' && !wasBlocked.has(item.id))
    setCopyrights(cascaded)
    const blocked = new Set(cascaded.filter((item) => item.status === 'copyright').map((item) => item.id))
    const videoIds = cascaded.filter((item) => item.kind === 'video' && blocked.has(item.id)).map((item) => item.id)
    const released = new Set(cascaded.filter((item) => item.status !== 'copyright').map((item) => item.id))
    setHiddenFilms([...hiddenFilms.filter((id) => !released.has(id)), ...videoIds])
    const book = { ...(catalog && typeof catalog === 'object' ? catalog : {}) }
    for (const item of cascaded) {
      if (item.kind !== 'template') continue
      book[item.id] = { hidden: item.status === 'copyright', price: book[item.id]?.price ?? null }
    }
    setCatalog(book)
    const rows = Array.isArray(videos) ? videos : starterVideos
    setVideos(rows.map((video) => (blocked.has(video.id) ? { ...video, status: 'removed' } : video)))
    for (const item of newlyBlocked) {
      void warnCopyrightSeller(item)
      if (item.kind === 'video') void removeSharedVideo(item.id)
    }
  }

  function saveVideos(next: VideoCase[]) {
    setVideos(next)
    const blocked = next.filter((item) => item.status !== 'live').map((item) => item.id)
    const released = new Set(next.filter((item) => item.status === 'live').map((item) => item.id))
    setHiddenFilms([...hiddenFilms.filter((id) => !released.has(id)), ...blocked])
  }

  async function openDesk() {
    if (!supabase) {
      setGateNote('Supabase is not connected. Desk login requires Auth.')
      return
    }
    if (needMfa) {
      await confirmMfa()
      return
    }
    await signInBackend()
  }

  function signOut() {
    setSession(false)
    setPassword('')
    setEmail('')
    setMfaCode('')
    setMfaQr('')
    setMfaSecret('')
    setMfaFactorId('')
    setNeedMfa(false)
    setAdminId(null)
    setGateOpen(false)
    try {
      sessionStorage.removeItem(DESK_UNLOCK_STORE)
    } catch {
      /* ignore */
    }
    void supabase?.auth.signOut()
  }

  if (!gateOpen) {
    return (
      <DeskCover
        onUnlock={() => {
          // Always force a fresh password + 2FA — never reuse an old aal2 session.
          setSession(false)
          setAdminId(null)
          setNeedMfa(false)
          setMfaCode('')
          setMfaQr('')
          setMfaSecret('')
          setMfaFactorId('')
          setEmail('')
          setPassword('')
          setGateNote('')
          setAuthReady(true)
          void supabase?.auth.signOut().finally(() => {
            setGateOpen(true)
          })
        }}
      />
    )
  }

  if (!authReady) {
    return (
      <main className="gate">
        <h1>Access</h1>
        <p className="lede">Checking secure connection…</p>
      </main>
    )
  }

  if (!unlocked) {
    return (
      <main className="gate">
        <h1>Access</h1>
        <p className="lede">
          {needMfa
            ? mfaQr || mfaSecret
              ? 'Scan the QR (or type the secret into your authenticator), then enter the 6-digit code.'
              : '2FA required — enter the 6-digit code from your authenticator app.'
            : 'Enter your private account + password. 2FA is required. Admin rights come only from the server.'}
        </p>
        {deskLockStatus().locked ? (
          <p className="warn">{deskLockStatus().message}</p>
        ) : (
          <>
            {!needMfa && (
              <>
                <label className="field">
                  <span>Key</span>
                  <input
                    type="password"
                    value={email}
                    autoComplete="off"
                    placeholder="••••••••"
                    spellCheck={false}
                    autoCapitalize="off"
                    autoCorrect="off"
                    onChange={(event) => setEmail(event.target.value)}
                  />
                </label>
                <label className="field">
                  <span>Password</span>
                  <input
                    type="password"
                    value={password}
                    autoComplete="current-password"
                    required
                    onChange={(event) => setPassword(event.target.value)}
                  />
                </label>
              </>
            )}
            {needMfa && (
              <>
                {mfaQr ? (
                  <div className="mfa-qr-wrap">
                    <img className="mfa-qr" src={mfaQr} alt="2FA QR" width={220} height={220} />
                  </div>
                ) : null}
                {mfaSecret ? (
                  <p className="mfa-secret">
                    If QR is blank, add this secret in your app:{' '}
                    <code>{mfaSecret}</code>
                  </p>
                ) : null}
                {!mfaQr && !mfaSecret && gateNote.includes('Preparing') ? (
                  <p className="lede">Loading QR…</p>
                ) : null}
                <label className="field">
                  <span>2FA code</span>
                  <input
                    type="text"
                    inputMode="numeric"
                    autoComplete="one-time-code"
                    value={mfaCode}
                    onChange={(event) => setMfaCode(event.target.value)}
                  />
                </label>
                <button
                  type="button"
                  className="text-btn"
                  onClick={() => {
                    if (!supabase) return
                    setMfaCode('')
                    setGateNote('Preparing 2FA QR…')
                    void enrollTotp(supabase).then((enrolled) => {
                      if (enrolled.ok) {
                        setMfaFactorId(enrolled.factorId)
                        setMfaQr(enrolled.qr)
                        setMfaSecret(enrolled.secret)
                        setGateNote('Scan this QR in Google Authenticator / Authy, then enter the 6-digit code.')
                      } else {
                        setMfaQr('')
                        setMfaSecret('')
                        setGateNote(enrolled.message)
                      }
                    })
                  }}
                >
                  Show QR again
                </button>
              </>
            )}
            {gateNote && <p className="warn">{gateNote}</p>}
            <button type="button" className="btn" onClick={() => void openDesk()}>
              {needMfa ? 'Verify 2FA' : 'Continue'}
            </button>
          </>
        )}
      </main>
    )
  }

  const liveBanners = (Array.isArray(banners) ? banners : []).filter((item) => item.live).length
  const shopRows = Array.isArray(shops) ? shops : starterShops
  const reportRows = Array.isArray(reports) ? reports : starterReports
  const copyrightRows = Array.isArray(copyrights) ? copyrights : []
  const copyrightWaiting = copyrightRows.filter((item) => item.status === 'review').length
  const copyrightStruck = copyrightRows.filter((item) => item.status === 'copyright').length
  const pendingShops = shopRows.filter((item) => item.status === 'pending').length
  const openReports = reportRows.filter((item) => item.status === 'open').length
  const openPayouts = (Array.isArray(payouts) ? payouts : []).filter((item) => item.status !== 'Payout completed').length

  return (
    <div className="desk">
      <aside className="side">
        <h1>Console</h1>
        <p className="side-note">Operations for shops, channels, films, reports, and the official store.</p>
        <nav>
          {nav.map((item) => (
            <button key={item.id} type="button" className={desk === item.id ? 'on' : ''} onClick={() => setDesk(item.id)}>
              <span>{item.label}</span>
              {item.id === 'copyright' && copyrightWaiting > 0 && <em className="nav-count">{copyrightWaiting}</em>}
              {item.id === 'reports' && openReports > 0 && <em className="nav-count">{openReports}</em>}
            </button>
          ))}
        </nav>
        <a className="shop-link" href="/">
          Open the shop
        </a>
        <button type="button" className="text-btn" onClick={signOut}>
          Sign out
        </button>
      </aside>
      <section className="main">
        {desk === 'dashboard' && (
          <>
            <article className="card plain profit-line backend-card">
              <div>
                <strong>{supabase ? 'Supabase connected' : 'Supabase not connected yet'}</strong>
                <span>
                  {supabase
                    ? adminId
                      ? 'Signed in. Send this browser’s desk to the database.'
                      : 'The project is connected. Sign in after the database tables exist, then send this desk.'
                    : 'Copy .env.example to .env.local and paste the project URL and anon key. Do not paste the service role key.'}
                </span>
                {authNote && <span>{authNote}</span>}
                {publishNote && <span>{publishNote}</span>}
              </div>
              {supabase && adminId && (
                <button
                  type="button"
                  className="btn"
                  onClick={() => {
                    void publishDocuments(deskKeys).then((note) => setPublishNote(note || 'Sent to Supabase.'))
                  }}
                >
                  Send to Supabase
                </button>
              )}
            </article>
            <DashboardDesk
            orders={Array.isArray(orders) ? orders : []}
            ads={Array.isArray(ads) ? ads : starterAds}
            deals={Array.isArray(deals) ? deals : starterDeals}
            payouts={Array.isArray(payouts) ? payouts : []}
            payoutFeePercent={rules.payoutFeePercent ?? defaultRules.payoutFeePercent}
            copyrightWaiting={copyrightWaiting}
            copyrightStruck={copyrightStruck}
            onOpenCopyright={() => setDesk('copyright')}
            reports={reportRows}
            onOpenReports={() => setDesk('reports')}
          />
          </>
        )}

        {desk === 'overview' && (
          <>
            <header className="head">
              <h2>Overview</h2>
              <p>
                Counts come from the same store the shop reads. Supabase policies for an admin account are in the project. This page does not hold a service key. Connect the project URL and anon key when you want these rows in the database.
              </p>
            </header>
            <div className="stats">
              <article>
                <span>Shops waiting</span>
                <strong>{pendingShops}</strong>
              </article>
              <article>
                <span>Open reports</span>
                <strong>{openReports}</strong>
              </article>
              <article>
                <span>Copyright waiting</span>
                <strong>{copyrightWaiting}</strong>
              </article>
              <article>
                <span>Copyright removed</span>
                <strong>{copyrightStruck}</strong>
              </article>
              <article>
                <span>Live banners</span>
                <strong>{liveBanners}</strong>
              </article>
              <article>
                <span>Orders</span>
                <strong>{Array.isArray(orders) ? orders.length : 0}</strong>
              </article>
              <article>
                <span>Open payouts</span>
                <strong>{openPayouts}</strong>
              </article>
              <article>
                <span>Official files</span>
                <strong>{Array.isArray(assets) ? assets.length : 0}</strong>
              </article>
            </div>
            <article className="card plain" style={{ marginTop: 18 }}>
              <div>
                <strong>{rules.sellingOpen === false ? 'Selling is off' : 'Selling is on'}</strong>
                <span>Off stops template listing and video uploads. Buying and watching stay open.</span>
              </div>
              <button
                type="button"
                className="btn"
                onClick={() => setRules({ ...defaultRules, ...rules, sellingOpen: rules.sellingOpen === false })}
              >
                {rules.sellingOpen === false ? 'Turn selling on' : 'Turn selling off'}
              </button>
            </article>
          </>
        )}

        {desk === 'accounts' && (
          <AccountsDesk
            shops={shopRows}
            channels={Array.isArray(channels) ? channels : starterChannels}
            orders={Array.isArray(orders) ? orders : []}
            ads={Array.isArray(ads) ? ads : starterAds}
            holds={holds}
            onShops={setShops}
            onChannels={setChannels}
            onHolds={setHolds}
          />
        )}

        {desk === 'shops' && (
          <ShopDesk shops={shopRows} holds={holds} orders={orders} onShops={setShops} onHolds={setHolds} />
        )}

        {desk === 'notes' && <SellerNotesDesk shops={shopRows} letters={sellerLetters} />}

        {desk === 'guests' && <FreeShops signedIn={Boolean(adminId)} onSignIn={() => setDesk('dashboard')} />}

        {desk === 'channels' && <ChannelDesk channels={Array.isArray(channels) ? channels : starterChannels} onChange={setChannels} />}

        {desk === 'videos' && (
          <VideoDesk
            videos={Array.isArray(videos) ? videos : starterVideos}
            copyrightIds={(Array.isArray(copyrights) ? copyrights : []).filter((item) => item.status === 'copyright').map((item) => item.id)}
            onChange={saveVideos}
          />
        )}

        {desk === 'copyright' && <CopyrightDesk rows={Array.isArray(copyrights) ? copyrights : []} onChange={saveCopyright} />}
        {desk === 'notice' && (
          <NoticeDesk
            knownEmails={[
              ...shopRows.map((shop) => shop.email ?? ''),
              ...(Array.isArray(buyerChats) ? buyerChats : []).map((row) => row.buyerEmail),
            ]}
          />
        )}
        {desk === 'updates' && <UpdatesDesk rows={Array.isArray(updates) ? updates : []} onChange={setUpdates} />}

        {desk === 'feed' && (
          <FeedDesk
            rows={feedRows({
              shops: shopRows,
              videos: Array.isArray(videos) ? videos : starterVideos,
              films: Array.isArray(officialFilms) ? officialFilms : emptyFilms,
              shared: Array.isArray(sharedVideos) ? sharedVideos : [],
              assets: Array.isArray(assets) ? assets : emptyAssets,
              sellerListings: Array.isArray(sellerListings) ? sellerListings : [],
              ads: Array.isArray(ads) ? ads : starterAds,
              deals: Array.isArray(deals) ? deals : starterDeals,
              ticked: new Set([
                ...shopRows.filter((item) => item.verified).map((item) => item.name.toLowerCase()),
                ...(Array.isArray(channels) ? channels : starterChannels).filter((item) => item.verified).map((item) => item.name.toLowerCase()),
                ...(Array.isArray(badges) ? badges : emptyBadges).map((item) => item.name.toLowerCase()),
              ]),
            })}
            rank={{ ...defaultFeed, ...feed, trending: Array.isArray(feed?.trending) ? feed.trending : [] }}
            sellingOpen={rules.sellingOpen !== false}
            onRank={setFeed}
            onSelling={(open) => setRules({ ...defaultRules, ...rules, sellingOpen: open })}
            onTick={(name, on) => {
              const key = name.toLowerCase()
              setBadges(
                on
                  ? (Array.isArray(badges) ? badges : emptyBadges).some((item) => item.name.toLowerCase() === key)
                    ? Array.isArray(badges)
                      ? badges
                      : emptyBadges
                    : [{ id: `badge-${Date.now()}`, name, role: 'seller' }, ...(Array.isArray(badges) ? badges : emptyBadges)]
                  : (Array.isArray(badges) ? badges : emptyBadges).filter((item) => item.name.toLowerCase() !== key),
              )
              setShops(shopRows.map((item) => (item.name.toLowerCase() === key ? { ...item, verified: on } : item)))
              setChannels((Array.isArray(channels) ? channels : starterChannels).map((item) => (item.name.toLowerCase() === key ? { ...item, verified: on } : item)))
            }}
          />
        )}

        {desk === 'support' && (
          <SupportDesk
            threads={Array.isArray(threads) ? threads : starterThreads}
            onThreads={setThreads}
            ownerNotes={Array.isArray(inbox) ? inbox : starterInbox}
            onOwner={(text) => setInbox([...(Array.isArray(inbox) ? inbox : starterInbox), { from: 'owner', text }])}
          />
        )}

        {desk === 'reports' && (
          <ReportDesk
            reports={reportRows}
            videos={Array.isArray(videos) ? videos : starterVideos}
            onReports={setReports}
            onVideos={saveVideos}
            onHideTemplate={(id) =>
              setCatalog({
                ...catalog,
                [id]: { hidden: true, price: catalog[id]?.price ?? null },
              })
            }
          />
        )}

        {desk === 'badges' && (
          <BadgeDesk
            badges={Array.isArray(badges) ? badges : emptyBadges}
            onChange={(next) => {
              setBadges(next)
              const keys = new Set(next.map((item) => item.name.trim().toLowerCase()))
              setShops(
                shopRows.map((shop) => {
                  const names = [shop.name, shop.owner, shop.channelName, shop.email]
                    .filter((item): item is string => Boolean(item))
                    .map((item) => item.toLowerCase())
                  return names.some((item) => keys.has(item)) ? { ...shop, verified: true } : shop
                }),
              )
            }}
          />
        )}

        {desk === 'downloads' && <DownloadLogDesk />}

        {desk === 'ytdownload' && <YouTubeDesk />}

        {desk === 'ads' && <AdsDesk ads={Array.isArray(ads) ? ads : starterAds} onChange={setAds} />}

        {desk === 'official' && (
          <>
            <article className="card plain profit-line backend-card">
              <div>
                <strong>{supabase ? 'Listings go live on Buy' : 'Supabase is not connected'}</strong>
                <span>
                  {!supabase
                    ? 'Supabase is not connected, so files stay in this browser.'
                    : adminId
                      ? 'Each file you list opens on Buy for every country.'
                      : 'Complete password + 2FA at the gate first. Admin identity is never shown here.'}
                </span>
                {authNote && <span>{authNote}</span>}
              </div>
            </article>
            <OfficialDesk
              assets={Array.isArray(assets) ? assets : emptyAssets}
              films={Array.isArray(officialFilms) ? officialFilms : emptyFilms}
              canPublish={Boolean(supabase)}
              onAssets={setAssets}
              onFilms={setOfficialFilms}
            />
          </>
        )}

        {desk === 'banners' && (
          <Banners
            rows={Array.isArray(banners) ? banners : starterBanners}
            onChange={setBanners}
          />
        )}

        {desk === 'catalog' && (
          <>
            <header className="head">
              <h2>Catalog</h2>
              <p>Hide a file or set its price. A file listed free can get a USD price later. Home and Buy share these ids. A held seller is already off the shelf.</p>
            </header>
            <label className="field search">
              <span>Search files</span>
              <input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Title or seller" />
            </label>
            <div className="stack">
              {[
                ...officialListings(Array.isArray(assets) ? assets : emptyAssets),
                ...(Array.isArray(sellerListings) ? sellerListings : []).map(asShopListing),
              ]
                .filter((item, index, rows) => rows.findIndex((row) => row.id === item.id) === index)
                .filter((item) => {
                  const needle = query.trim().toLowerCase()
                  if (!needle) return true
                  return `${item.title} ${item.seller}`.toLowerCase().includes(needle)
                })
                .map((item) => {
                  const rule = catalog[item.id]
                  const held = holds.some((name) => name.toLowerCase() === item.seller.toLowerCase())
                  return (
                    <article key={item.id} className={`card ${rule?.hidden || held ? 'dim' : ''}`}>
                      <img src={item.image} alt="" />
                      <div>
                        <strong>{item.title}</strong>
                        <span>
                          {item.seller}
                          {held ? ' · seller held' : ''}
                          {item.offer ? ` · ${item.offer}` : ''}
                        </span>
                      </div>
                      <label className="field slim">
                        <span>Price</span>
                        <input
                          inputMode="decimal"
                          value={rule?.price ?? item.price}
                          onChange={(event) => {
                            const next = Number(event.target.value)
                            setCatalog({
                              ...catalog,
                              [item.id]: {
                                hidden: rule?.hidden ?? false,
                                price: Number.isFinite(next) ? next : null,
                              },
                            })
                          }}
                        />
                      </label>
                      <button
                        type="button"
                        className="btn ghost"
                        onClick={() =>
                          setCatalog({
                            ...catalog,
                            [item.id]: { hidden: false, price: null },
                          })
                        }
                      >
                        Reset
                      </button>
                      <button
                        type="button"
                        className={`btn ${rule?.hidden ? '' : 'ghost'}`}
                        onClick={() =>
                          setCatalog({
                            ...catalog,
                            [item.id]: { hidden: !rule?.hidden, price: rule?.price ?? null },
                          })
                        }
                      >
                        {rule?.hidden ? 'Show' : 'Hide'}
                      </button>
                    </article>
                  )
                })}
            </div>
          </>
        )}

        {desk === 'orders' && (
          <>
            <header className="head">
              <h2>Orders</h2>
              <p>Refund closes the file on the shop. A refund after download still needs the seller in the app.</p>
            </header>
            {orders.length === 0 ? (
              <p className="empty">No payments on this browser yet.</p>
            ) : (
              <div className="stack">
                {orders.map((order) => (
                  <article key={order.id} className="card plain">
                    <div>
                      <strong>{order.title}</strong>
                      <span>
                        {order.seller} · {order.method} · {usd(order.amount)} · {order.id}
                      </span>
                    </div>
                    <em>{order.refunded ? 'Refunded' : order.downloaded ? 'Downloaded' : 'Paid'}</em>
                    <button
                      type="button"
                      className="btn"
                      disabled={order.refunded}
                      onClick={() => setOrders(orders.map((item) => (item.id === order.id ? { ...item, refunded: true } : item)))}
                    >
                      Refund
                    </button>
                  </article>
                ))}
              </div>
            )}
          </>
        )}

        {desk === 'payouts' && (
          <>
            <header className="head">
              <h2>Payouts</h2>
              <p>Move a seller withdrawal through submitted, processing, and completed.</p>
            </header>
            {payouts.length === 0 ? (
              <p className="empty">No withdrawal requests yet.</p>
            ) : (
              <div className="stack">
                {payouts.map((item) => (
                  <article key={item.id} className="card plain">
                    <div>
                      <strong>
                        {usd(item.amount)} · {item.method}
                      </strong>
                      <span>
                        {item.holder} · {item.reference} · {item.createdAt}
                      </span>
                    </div>
                    <label className="field slim">
                      <span>Status</span>
                      <select
                        value={item.status}
                        onChange={(event) =>
                          setPayouts(payouts.map((row) => (row.id === item.id ? { ...row, status: event.target.value } : row)))
                        }
                      >
                        {payoutStatuses.map((status) => (
                          <option key={status}>{status}</option>
                        ))}
                      </select>
                    </label>
                  </article>
                ))}
              </div>
            )}
          </>
        )}

        {desk === 'coupons' && (
          <>
            <header className="head">
              <h2>Coupons</h2>
              <p>Turn a code off and it leaves the redeem sheet. Percent is what the shop applies.</p>
            </header>
            <div className="stack">
              {coupons.map((offer) => (
                <article key={offer.kind} className="card plain">
                  <label className="field">
                    <span>Title</span>
                    <input
                      value={offer.title}
                      onChange={(event) =>
                        setCoupons(coupons.map((item) => (item.kind === offer.kind ? { ...item, title: event.target.value } : item)))
                      }
                    />
                  </label>
                  <label className="field">
                    <span>Code</span>
                    <input
                      value={offer.code}
                      onChange={(event) =>
                        setCoupons(coupons.map((item) => (item.kind === offer.kind ? { ...item, code: event.target.value } : item)))
                      }
                    />
                  </label>
                  <label className="field slim">
                    <span>Percent</span>
                    <input
                      inputMode="numeric"
                      value={offer.percent}
                      onChange={(event) => {
                        const percent = Number(event.target.value)
                        setCoupons(
                          coupons.map((item) =>
                            item.kind === offer.kind ? { ...item, percent: Number.isFinite(percent) ? percent : item.percent } : item,
                          ),
                        )
                      }}
                    />
                  </label>
                  <button
                    type="button"
                    className={`btn ${offer.live ? '' : 'ghost'}`}
                    onClick={() => setCoupons(coupons.map((item) => (item.kind === offer.kind ? { ...item, live: !item.live } : item)))}
                  >
                    {offer.live ? 'Live' : 'Off'}
                  </button>
                </article>
              ))}
            </div>
          </>
        )}

        {desk === 'rules' && (
          <Rules rules={{ ...defaultRules, ...rules }} onRules={setRules} />
        )}

        {desk === 'anthropic' && <AnthropicAgentDesk />}

        {desk === 'amazon' && (
          <AmazonAffiliateDesk
            shelf={parseAmazonShelf(amazonShelf)}
            onChange={async (next) => {
              const reason = await setAmazonShelf(next)
              return typeof reason === 'string' ? reason : ''
            }}
          />
        )}

        {desk === 'freelibrary' && (
          <FreeLibraryDesk
            shelf={parseFreeLibrary(freeShelf)}
            onChange={async (next) => {
              const reason = await setFreeShelf(next)
              return typeof reason === 'string' ? reason : ''
            }}
          />
        )}

        {desk === 'discover' && (
          <DiscoverPostsDesk
            posts={cleanCreatorPosts(discoverPosts)}
            onChange={async (next) => {
              const reason = await setDiscoverPosts(next)
              return typeof reason === 'string' ? reason : ''
            }}
          />
        )}
      </section>
    </div>
  )
}

function FreeShops({ signedIn, onSignIn }: { signedIn: boolean; onSignIn: () => void }) {
  const [email, setEmail] = useState('')
  const [guests, setGuests] = useState<string[]>([])
  const [note, setNote] = useState('')
  const [busy, setBusy] = useState(false)

  useEffect(() => {
    if (!signedIn) return
    let alive = true
    void readGuestShops().then((result) => {
      if (!alive) return
      setGuests(result.guests)
      if (!result.ok && result.reason) setNote(result.reason)
    })
    return () => {
      alive = false
    }
  }, [signedIn])

  async function addEmail() {
    const next = email.trim().toLowerCase()
    if (!next.includes('@')) {
      setNote('Add a real email address.')
      return
    }
    setBusy(true)
    const result = await grantGuestShop(next)
    setBusy(false)
    setNote(result.ok ? `${next} can open a shop free.` : result.reason ?? 'That email was not saved.')
    if (result.ok) {
      setGuests(result.guests)
      setEmail('')
    }
  }

  async function removeEmail(target: string) {
    setBusy(true)
    const result = await revokeGuestShop(target)
    setBusy(false)
    setGuests(result.ok ? result.guests : guests)
    setNote(result.ok ? `${target} removed.` : result.reason ?? 'That email was not removed.')
  }

  return (
    <>
      <header className="head">
        <h2>Free shops</h2>
        <p>Add a relative or a friend by email. They sign up with that same email and open a seller shop with no $10 fee. The shop still waits for approval.</p>
      </header>
      {!signedIn ? (
        <article className="card plain">
          <div>
            <strong>Sign in first</strong>
            <span>The free shop list is saved from the desk account, so it works on their phone too.</span>
          </div>
          <button type="button" className="btn" onClick={onSignIn}>
            Sign in
          </button>
        </article>
      ) : (
        <>
          <div className="stack">
            <article className="card plain">
              <label className="field">
                <span>Email</span>
                <input type="email" value={email} placeholder="name@email.com" onChange={(event) => setEmail(event.target.value)} />
              </label>
              <button type="button" className="btn" disabled={busy} onClick={() => void addEmail()}>
                {busy ? 'Saving…' : 'Add free shop'}
              </button>
            </article>
            {guests.length === 0 ? (
              <p className="empty">No free-shop emails yet.</p>
            ) : (
              guests.map((item) => (
                <article key={item} className="card plain">
                  <strong>{item}</strong>
                  <button type="button" className="btn ghost" disabled={busy} onClick={() => void removeEmail(item)}>
                    Remove
                  </button>
                </article>
              ))
            )}
          </div>
          {note && <p className="lede">{note}</p>}
        </>
      )}
    </>
  )
}

function Banners({ rows, onChange }: { rows: HomeBanner[]; onChange: (rows: HomeBanner[]) => void }) {
  const [bulk, setBulk] = useState('')
  const [note, setNote] = useState('')
  const fallbackImage = bannerLibrary[0].image

  function patch(id: string, next: Partial<HomeBanner>) {
    onChange(rows.map((row) => (row.id === id ? { ...row, ...next } : row)))
  }

  function move(index: number, dir: -1 | 1) {
    const next = rows.slice()
    const swap = index + dir
    if (swap < 0 || swap >= next.length) return
    const [item] = next.splice(index, 1)
    next.splice(swap, 0, item)
    onChange(next)
  }

  return (
    <>
      <header className="head">
        <h2>Home banners</h2>
        <p>Above sits under search, before the first five templates. Below sits after those five. Paste a table, or pick many images, to list them together.</p>
      </header>
      <h3 className="group-label">Bulk banners</h3>
      <label className="field">
        <span>CSV or JSON</span>
        <textarea
          rows={5}
          value={bulk}
          placeholder={'place,kicker,title,text,cta\nabove,This week,The grand edit,Files for the week,Browse templates\nbelow,New,Print ready,Cards and menus,See the files'}
          onChange={(event) => setBulk(event.target.value)}
        />
      </label>
      <div className="banner-actions">
        <button
          type="button"
          className="btn"
          onClick={() => {
            try {
              const next = parseBanners(bulk, fallbackImage)
              if (next.length === 0) {
                setNote('No banner rows to list.')
                return
              }
              onChange([...next, ...rows])
              setBulk('')
              setNote(`Listed ${next.length} banners on Home.`)
            } catch {
              setNote('That table could not be read. Use a header row or a JSON array.')
            }
          }}
        >
          List banners
        </button>
        <label className="btn ghost">
          Pick images
          <input
            className="file-input"
            type="file"
            accept="image/*"
            multiple
            onChange={(event) => {
              const files = [...(event.target.files ?? [])]
              event.target.value = ''
              if (files.length === 0) return
              Promise.all(files.map((file) => readBanner(file))).then((images) => {
                const next: HomeBanner[] = files.map((file, index) => ({
                  id: `banner-${Date.now()}-${index}`,
                  place: 'above',
                  kicker: 'RGM',
                  title: file.name.replace(/\.[^.]+$/, ''),
                  text: 'Shown on the home screen.',
                  cta: 'Browse templates',
                  image: images[index],
                  live: true,
                }))
                onChange([...next, ...rows])
                setNote(`Listed ${next.length} image banners on Home.`)
              })
            }}
          />
        </label>
      </div>
      {note && <p className="lede">{note}</p>}
      <button
        type="button"
        className="btn"
        onClick={() =>
          onChange([
            ...rows,
            {
              id: `banner-${Date.now()}`,
              place: 'above',
              kicker: 'RGM',
              title: 'New banner',
              text: 'Shown on the home screen.',
              cta: 'Browse templates',
              image: bannerLibrary[0].image,
              live: true,
            },
          ])
        }
      >
        Add banner
      </button>
      {rows.length > 40 && <p className="lede">Showing 40 of {rows.length} banners. The rest are already live on Home.</p>}
      <div className="stack">
        {rows.slice(0, 40).map((banner, index) => (
          <article key={banner.id} className={`card banner ${banner.live ? '' : 'dim'}`}>
            <img src={banner.image} alt="" />
            <div className="banner-fields">
              <label className="field">
                <span>Kicker</span>
                <input value={banner.kicker} onChange={(event) => patch(banner.id, { kicker: event.target.value })} />
              </label>
              <label className="field">
                <span>Title</span>
                <input value={banner.title} onChange={(event) => patch(banner.id, { title: event.target.value })} />
              </label>
              <label className="field">
                <span>Text</span>
                <input value={banner.text} onChange={(event) => patch(banner.id, { text: event.target.value })} />
              </label>
              <label className="field">
                <span>Button</span>
                <input value={banner.cta} onChange={(event) => patch(banner.id, { cta: event.target.value })} />
              </label>
              <label className="field">
                <span>Place</span>
                <select value={banner.place} onChange={(event) => patch(banner.id, { place: event.target.value as HomeBanner['place'] })}>
                  <option value="above">Above the first five</option>
                  <option value="below">Below the first five</option>
                </select>
              </label>
              <label className="field">
                <span>Starts</span>
                <input type="datetime-local" value={localValue(banner.starts)} onChange={(event) => patch(banner.id, { starts: event.target.value ? new Date(event.target.value).toISOString() : '' })} />
              </label>
              <label className="field">
                <span>Ends</span>
                <input type="datetime-local" value={localValue(banner.ends)} onChange={(event) => patch(banner.id, { ends: event.target.value ? new Date(event.target.value).toISOString() : '' })} />
              </label>
              <label className="btn ghost">
                Upload image
                <input
                  className="file-input"
                  type="file"
                  accept="image/*"
                  onChange={(event) => {
                    const file = event.target.files?.[0]
                    if (!file) return
                    readBanner(file).then((image) => patch(banner.id, { image }))
                    event.target.value = ''
                  }}
                />
              </label>
              <div className="choice-row">
                {bannerLibrary.map((shot) => (
                  <button key={shot.label} type="button" className={banner.image === shot.image ? 'on' : ''} onClick={() => patch(banner.id, { image: shot.image })}>
                    {shot.label}
                  </button>
                ))}
              </div>
            </div>
            <div className="banner-actions">
              <button type="button" className="btn ghost" onClick={() => move(index, -1)}>
                Up
              </button>
              <button type="button" className="btn ghost" onClick={() => move(index, 1)}>
                Down
              </button>
              <button type="button" className={`btn ${banner.live ? '' : 'ghost'}`} onClick={() => patch(banner.id, { live: !banner.live })}>
                {banner.live ? 'Live' : 'Off'}
              </button>
              <button type="button" className="btn ghost" onClick={() => onChange(rows.filter((row) => row.id !== banner.id))}>
                Remove
              </button>
            </div>
          </article>
        ))}
      </div>
    </>
  )
}

function localValue(iso?: string) {
  if (!iso) return ''
  const date = new Date(iso)
  if (Number.isNaN(date.getTime())) return ''
  const pad = (value: number) => String(value).padStart(2, '0')
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`
}

function readBanner(file: File) {
  return new Promise<string>((resolve, reject) => {
    const reader = new FileReader()
    reader.onerror = () => reject(new Error('image'))
    reader.onload = () => {
      const image = new Image()
      image.onload = () => {
        const scale = Math.min(1, 960 / image.width)
        const canvas = document.createElement('canvas')
        canvas.width = Math.max(1, Math.round(image.width * scale))
        canvas.height = Math.max(1, Math.round(image.height * scale))
        const context = canvas.getContext('2d')
        if (!context) {
          resolve(String(reader.result))
          return
        }
        context.drawImage(image, 0, 0, canvas.width, canvas.height)
        canvas.toBlob(async (blob) => {
          const local = canvas.toDataURL('image/jpeg', 0.62)
          if (!blob) {
            resolve(local)
            return
          }
          const shared = await uploadPublicFile(`banners/${Date.now()}-${file.name}`, blob, 'image/jpeg')
          resolve(shared || local)
        }, 'image/jpeg', 0.62)
      }
      image.src = String(reader.result)
    }
    reader.readAsDataURL(file)
  })
}

function Rules({ rules, onRules }: { rules: DeskRules; onRules: (rules: DeskRules) => void }) {
  const fields: { key: Exclude<keyof DeskRules, 'sellingOpen' | 'freeSlots'>; label: string }[] = [
    { key: 'shopYearFee', label: 'Shop year fee (USD)' },
    { key: 'listMonthFee', label: 'Listing fee per month (USD)' },
    { key: 'paidSlotFee', label: 'Paid slot price (USD)' },
    { key: 'minWithdraw', label: 'Minimum withdrawal (USD)' },
    { key: 'payoutFeePercent', label: 'Payout fee percent' },
    { key: 'commissionPercent', label: 'Platform commission percent' },
    { key: 'refundHours', label: 'Refund window (hours)' },
  ]
  return (
    <>
      <header className="head">
        <h2>Rules</h2>
        <p>These numbers are what the seller shop and withdraw screen use. Console access requires password + 2FA and a server admin row.</p>
      </header>
      <div className="rules">
        {fields.map((field) => (
          <label key={field.key} className="field">
            <span>{field.label}</span>
            <input
              inputMode="decimal"
              value={rules[field.key]}
              onChange={(event) => {
                const next = Number(event.target.value)
                if (!Number.isFinite(next)) return
                onRules({ ...rules, [field.key]: next })
              }}
            />
          </label>
        ))}
      </div>
      <p className="lede">
        Templates, videos, and digital files are unlimited on RGM. A {money(rules.shopYearFee)} shop year still applies. Withdrawals start at{' '}
        {money(rules.minWithdraw)} with a {rules.payoutFeePercent}% fee.
      </p>
    </>
  )
}

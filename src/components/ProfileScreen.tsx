import { useEffect, useRef, useState } from 'react'
import { affiliateLink, ensureAffiliate, readAffiliate, type AffiliateBook } from '../affiliate'
import { sitePath } from '../siteUrl'
import { deletedVideosKey, followOfficial, followsKey, readJson, subscriptionsKey, useDesk, useDeskRules, useLive, type ChannelSubscription } from '../control'
import { adsKey, officialListings } from '../governance'
import { fileCopyright, hashFileBytes, noteCountryClaim, rememberShop, updateShopLook, useGovernance } from '../governance'
import { logCopyrightFlag, scanCopyrightText } from '../copyrightScan'
import { CopyrightWarning } from './CopyrightWarning'
import { warnCopyrightSeller } from '../sellerMail'
import { SellerAccess } from './AuthGate'
import { findCountry, shopCountries } from '../countries'
import { readIpCountry } from '../ipCountry'
import { banners, initials, listings, money, toneFor, type OwnedItem, type Uploaded } from '../data'
import {
  BrandDeals,
  CampaignHub,
  ChannelAnalytics,
  MonetizationCard,
  StudioShelf,
  StudioUpload,
  VideoFilePreview,
  VideoLibrary,
  filmFromUpload,
  dealsKey,
  splitPayout,
  starterAds,
  starterDeals,
  type Campaign,
  type Sponsorship,
} from './CreatorStudio'
import { CreatorGrowthPanel } from './CreatorGrowthPanel'
import { legalPages, loadAccount, saveAccount, type LegalPage, type RgmAccount } from '../legal'
import { LegalCopy } from './LegalDocument'
import { changeAccountPassword, lockoutMessage, passwordAccepted } from '../security'
import type { Purchase } from '../paypal'
import { claimSellerSeat, freeSellerLimit, readSellerSeats, reserveShopName } from '../sellerSeat'
import { useSellerMail } from '../sellerMail'
import { attachBuyerFile, postBuyerMessage, threadIdFor, useBuyerChat, type BuyerMessage } from '../buyerChat'
import { useWatchLog, viewsFor } from '../watchLog'
import { ensureSupabase } from '../supabaseClient'
import { publicVideosKey, publishSharedVideo, uploadPrivateFile, uploadPublicFile, type SharedVideo } from '../mediaSync'
import { uploadOptimizedThumbnail } from '../imageOptimize'
import { saveFilmFile } from '../filmStore'
import {
  catalogGroups,
  deliveryLabels,
  isExternalFileLink,
  isFacelessProductType,
  marketLabel,
  subsForMarket,
  type DeliveryKind,
} from '../catalogTaxonomy'
import { isDemoVideoUrl } from '../demoPlayer'
import { DemoPlayer } from './DemoPlayer'
import { claimAndDownload, downloadLibraryRow, useUserLibrary, type LibraryRow } from '../userLibrary'
import {
  asShopListing,
  marketForCategory,
  publishSellerListing,
  removeSellerListing,
  saveSaleFile,
  sellerListingsKey,
  type SellerFileListing,
} from '../sellerFiles'
import { countStat } from '../templateStats'
import { RgmBadge } from './FilmClip'
import { BlueTick, Icon, Overlay, PageH1, Photo, Sheet, Stars } from './ui'

type Panel = 'main' | 'settings' | 'edit' | 'analytics' | 'account' | 'shop' | 'list' | 'short' | 'purchases' | 'buyer' | 'brand' | 'studio' | 'videos' | 'deals' | 'affiliate'

type Shop = { name: string; photo: string; banner: string; until: string; country: string }

const myShopKey = 'rgm-my-shop'

function readMyShop(email?: string): Shop | null {
  if (!email) return null
  try {
    const raw = localStorage.getItem(myShopKey)
    const parsed = raw ? (JSON.parse(raw) as { email?: string; shop?: Shop }) : null
    if (parsed?.email === email.trim().toLowerCase() && parsed.shop?.name) return parsed.shop
  } catch {
    /* this device has no saved shop */
  }
  return null
}

function writeMyShop(email: string | undefined, shop: Shop | null) {
  if (!email) return
  if (!shop) {
    const saved = readMyShop(email)
    if (saved) localStorage.removeItem(myShopKey)
    return
  }
  localStorage.setItem(myShopKey, JSON.stringify({ email: email.trim().toLowerCase(), shop }))
}

type PayoutStatus = 'Request submitted' | 'Processing' | 'Payout completed'

type PayoutRequest = {
  id: string
  amount: number
  currency: string
  method: string
  holder: string
  detail: string
  status: PayoutStatus
  reference: string
  createdAt: string
}

const sharedPayouts = ['Payoneer', 'JazzCash', 'Wise', 'PayPal email', 'Wire transfer']
const clearingBalance = 0
const payoutKey = 'rgm-payout-requests'

function payoutMethods(country: string) {
  const market = findCountry(country)
  return [...new Set([...(market?.local ?? []), ...sharedPayouts])]
}

function localMoney(amount: number, country: string) {
  const market = findCountry(country)
  const currency = market?.currency ?? 'USD'
  const rate = market?.rate ?? 1
  return `${currency} ${Math.round(amount * rate).toLocaleString()}`
}

function CountrySearch({ value, onChange }: { value: string; onChange: (name: string) => void }) {
  const [query, setQuery] = useState(value)
  const popular = ['Pakistan', 'Saudi Arabia', 'United Arab Emirates', 'United States', 'United Kingdom', 'India']
  const hits = query.trim()
    ? shopCountries.filter((item) => item.name.toLowerCase().includes(query.trim().toLowerCase())).slice(0, 20)
    : shopCountries.filter((item) => popular.includes(item.name))

  return (
    <>
      <label className="field">
        <span>Country</span>
        <input
          value={query}
          onChange={(event) => {
            const next = event.target.value
            setQuery(next)
            const typed = next.trim().toLowerCase()
            const match = shopCountries.find((item) => item.name.toLowerCase() === typed)
            onChange(match?.name ?? '')
          }}
          placeholder="Search any country"
        />
      </label>
      {value && <p className="lede tight">Selected · {value}</p>}
      <div className="choice-row country-hits">
        {hits.map((item) => (
          <button
            key={item.name}
            type="button"
            className={`choice ${value === item.name ? 'on' : ''}`}
            onClick={() => {
              onChange(item.name)
              setQuery(item.name)
            }}
          >
            {item.name}
          </button>
        ))}
      </div>
      {query.trim() && hits.length === 0 && <p className="lede tight">No country matches that search.</p>}
    </>
  )
}

function usd(amount: number) {
  return new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' }).format(amount)
}

function loadPayouts(): PayoutRequest[] {
  try {
    const raw = localStorage.getItem(payoutKey)
    if (!raw) return []
    const parsed: unknown = JSON.parse(raw)
    if (!Array.isArray(parsed)) return []
    return parsed as PayoutRequest[]
  } catch {
    return []
  }
}

type Listed = SellerFileListing

const prefKey = 'rgm-channel-prefs'

const channelLanguages = ['English', 'Urdu', 'Arabic', 'French'] as const

type ChannelPrefs = {
  country: string
  language: string
  keywords: string
  restricted: boolean
  consent: boolean
  twoFactor: boolean
  payoutMethod: 'Wallet' | 'Bank account'
  payoutCountry: string
  payoutName: string
  payoutDetail: string
}

const defaultPrefs: ChannelPrefs = {
  country: 'Pakistan',
  language: 'English',
  keywords: '',
  restricted: false,
  consent: true,
  twoFactor: false,
  payoutMethod: 'Wallet',
  payoutCountry: '',
  payoutName: '',
  payoutDetail: '',
}

function loadPrefs(): ChannelPrefs {
  try {
    const raw = localStorage.getItem(prefKey)
    if (!raw) return defaultPrefs
    const parsed = JSON.parse(raw) as Partial<ChannelPrefs>
    return { ...defaultPrefs, ...parsed }
  } catch {
    return defaultPrefs
  }
}

const listCategories = catalogGroups.map((group) => group.market)

const saleRanges = [
  { id: 'day', label: 'Today' },
  { id: 'month', label: 'Month' },
  { id: 'half', label: '6 months' },
  { id: 'year', label: 'Year' },
] as const

type SaleRange = (typeof saleRanges)[number]['id']

function slug(name: string) {
  const handle = name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
  return handle || 'channel'
}

function readImage(file: File, onUrl: (url: string) => void) {
  const reader = new FileReader()
  reader.onload = () => onUrl(String(reader.result))
  reader.readAsDataURL(file)
}

function pickImages(multiple: boolean, onUrls: (urls: string[]) => void) {
  const input = document.createElement('input')
  input.type = 'file'
  input.accept = 'image/*'
  input.multiple = multiple
  input.onchange = () => {
    const files = [...(input.files ?? [])].slice(0, 5)
    if (files.length === 0) return
    const urls: string[] = []
    let left = files.length
    files.forEach((file) => {
      readImage(file, (url) => {
        urls.push(url)
        left -= 1
        if (left === 0) onUrls(urls)
      })
    })
  }
  input.click()
}

function LibraryShelf({
  email,
  localOwned,
  onOpen,
  onToast,
  onBrowse,
  onNeedAccount,
}: {
  email: string
  localOwned: OwnedItem[]
  onOpen: (id: string) => void
  onToast: (text: string) => void
  onBrowse: () => void
  onNeedAccount?: () => void
}) {
  const rows = useUserLibrary(email)
  const { assets } = useGovernance()
  const sellerRows = useLive(sellerListingsKey, [] as SellerFileListing[])
  const [busy, setBusy] = useState('')
  const shelf = [...officialListings(assets), ...listings, ...(Array.isArray(sellerRows) ? sellerRows : []).map(asShopListing)]
  const seen = new Set(rows.map((row) => row.listingId))
  const cards: LibraryRow[] = [
    ...rows,
    ...localOwned
      .filter((item) => !seen.has(item.id))
      .map((item) => {
        const listing = shelf.find((row) => row.id === item.id)
        return {
          listingId: item.id,
          title: listing?.title || item.title,
          seller: listing?.seller || 'RGM Official',
          fileUrl: listing?.fileUrl,
          fileName: listing?.files[0] || item.title,
          coverUrl: listing?.image || item.image,
          price: listing?.price ?? item.price,
          kind: isFacelessProductType(listing?.market || '') ? 'video' as const : 'file' as const,
          claimedAt: '',
          downloadCount: 0,
        }
      }),
  ]

  async function download(row: LibraryRow) {
    setBusy(row.listingId)
    const result = await downloadLibraryRow(row)
    setBusy('')
    if (result.needAuth) {
      onToast(result.message)
      return
    }
    onToast(result.message)
  }

  return (
    <div className="own-library">
      <div className="section-head">
        <h2>Your library</h2>
        <span>{cards.length} {cards.length === 1 ? 'file' : 'files'}</span>
      </div>
      <p className="lede tight own-library-note">Claimed and purchased files stay here. Tap Download to save the file on this phone.</p>
      {cards.length === 0 ? (
        <div className="notice">
          <p>
            {email
              ? 'No files in your library yet. Claim a free file on Buy, then it stays here with a Download button.'
              : 'Sign in, then claim a free file on Buy. It will stay in Your library with a Download button.'}
          </p>
          {!email && onNeedAccount ? (
            <button type="button" className="btn-primary" onClick={onNeedAccount}>
              Sign in / Create account
            </button>
          ) : (
            <button type="button" className="btn-primary" onClick={onBrowse}>
              Browse Buy
            </button>
          )}
        </div>
      ) : (
        <div className="grid own-grid">
          {cards.map((row) => {
            const listing = shelf.find((item) => item.id === row.listingId)
            const cover = row.coverUrl || listing?.image || ''
            const tone = listing?.tone || '#16342c'
            return (
              <article key={row.listingId} className="pcard">
                <button type="button" className="pcard-hit" onClick={() => onOpen(row.listingId)}>
                  <div className="pcard-img" style={{ background: tone }}>
                    {cover ? <Photo src={cover} alt="" /> : null}
                    <span className="file-flag">{row.kind === 'video' ? 'Video' : 'File'}</span>
                  </div>
                  <h3>{row.title}</h3>
                  <div className="seller">{row.seller}</div>
                </button>
                <button
                  type="button"
                  className="btn-primary btn-block own-download"
                  disabled={busy === row.listingId}
                  onClick={() => void download(row)}
                >
                  {busy === row.listingId ? 'Downloading…' : 'Download'}
                </button>
              </article>
            )
          })}
        </div>
      )}
    </div>
  )
}

export function ProfileScreen({
  hidden,
  videos,
  owned,
  orders = [],
  onPublishShort,
  onRemoveVideo,
  onOpenTemplate,
  onClearVideos,
  onToast,
  accountName,
  accountEmail,
  onWatch,
  onBuy,
  onLeave,
  onNeedAccount,
  sellerAsk = 0,
  dashboardAsk = 0,
  onSellerReady,
}: {
  hidden: boolean
  videos: Uploaded[]
  owned: OwnedItem[]
  orders?: Purchase[]
  onPublishShort: (video: Uploaded) => void
  onRemoveVideo?: (id: string) => void
  onOpenTemplate: (id: string) => void
  onClearVideos: () => void
  onToast: (text: string) => void
  accountName?: string
  accountEmail?: string
  onWatch: () => void
  onBuy: () => void
  onLeave?: (reason: 'logout' | 'delete') => void
  onNeedAccount?: () => void
  sellerAsk?: number
  dashboardAsk?: number
  onSellerReady?: (account: RgmAccount, meta?: { created?: boolean }) => void
}) {
  const rules = useDeskRules()
  const sellingOpen = rules.sellingOpen !== false
  const closedNote = 'Listing and uploads are closed. You can still watch videos and buy templates.'
  const [panel, setPanel] = useState<Panel>('main')
  const [hub, setHub] = useState<Panel>('main')
  const [sellerGate, setSellerGate] = useState(false)
  useEffect(() => {
    if (!sellerAsk) return
    setSellerGate(true)
  }, [sellerAsk])
  useEffect(() => {
    if (!dashboardAsk) return
    setSellerGate(false)
    setPanel('shop')
  }, [dashboardAsk])
  const openPanel = (next: Panel, back: Panel = 'main') => {
    setHub(back)
    if (next === 'shop') {
      setSellerGate(true)
      return
    }
    setPanel(next)
  }
  const [buyerTab, setBuyerTab] = useState<'purchases' | 'messages'>('purchases')
  const [openThread, setOpenThread] = useState<string | null>(null)
  useEffect(() => {
    if (!sellingOpen && (panel === 'list' || panel === 'short' || panel === 'studio')) setPanel('main')
  }, [panel, sellingOpen])
  const [policy, setPolicy] = useState<LegalPage | null>(null)
  const [signedOut, setSignedOut] = useState(false)
  const [name, setName] = useState(accountName || 'Your channel')
  const subscriptions = useLive(subscriptionsKey, [] as ChannelSubscription[])
  const channelSubs = (Array.isArray(subscriptions) ? subscriptions : []).filter(
    (item) => item.channel.toLowerCase() === name.toLowerCase() && item.email !== accountEmail?.toLowerCase(),
  )
  const [bio, setBio] = useState('')
  const [description, setDescription] = useState('')
  const [photo, setPhoto] = useState('')
  const [shop, setShop] = useState<Shop | null>(() => readMyShop(accountEmail))
  useEffect(() => {
    if (!accountEmail || !shop?.name) return
    let alive = true
    readIpCountry().then((real) => {
      if (!alive || !real) return
      void rememberShop(shop.name, shop.country, name, accountEmail, real)
    })
    return () => {
      alive = false
    }
  }, [accountEmail, shop?.name, shop?.country, name])
  function storeShop(next: Shop | null) {
    setShop(next)
    try {
      writeMyShop(accountEmail, next)
    } catch {
      try {
        writeMyShop(accountEmail, next ? { ...next, photo: '', banner: '' } : null)
      } catch {
        /* the shop still opens for this visit */
      }
    }
  }
  const [shelf, setShelf] = useDesk<Listed[]>(sellerListingsKey, [])
  const [prefs, setPrefs] = useState<ChannelPrefs>(loadPrefs)
  const [deals, setDeals] = useDesk<Sponsorship[]>(dealsKey, starterDeals)
  const [wallet, setWallet] = useState(0)
  const [campaigns, setCampaigns] = useDesk<Campaign[]>(adsKey, starterAds)
  const [applied, setApplied] = useState(false)
  useEffect(() => {
    localStorage.setItem(prefKey, JSON.stringify(prefs))
  }, [prefs])

  const { shops: liveShops, verified } = useGovernance()
  const shopTicked = liveShops.some(
    (item) =>
      item.verified &&
      item.status === 'approved' &&
      ((accountEmail && (item.email ?? '').toLowerCase() === accountEmail.toLowerCase()) ||
        item.name.toLowerCase() === (shop?.name ?? '').toLowerCase() ||
        item.name.toLowerCase() === name.toLowerCase() ||
        (item.channelName ?? '').toLowerCase() === name.toLowerCase()),
  )
  const ticked = shopTicked || verified.has(name.toLowerCase()) || verified.has((shop?.name ?? '').toLowerCase())
  const listed = (Array.isArray(shelf) ? shelf : []).filter((item) => shop?.name && item.seller.toLowerCase() === shop.name.toLowerCase())
  const hits = useWatchLog()
  const sharedVideos = useLive(publicVideosKey, [] as SharedVideo[])
  const deletedIds = useLive(deletedVideosKey, [] as string[])
  const gone = new Set(Array.isArray(deletedIds) ? deletedIds : [])
  const handle = slug(name)
  const channelUrl = sitePath(`/@${handle}`)
  const ownShared = (Array.isArray(sharedVideos) ? sharedVideos : []).filter((item) => {
    if (!item?.id || gone.has(item.id) || videos.some((video) => video.id === item.id)) return false
    const owner = (item.ownerEmail ?? '').toLowerCase()
    return (accountEmail && owner === accountEmail.toLowerCase()) || item.channel.toLowerCase() === name.toLowerCase()
  })
  const films = [...videos.filter((video) => !gone.has(video.id)), ...ownShared.map((item) => ({
    id: item.id,
    title: item.title,
    kind: item.kind,
    description: item.description,
    thumb: item.thumb,
    videoUrl: item.videoUrl,
    views: 0,
    likes: 0,
  }))].map(filmFromUpload).map((film) => ({ ...film, views: viewsFor(film.id, hits) }))
  const totalViews = films.reduce((sum, film) => sum + film.views, 0)
  const totalEarnings = films.reduce((sum, film) => sum + film.revenue, 0)

  function resetChannel() {
    setName('New channel')
    setBio('')
    setDescription('')
    setPhoto('')
    storeShop(null)
    setShelf((Array.isArray(shelf) ? shelf : []).filter((item) => item.seller.toLowerCase() !== (shop?.name ?? '').toLowerCase()))
    setDeals(starterDeals)
    setWallet(0)
    setApplied(false)
    setPrefs(defaultPrefs)
    onClearVideos()
  }

  if (signedOut) {
    return (
      <section className="screen" hidden={hidden}>
        <header className="topbar">
          <PageH1 active={!hidden} className="page-title">
            Profile
          </PageH1>
        </header>
        <div className="detail-body">
          <h2 className="subhead">Signed out</h2>
          <p className="lede">Sign in to open this channel, or start a new one.</p>
          <button
            type="button"
            className="btn-primary btn-block"
            onClick={() => {
              setSignedOut(false)
              onNeedAccount?.()
            }}
          >
            Sign in
          </button>
          <button
            type="button"
            className="btn-line btn-block"
            onClick={() => {
              resetChannel()
              setSignedOut(false)
              openPanel('edit', 'main')
              onToast('New account started')
            }}
          >
            New account
          </button>
        </div>
      </section>
    )
  }

  return (
    <section className="screen" hidden={hidden}>
      {panel === 'main' && (
        <>
          <div className="cover">
            <Photo src={banners.cover} alt="" />
          </div>
          {!accountEmail ? (
            <div className="notice auth-cta-banner">
              <p className="lede tight">Sign in or create an account to save files and open a seller shop. Use Continue with Google or email + password.</p>
              <button type="button" className="btn-primary btn-block" onClick={() => onNeedAccount?.()}>
                Sign in / Create account
              </button>
            </div>
          ) : null}
          <div className="who">
            <div className="dp-sub">
              <button type="button" className="avatar-lg" aria-label="Change photo" onClick={() => pickImages(false, (urls) => setPhoto(urls[0] ?? ''))}>
                {photo ? <img src={photo} alt="" /> : initials(name)}
              </button>
              <button type="button" className="sub" onClick={() => openPanel('shop', 'main')}>
                Seller
              </button>
            </div>
            <div>
              <PageH1 active={!hidden}>
                {name}
                <BlueTick on={ticked} />
              </PageH1>
              <p>@{handle}</p>
              <p className="channel-url">{channelUrl}</p>
              <button
                type="button"
                className="btn-line"
                onClick={() => {
                  void navigator.clipboard.writeText(channelUrl)
                  onToast('Channel link copied')
                }}
              >
                Copy channel link
              </button>
              {shop && (
                <p className="studio-line">
                  {shop.name}
                  <BlueTick on={ticked} />
                </p>
              )}
            </div>
            <button type="button" className={`badge ${shop ? 'seller' : ''}`} onClick={() => openPanel('shop', 'main')}>
              {shop ? 'Seller' : 'Open shop'}
            </button>
          </div>
          {bio && <p className="bio">{bio}</p>}
          {description && <p className="bio description">{description}</p>}

          <div className="stats">
            <div>
              <strong>{channelSubs.length}</strong>
              <span>Subscribers</span>
            </div>
            <div>
              <strong>{films.length}</strong>
              <span>Videos</span>
            </div>
            <div>
              <strong>
                {shop
                  ? orders.filter((order) => order.seller.toLowerCase() === shop.name.toLowerCase() && !order.refunded && order.listingId !== 'rgm-shop-year').length
                  : '—'}
              </strong>
              <span>Sold</span>
            </div>
          </div>

          <div className="action-bar">
            <button
              type="button"
              onClick={() => {
                setBuyerTab('purchases')
                openPanel('purchases', 'main')
              }}
            >
              Your library
            </button>
            <button type="button" onClick={onWatch}>
              Watch videos
            </button>
            <button type="button" onClick={onBuy}>
              Buy templates
            </button>
            <button
              type="button"
              onClick={() => {
                if (!sellingOpen) {
                  onToast(closedNote)
                  return
                }
                if (!shop) {
                  onToast('Open a seller shop before you upload a video.')
                  openPanel('shop', 'main')
                  return
                }
                openPanel('studio', 'main')
              }}
            >
              Upload
            </button>
          </div>

          <div className="menu">
            <button type="button" className="menu-row" onClick={() => setPanel('settings')}>
              <strong>Account settings</strong>
              <span>Privacy, terms, purchases, and shop</span>
            </button>
          </div>

          <LibraryShelf
            email={accountEmail ?? ''}
            localOwned={owned}
            onOpen={onOpenTemplate}
            onToast={onToast}
            onBrowse={onBuy}
            onNeedAccount={onNeedAccount}
          />

          <h2 className="block-title">Subscribers</h2>
          <div className="people">
            {channelSubs.length === 0 && <p className="lede">No subscribers yet.</p>}
            {channelSubs.map((person) => (
              <div key={person.email} className="person">
                <span className="initial" style={{ background: toneFor(person.email) }}>
                  {initials(person.email === accountEmail?.toLowerCase() ? name : person.email)}
                </span>
                <p>
                  <strong>{person.email === accountEmail?.toLowerCase() ? name : person.email}</strong>
                  <span>Subscribed</span>
                </p>
              </div>
            ))}
          </div>

          <h2 className="block-title">Your videos</h2>
          <div className="detail-body studio-list">
            <StudioShelf films={films} onDelete={onRemoveVideo} />
          </div>
        </>
      )}

      {panel === 'settings' && (
        <>
          <PanelHead title="Account settings" onBack={() => setPanel('main')} />
          <MonetizationCard
            applied={applied}
            onApply={() => {
              setApplied(true)
              onToast('Monetization application sent')
            }}
          />
          <div className="menu">
            <p className="menu-group-label">Library & channel</p>
            <button type="button" className="menu-row" onClick={() => { setBuyerTab('purchases'); openPanel('purchases', 'settings') }}>
              <strong>My purchases</strong>
              <span>Your library downloads</span>
            </button>
            <button type="button" className="menu-row" onClick={() => { setBuyerTab('messages'); setOpenThread(null); openPanel('purchases', 'settings') }}>
              <strong>Messages</strong>
              <span>Seller replies</span>
            </button>
            <button type="button" className="menu-row" onClick={() => openPanel('edit', 'settings')}>
              <strong>Edit channel</strong>
              <span>Name, photo, bio, description</span>
            </button>

            <p className="menu-group-label">Growth studio</p>
            <button type="button" className="menu-row menu-row-accent" onClick={() => openPanel('analytics', 'settings')}>
              <strong>Traffic studio</strong>
              <span>Website · Home pins · analytics · {totalViews.toLocaleString()} views</span>
            </button>
            <button type="button" className="menu-row" onClick={() => openPanel('affiliate', 'settings')}>
              <strong>Affiliate</strong>
              <span>10% of template sales from your link</span>
            </button>
            <button type="button" className="menu-row" onClick={() => openPanel('brand', 'settings')}>
              <strong>Brand promotion</strong>
              <span>{campaigns[0] ? campaigns[0].name : 'Launch from $10'}</span>
            </button>
            <button type="button" className="menu-row" onClick={() => openPanel('deals', 'settings')}>
              <strong>Brand deals</strong>
              <span>{deals.length} proposals</span>
            </button>

            <p className="menu-group-label">Create & sell</p>
            <button
              type="button"
              className="menu-row"
              onClick={() => {
                if (!sellingOpen) {
                  onToast(closedNote)
                  return
                }
                if (!shop) {
                  onToast('Open a seller shop before you upload a video.')
                  openPanel('shop', 'settings')
                  return
                }
                openPanel('studio', 'settings')
              }}
            >
              <strong>Upload video</strong>
              <span>{!sellingOpen ? 'Closed' : shop ? 'Short or long' : 'Seller shop required'}</span>
            </button>
            <button type="button" className="menu-row" onClick={() => openPanel('videos', 'settings')}>
              <strong>Your videos</strong>
              <span>
                {films.filter((film) => film.kind === 'Short').length} shorts · {films.filter((film) => film.kind === 'Long').length} long ·{' '}
                {totalViews.toLocaleString()} views · {money(totalEarnings)}
              </span>
            </button>
            <button type="button" className="menu-row" onClick={() => openPanel('shop', 'settings')}>
              <strong>{shop ? 'Your shop' : 'Create seller account'}</strong>
              <span>{shop ? shop.name : 'Shop, sales, and listings'}</span>
            </button>

            <p className="menu-group-label">Account & policies</p>
            <button type="button" className="menu-row" onClick={() => openPanel('account', 'settings')}>
              <strong>Account</strong>
              <span>{prefs.country}</span>
            </button>
            <button type="button" className="menu-row" onClick={() => setPolicy('privacy')}>
              <strong>Privacy</strong>
              <span>Privacy policy — what RGM keeps on this device</span>
            </button>
            <button type="button" className="menu-row" onClick={() => setPolicy('terms')}>
              <strong>Policy</strong>
              <span>Files, licenses, and shop rules</span>
            </button>
            <button type="button" className="menu-row" onClick={() => setPolicy('refund')}>
              <strong>Refund policy</strong>
              <span>Template payment returns within 24 hours</span>
            </button>
          </div>
        </>
      )}

      {panel === 'edit' && (
        <EditChannel
          name={name}
          bio={bio}
          description={description}
          photo={photo}
          url={channelUrl}
          onName={setName}
          onBio={setBio}
          onDescription={setDescription}
          onPhoto={setPhoto}
          onBack={() => setPanel(hub)}
          onCopy={() => {
            void navigator.clipboard.writeText(channelUrl)
            onToast('Channel link copied')
          }}
        />
      )}

      {panel === 'analytics' && (
        <>
          <ChannelAnalytics
            films={films}
            applied={applied}
            onApply={() => {
              setApplied(true)
              onToast('Monetization application sent')
            }}
            onBack={() => setPanel(hub)}
          />
          <CreatorGrowthPanel
            email={accountEmail || ''}
            handle={String(handle || name || '')
              .replace(/^@/, '')
              .toLowerCase()}
            displayName={name}
            signedIn={Boolean(accountEmail)}
          />
        </>
      )}

      {panel === 'studio' && shop && sellingOpen && (
        <StudioUpload
          products={listed.map((item) => ({ id: item.id, title: item.title }))}
          channelName={name}
          ownerEmail={accountEmail}
          onBack={() => setPanel(hub)}
          onPublish={(video) => {
            onPublishShort(video)
            setPanel('videos')
            if (!video.videoUrl) onToast('Saved on this device. Other accounts can watch it after the media SQL is run.')
          }}
        />
      )}

      {panel === 'videos' && <VideoLibrary films={films} onBack={() => setPanel(hub)} onDelete={onRemoveVideo} />}

      {panel === 'deals' && (
        <BrandDeals
          deals={deals}
          wallet={wallet}
          onSubmit={(id, draft) => {
            setDeals(
              deals.map((deal) =>
                deal.id === id && deal.deposited && deal.escrow === 'Funds escrowed'
                  ? { ...deal, draft, escrow: 'Pending approval', note: '' }
                  : deal,
              ),
            )
            onToast('Draft sent for review')
          }}
          onApprove={(id) => {
            const deal = deals.find((item) => item.id === id && item.escrow === 'Pending approval')
            if (!deal) return
            const payout = splitPayout(deal.budget)
            setDeals(deals.map((item) => (item.id === id ? { ...item, escrow: 'Paid', note: '' } : item)))
            setWallet((balance) => balance + payout.net)
            onToast(`${money(payout.net)} paid to your wallet`)
          }}
          onRevise={(id) => {
            setDeals(
              deals.map((item) =>
                item.id === id && item.escrow === 'Pending approval'
                  ? { ...item, escrow: 'Funds escrowed', note: 'The brand asked for a small change. Send a new draft.' }
                  : item,
              ),
            )
            onToast('Revision requested')
          }}
          onBack={() => setPanel(hub)}
        />
      )}

      {panel === 'purchases' && (
        <BuyerHub
          tab={buyerTab}
          threadId={openThread}
          orders={orders}
          email={accountEmail ?? ''}
          onTab={setBuyerTab}
          onThread={setOpenThread}
          onBack={() => setPanel(hub)}
          onOpenTemplate={onOpenTemplate}
          onToast={onToast}
        />
      )}

      {panel === 'account' && (
        <AccountPanel
          prefs={prefs}
          accountEmail={accountEmail}
          onPrefs={setPrefs}
          onDelete={() => {
            resetChannel()
            setPanel('main')
            onToast('Account deleted')
            onLeave?.('delete')
          }}
          onNew={() => {
            resetChannel()
            setPanel('edit')
            onToast('New account started')
          }}
          onLogout={() => {
            setPanel('main')
            setSignedOut(true)
            onToast('Signed out')
            onLeave?.('logout')
          }}
          onToast={onToast}
          onBack={() => setPanel(hub)}
        />
      )}

      {panel === 'shop' && (
        <ShopPanel
          shop={shop}
          listed={listed}
          onSaveShop={storeShop}
          onRemoveListing={async (id) => {
            if (!shop?.name) return
            const next = await removeSellerListing(id, shop.name)
            setShelf(next)
            onToast('Template removed from your shop')
          }}
          onList={() => {
            if (!sellingOpen) {
              onToast(closedNote)
              return
            }
            setPanel('list')
          }}
          onShort={() => {
            if (!sellingOpen) {
              onToast(closedNote)
              return
            }
            setPanel('short')
          }}
          onBuyer={() => setPanel('buyer')}
          onBack={() => setPanel(hub)}
          onToast={onToast}
          accountEmail={accountEmail}
        />
      )}

      {panel === 'buyer' && shop && (
        <BuyerShop shop={shop} listed={listed} onBack={() => setPanel('shop')} />
      )}

      {panel === 'short' && shop && sellingOpen && (
        <ShortUpload
          products={listed}
          channelName={name}
          ownerEmail={accountEmail}
          onBack={() => setPanel('shop')}
          onPublish={(video) => {
            onPublishShort(video)
            setPanel('shop')
            if (!video.videoUrl) onToast('Saved on this device. Other accounts can watch it after the media SQL is run.')
          }}
        />
      )}

      {panel === 'list' && sellingOpen && (
        <ListTemplate
          onBack={() => setPanel('shop')}
          seller={shop?.name ?? ''}
          accountEmail={accountEmail ?? ''}
          onSave={async (item, file) => {
            if (!shop) return
            try {
              const isBrief = file.name === 'service-brief.txt'
              if (!isBrief) await saveSaleFile(item.fileKey, file)
              const uploadedFile =
                item.fileUrl && isExternalFileLink(item.fileUrl)
                  ? item.fileUrl
                  : isBrief
                    ? ''
                    : await (async () => {
                        const client = await ensureSupabase()
                        const uid = client ? (await client.auth.getSession()).data.session?.user?.id : ''
                        if (!uid) return ''
                        return uploadPrivateFile(
                          `${uid}/files/${item.id}/${file.name}`,
                          file,
                          file.type || 'application/octet-stream',
                        )
                      })()
              const thumbs: string[] = []
              for (const [index, src] of item.thumbs.slice(0, 5).entries()) {
                if (src.startsWith('http')) {
                  thumbs.push(src)
                  continue
                }
                if (!src.startsWith('data:')) continue
                const blob = await fetch(src).then((response) => response.blob())
                const uploaded = await uploadOptimizedThumbnail(`thumbnails/${item.id}/photo-${index + 1}`, blob)
                if (uploaded) thumbs.push(uploaded)
              }
              let demoUrl = item.demo
              if (demoUrl.startsWith('data:')) {
                const demoBlob = await fetch(demoUrl).then((response) => response.blob())
                const uploadedDemo = await uploadPublicFile(`demos/${item.id}.mp4`, demoBlob, demoBlob.type || 'video/mp4')
                demoUrl = uploadedDemo || ''
              }
              const shared = { ...item, fileUrl: uploadedFile || item.fileUrl, thumbs: thumbs.slice(0, 5), demo: demoUrl }
              const fingerprint = isBrief ? `service-${item.id}` : await hashFileBytes(file)
              const scan = fileCopyright({
                id: item.id,
                title: item.title,
                kind: 'template',
                owner: shop.name,
                url: shared.fileUrl,
                hash: fingerprint,
              })
              if (scan.blocked) {
                void warnCopyrightSeller({ id: item.id, title: item.title, kind: 'template', owner: shop.name })
                setPanel('shop')
                onToast('System copyright flag. This file matches a removed copyright file, so it was not listed.')
                return
              }
              if (!String(shared.fileUrl || '').startsWith('https://')) {
                onToast('Wait until the file finishes uploading. Every public listing needs a live file URL for its SEO page.')
                return
              }
              setShelf(await publishSellerListing(shared))
              setPanel('shop')
              onToast(
                scan.signal === 'duplicate'
                  ? 'Listed on one SEO page. Matching older copies were replaced so duplicates stay off Buy.'
                  : item.delivery === 'custom'
                    ? 'Custom service listed. Buyers add personalization on the product page.'
                    : !demoUrl
                      ? 'Listed with SEO page. Demo video is still uploading — buyers still see the photos.'
                      : item.price === 0
                        ? 'Free template listed with SEO page. Buyers download it after the redeem code.'
                        : 'Listing saved with SEO page. Buyers can purchase it after the wallet is connected.',
              )
            } catch (error) {
              const message = error instanceof Error ? error.message : ''
              onToast(
                message.includes('https file URL')
                  ? 'Wait until the file finishes uploading. Every public listing needs a live file URL for its SEO page.'
                  : 'The listing could not be published. Check the connection and try again.',
              )
            }
          }}
        />
      )}

      {panel === 'brand' && (
        <CampaignHub
          campaigns={campaigns}
          onLaunch={(campaign) => {
            setCampaigns([campaign, ...campaigns])
            onToast('Submitted. The ad runs after approval and payment.')
          }}
          onBack={() => setPanel(hub)}
        />
      )}
      {panel === 'affiliate' && accountEmail && (
        <AffiliatePanel email={accountEmail} onBack={() => setPanel(hub)} onToast={onToast} />
      )}
      {policy && (
        <Sheet title={legalPages[policy].title} onClose={() => setPolicy(null)}>
          <LegalCopy page={policy} />
        </Sheet>
      )}
      {sellerGate && (
        <SellerAccess
          email={accountEmail ?? ''}
          onGranted={(next, meta) => {
            onSellerReady?.(next, meta)
            setSellerGate(false)
            setPanel('shop')
            if (meta?.created) onToast('Successfully opened your account on RGM')
          }}
          onCancel={() => setSellerGate(false)}
        />
      )}
    </section>
  )
}

function EditChannel({
  name,
  bio,
  description,
  photo,
  url,
  onName,
  onBio,
  onDescription,
  onPhoto,
  onBack,
  onCopy,
}: {
  name: string
  bio: string
  description: string
  photo: string
  url: string
  onName: (value: string) => void
  onBio: (value: string) => void
  onDescription: (value: string) => void
  onPhoto: (value: string) => void
  onBack: () => void
  onCopy: () => void
}) {
  return (
    <>
      <PanelHead title="Edit channel" onBack={onBack} />
      <div className="detail-body">
        <button type="button" className="avatar-lg alone" aria-label="Change photo" onClick={() => pickImages(false, (urls) => onPhoto(urls[0] ?? ''))}>
          {photo ? <img src={photo} alt="" /> : initials(name || 'R')}
        </button>
        <label className="field">
          <span>Name</span>
          <input value={name} onChange={(event) => onName(event.target.value)} placeholder="Your name" />
        </label>
        <label className="field">
          <span>Channel URL</span>
          <input value={url} readOnly />
        </label>
        <button type="button" className="btn-line btn-block" onClick={onCopy}>
          Copy channel link
        </button>
        <label className="field">
          <span>Bio</span>
          <input value={bio} onChange={(event) => onBio(event.target.value)} placeholder="One line about the channel" />
        </label>
        <label className="field">
          <span>Description</span>
          <textarea value={description} rows={4} onChange={(event) => onDescription(event.target.value)} placeholder="What this channel is for" />
        </label>
        <button type="button" className="btn-primary btn-block" onClick={onBack}>
          Save channel
        </button>
      </div>
    </>
  )
}

function healthWord(score: number) {
  if (score >= 80) return 'Strong'
  if (score >= 50) return 'Steady'
  return 'Needs care'
}

function HealthCard({
  title,
  score,
  checks,
}: {
  title: string
  score: number
  checks: { label: string; ok: boolean; note: string }[]
}) {
  return (
    <article className="glass-card health-card">
      <div className="health-top">
        <p>
          <span className="step">{title}</span>
          <strong>{healthWord(score)}</strong>
        </p>
        <em>{score}</em>
      </div>
      <span className="bar">
        <i style={{ width: `${score}%` }} />
      </span>
      {checks.map((item) => (
        <div key={item.label} className="health-row">
          <span>{item.label}</span>
          <em className={item.ok ? 'ok' : ''}>{item.note}</em>
        </div>
      ))}
    </article>
  )
}

type AccountConfirm = 'new' | 'logout' | 'delete'

function AccountPanel({
  prefs,
  accountEmail,
  onPrefs,
  onDelete,
  onNew,
  onLogout,
  onToast,
  onBack,
}: {
  prefs: ChannelPrefs
  accountEmail?: string
  onPrefs: (prefs: ChannelPrefs) => void
  onDelete: () => void
  onNew: () => void
  onLogout: () => void
  onToast: (text: string) => void
  onBack: () => void
}) {
  const [legal, setLegal] = useState<LegalPage | null>(null)
  const [confirm, setConfirm] = useState<AccountConfirm | null>(null)
  const [payoutOpen, setPayoutOpen] = useState(false)
  const [passwordOpen, setPasswordOpen] = useState(false)
  const [codeOpen, setCodeOpen] = useState(false)
  const [code, setCode] = useState('')
  const [ownerOpen, setOwnerOpen] = useState(false)
  const [ownerText, setOwnerText] = useState('')
  const [ownerMessages, setOwnerMessages] = useState<{ from: 'owner' | 'you'; text: string }[]>(() => {
    try {
      const raw = localStorage.getItem('rgm-owner-chat')
      if (!raw) return [{ from: 'owner' as const, text: 'This is the RGM owner. Write your question here.' }]
      const parsed: unknown = JSON.parse(raw)
      if (!Array.isArray(parsed) || parsed.length === 0) {
        return [{ from: 'owner' as const, text: 'This is the RGM owner. Write your question here.' }]
      }
      return parsed as { from: 'owner' | 'you'; text: string }[]
    } catch {
      return [{ from: 'owner' as const, text: 'This is the RGM owner. Write your question here.' }]
    }
  })
  const [currentPassword, setCurrentPassword] = useState('')
  const [nextPassword, setNextPassword] = useState('')
  const [again, setAgain] = useState('')
  const payoutPlace = findCountry(prefs.payoutCountry || prefs.country)

  useEffect(() => {
    localStorage.setItem('rgm-owner-chat', JSON.stringify(ownerMessages))
  }, [ownerMessages])

  useEffect(() => {
    function sync(event: StorageEvent) {
      if (event.key !== 'rgm-owner-chat' || !event.newValue) return
      try {
        const parsed: unknown = JSON.parse(event.newValue)
        if (Array.isArray(parsed)) setOwnerMessages(parsed as { from: 'owner' | 'you'; text: string }[])
      } catch {
        /* keep the thread already open */
      }
    }
    window.addEventListener('storage', sync)
    return () => window.removeEventListener('storage', sync)
  }, [])
  const [ipCountry, setIpCountry] = useState('')
  useEffect(() => {
    let alive = true
    readIpCountry().then((name) => {
      if (alive && name) setIpCountry(name)
    })
    return () => {
      alive = false
    }
  }, [])
  const tags = prefs.keywords
    .split(/[#,\s]+/)
    .map((tag) => tag.trim())
    .filter(Boolean)
    .slice(0, 8)

  function patch(next: Partial<ChannelPrefs>) {
    onPrefs({ ...prefs, ...next })
  }

  return (
    <>
      <PanelHead title="Account" onBack={onBack} />
      <div className="detail-body">
        <section className="glass-card">
          <p className="step">Channel</p>
          <CountrySearch
            value={prefs.country}
            onChange={(name) => {
              patch({ country: name })
              if (ipCountry && name && name !== ipCountry) {
                onToast('This country does not match your connection. The account can be closed.')
                if (accountEmail) void noteCountryClaim(accountEmail, name, ipCountry)
              }
              if (ipCountry && name === ipCountry && accountEmail) void noteCountryClaim(accountEmail, name, ipCountry)
            }}
          />
          <p className="lede tight">
            {ipCountry ? `This connection is in ${ipCountry}.` : 'Reading the country from this connection.'} The name can be anything. A different country can close the account. Prices stay in USD.
          </p>
          <label className="field">
            <span>Language</span>
            <select value={prefs.language} onChange={(event) => patch({ language: event.target.value })}>
              {channelLanguages.map((item) => (
                <option key={item} value={item}>
                  {item}
                </option>
              ))}
            </select>
          </label>
          <label className="field">
            <span>Channel keywords</span>
            <input
              value={prefs.keywords}
              onChange={(event) => patch({ keywords: event.target.value })}
              placeholder="print, film, studio"
            />
          </label>
          {tags.length > 0 && (
            <div className="tag-row">
              {tags.map((tag) => (
                <span key={tag}>#{tag}</span>
              ))}
            </div>
          )}
        </section>

        <section className="glass-card">
          <p className="step">Legal and privacy</p>
          {(Object.keys(legalPages) as LegalPage[]).map((key) => (
            <button key={key} type="button" className="menu-row legal-row" onClick={() => setLegal(key)}>
              <strong>{legalPages[key].title}</strong>
            </button>
          ))}
          <div className="switch-row">
            <p>
              <strong>Restricted mode</strong>
              <span>Hide stronger films from this channel</span>
            </p>
            <button
              type="button"
              className={`switch ${prefs.restricted ? 'on' : ''}`}
              role="switch"
              aria-checked={prefs.restricted}
              aria-label="Restricted mode"
              onClick={() => patch({ restricted: !prefs.restricted })}
            >
              <i />
            </button>
          </div>
          <div className="switch-row">
            <p>
              <strong>Data collection</strong>
              <span>Allow RGM to use views to improve recommendations</span>
            </p>
            <button
              type="button"
              className={`switch ${prefs.consent ? 'on' : ''}`}
              role="switch"
              aria-checked={prefs.consent}
              aria-label="Data collection"
              onClick={() => patch({ consent: !prefs.consent })}
            >
              <i />
            </button>
          </div>
        </section>

        <section className="glass-card">
          <p className="step">Security</p>
          <div className="switch-row">
            <p>
              <strong>Sign-in code</strong>
              <span>{prefs.twoFactor ? 'On for this device' : 'Off'}</span>
            </p>
            <em className={`status-pill ${prefs.twoFactor ? 'on' : ''}`}>{prefs.twoFactor ? 'On' : 'Off'}</em>
          </div>
          {codeOpen ? (
            <form
              onSubmit={(event) => {
                event.preventDefault()
                if (!/^\d{6}$/.test(code)) return
                patch({ twoFactor: true })
                setCode('')
                setCodeOpen(false)
                onToast('Sign-in code is on')
              }}
            >
              <label className="field">
                <span>6-digit code</span>
                <input value={code} inputMode="numeric" maxLength={6} onChange={(event) => setCode(event.target.value)} placeholder="000000" />
              </label>
              <button type="submit" className="btn-primary btn-block" disabled={!/^\d{6}$/.test(code)}>
                Turn on
              </button>
            </form>
          ) : (
            <button type="button" className="btn-line btn-block" onClick={() => (prefs.twoFactor ? patch({ twoFactor: false }) : setCodeOpen(true))}>
              {prefs.twoFactor ? 'Turn off sign-in code' : 'Turn on sign-in code'}
            </button>
          )}
          <button type="button" className="btn-line btn-block" onClick={() => setPasswordOpen((open) => !open)}>
            Change password
          </button>
          {passwordOpen && (
            <form
              onSubmit={(event) => {
                event.preventDefault()
                if (!currentPassword.trim() || !passwordAccepted(nextPassword) || nextPassword !== again) return
                void changeAccountPassword(nextPassword, currentPassword).then((result) => {
                  if (!result.ok) {
                    onToast(result.locked ? lockoutMessage : result.message)
                    return
                  }
                  const account = loadAccount()
                  if (account) saveAccount({ ...account, password: nextPassword })
                  setCurrentPassword('')
                  setNextPassword('')
                  setAgain('')
                  setPasswordOpen(false)
                  onToast('Password updated')
                })
              }}
            >
              <label className="field">
                <span>Current password</span>
                <input type="password" value={currentPassword} onChange={(event) => setCurrentPassword(event.target.value)} autoComplete="current-password" />
              </label>
              <label className="field">
                <span>New password</span>
                <input type="password" value={nextPassword} onChange={(event) => setNextPassword(event.target.value)} autoComplete="new-password" />
              </label>
              <label className="field">
                <span>Repeat password</span>
                <input type="password" value={again} onChange={(event) => setAgain(event.target.value)} />
              </label>
              {nextPassword.length > 0 && !passwordAccepted(nextPassword) && <p className="lede tight">Use at least 8 characters, with a letter and a number.</p>}
              {again.length > 0 && nextPassword !== again && <p className="lede tight">The two passwords do not match.</p>}
              <button type="submit" className="btn-primary btn-block" disabled={!currentPassword.trim() || !passwordAccepted(nextPassword) || nextPassword !== again}>
                Update password
              </button>
            </form>
          )}
        </section>

        <section className="glass-card">
          <p className="step">Payouts</p>
          <p className="lede tight">Choose any of {shopCountries.length} countries for this payout.</p>
          <CountrySearch value={prefs.payoutCountry || prefs.country} onChange={(name) => patch({ payoutCountry: name })} />
          <p className="lede tight">Payout currency · {payoutPlace?.currency ?? 'USD'}</p>
          <button type="button" className="btn-primary btn-block" onClick={() => setOwnerOpen(true)}>
            Message the RGM owner
          </button>
          <button type="button" className="menu-row legal-row" onClick={() => setPayoutOpen((open) => !open)}>
            <strong>Payout account</strong>
            <span>{prefs.payoutMethod}</span>
          </button>
          {payoutOpen && (
            <>
              <div className="seg">
                {(['Wallet', 'Bank account'] as const).map((method) => (
                  <button key={method} type="button" className={prefs.payoutMethod === method ? 'on' : ''} onClick={() => patch({ payoutMethod: method })}>
                    {method}
                  </button>
                ))}
              </div>
              <label className="field">
                <span>Account name</span>
                <input value={prefs.payoutName} onChange={(event) => patch({ payoutName: event.target.value })} placeholder="Account holder" />
              </label>
              <label className="field">
                <span>{prefs.payoutMethod === 'Bank account' ? 'Account number' : 'Wallet address'}</span>
                <input value={prefs.payoutDetail} onChange={(event) => patch({ payoutDetail: event.target.value })} />
              </label>
            </>
          )}
        </section>

        <section className="glass-card">
          <p className="step">Account</p>
          <button type="button" className="btn-primary btn-block" onClick={() => onToast('Channel settings saved')}>
            Save settings
          </button>
          <button type="button" className="btn-line btn-block" onClick={() => setConfirm('new')}>
            New account
          </button>
          <button type="button" className="btn-line btn-block" onClick={() => setConfirm('logout')}>
            Log out
          </button>
          <button type="button" className="btn-danger btn-block" onClick={() => setConfirm('delete')}>
            Delete account
          </button>
        </section>
      </div>

      {ownerOpen && (
        <Overlay>
          <Sheet title="RGM owner" onClose={() => setOwnerOpen(false)}>
            <div className="thread">
              {ownerMessages.map((message, index) => (
                <p key={`${message.from}-${index}`} className={`bubble ${message.from === 'you' ? 'seller' : ''}`}>
                  {message.text}
                </p>
              ))}
            </div>
            <form
              onSubmit={(event) => {
                event.preventDefault()
                if (!ownerText.trim()) return
                setOwnerMessages((current) => [...current, { from: 'you', text: ownerText.trim() }])
                setOwnerText('')
                onToast('Message sent to the RGM owner')
              }}
            >
              <label className="field">
                <span>Message</span>
                <input value={ownerText} onChange={(event) => setOwnerText(event.target.value)} placeholder="Write to the owner" />
              </label>
              <button type="submit" className="btn-primary btn-block" disabled={!ownerText.trim()}>
                Send
              </button>
            </form>
          </Sheet>
        </Overlay>
      )}

      {legal && (
        <Overlay>
          <Sheet title={legalPages[legal].title} onClose={() => setLegal(null)}>
            <LegalCopy page={legal} />
            <button type="button" className="btn-primary btn-block" onClick={() => setLegal(null)}>
              Close
            </button>
          </Sheet>
        </Overlay>
      )}

      {confirm && (
        <Overlay>
          <Sheet
            title={confirm === 'delete' ? 'Delete account' : confirm === 'logout' ? 'Log out' : 'New account'}
            onClose={() => setConfirm(null)}
          >
            <p className="lede">
              {confirm === 'delete'
                ? 'This removes the channel, the shop, and uploaded videos on this device.'
                : confirm === 'logout'
                  ? 'You can sign back in on this device.'
                  : 'This starts a blank channel on this device.'}
            </p>
            <button
              type="button"
              className={confirm === 'delete' ? 'btn-danger btn-block' : 'btn-primary btn-block'}
              onClick={() => {
                if (confirm === 'delete') onDelete()
                if (confirm === 'logout') onLogout()
                if (confirm === 'new') onNew()
                setConfirm(null)
              }}
            >
              {confirm === 'delete' ? 'Delete account' : confirm === 'logout' ? 'Log out' : 'Start new account'}
            </button>
            <button type="button" className="btn-line btn-block" onClick={() => setConfirm(null)}>
              Keep this account
            </button>
          </Sheet>
        </Overlay>
      )}
    </>
  )
}

const uaeBanks = ['ENBD', 'ADCB', 'FAB', 'Mashreq', 'DIB']

function methodKind(method: string) {
  if (method === 'STC Pay' || method === 'JazzCash') return 'phone'
  if (method === 'Wire transfer' || uaeBanks.includes(method)) return 'bank'
  return 'email'
}

function WithdrawSheet({
  country,
  available,
  onClose,
  onCreate,
  onStatus,
}: {
  country: string
  available: number
  onClose: () => void
  onCreate: (request: PayoutRequest) => void
  onStatus: (id: string, status: PayoutStatus) => void
}) {
  const rules = useDeskRules()
  const minWithdraw = rules.minWithdraw
  const payoutFeeRate = rules.payoutFeePercent / 100
  const methods = payoutMethods(country)
  const [method, setMethod] = useState(methods[0] ?? 'Wise')
  const [holder, setHolder] = useState('')
  const [email, setEmail] = useState('')
  const [phone, setPhone] = useState('')
  const [iban, setIban] = useState('')
  const [swift, setSwift] = useState('')
  const [amount, setAmount] = useState('')
  const [errors, setErrors] = useState<string[]>([])
  const [step, setStep] = useState<'form' | 'confirm' | 'status'>('form')
  const [current, setCurrent] = useState<PayoutRequest | null>(null)
  const kind = methodKind(method)
  const value = Number(amount)
  const fee = Number.isFinite(value) ? Math.round(value * payoutFeeRate * 100) / 100 : 0
  const net = Number.isFinite(value) ? Math.round((value - fee) * 100) / 100 : 0

  useEffect(() => {
    if (!current) return
    const processing = window.setTimeout(() => {
      setCurrent((item) => (item ? { ...item, status: 'Processing' } : item))
      onStatus(current.id, 'Processing')
    }, 900)
    const done = window.setTimeout(() => {
      setCurrent((item) => (item ? { ...item, status: 'Payout completed' } : item))
      onStatus(current.id, 'Payout completed')
    }, 1800)
    return () => {
      window.clearTimeout(processing)
      window.clearTimeout(done)
    }
  }, [current?.id])

  function review() {
    const next: string[] = []
    if (holder.trim().length < 2) next.push('Add the account holder name.')
    if (kind === 'email' && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) next.push('Add a valid email.')
    if (kind === 'phone' && !/^\+?[0-9]{8,15}$/.test(phone.trim())) next.push('Add a phone number for this wallet.')
    if (kind === 'bank' && !/^[A-Z0-9]{15,34}$/i.test(iban.trim())) next.push('Add a valid IBAN.')
    if (kind === 'bank' && !/^[A-Z]{6}[A-Z0-9]{2}([A-Z0-9]{3})?$/i.test(swift.trim())) next.push('Add a valid SWIFT / BIC code.')
    if (!Number.isFinite(value) || value < minWithdraw) next.push(`Minimum withdrawal is ${usd(minWithdraw)}.`)
    if (value > available) next.push('That amount is above the available balance.')
    setErrors(next)
    if (next.length === 0) setStep('confirm')
  }

  function submit() {
    const detail = kind === 'phone' ? phone.trim() : kind === 'bank' ? `${iban.trim().toUpperCase()} · ${swift.trim().toUpperCase()}` : email.trim()
    const request: PayoutRequest = {
      id: `pay-${Date.now()}`,
      amount: value,
      currency: 'USD',
      method,
      holder: holder.trim(),
      detail,
      status: 'Request submitted',
      reference: `RGM-${Math.floor(100000 + Math.random() * 900000)}`,
      createdAt: new Date().toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' }),
    }
    onCreate(request)
    setCurrent(request)
    setStep('status')
  }

  return (
    <Overlay>
      <Sheet title="Withdraw funds" onClose={onClose}>
        {step === 'form' && (
          <>
            <p className="lede">
              {country} · {usd(available)} available · about {localMoney(available, country)}
            </p>
            {errors.length > 0 && (
              <div className="form-errors" role="alert">
                {errors.map((error) => (
                  <p key={error}>{error}</p>
                ))}
              </div>
            )}
            <div className="field">
              <span>Payout method</span>
              <div className="choice-row">
                {methods.map((item) => (
                  <button key={item} type="button" className={`choice ${method === item ? 'on' : ''}`} onClick={() => setMethod(item)}>
                    {item}
                  </button>
                ))}
              </div>
            </div>
            <label className="field">
              <span>Account holder name</span>
              <input value={holder} onChange={(event) => setHolder(event.target.value)} />
            </label>
            {kind === 'email' && (
              <label className="field">
                <span>Email</span>
                <input value={email} onChange={(event) => setEmail(event.target.value)} placeholder="name@email.com" />
              </label>
            )}
            {kind === 'phone' && (
              <label className="field">
                <span>Phone number</span>
                <input value={phone} onChange={(event) => setPhone(event.target.value)} placeholder="+966500000000" />
              </label>
            )}
            {kind === 'bank' && (
              <>
                <label className="field">
                  <span>IBAN</span>
                  <input value={iban} onChange={(event) => setIban(event.target.value)} />
                </label>
                <label className="field">
                  <span>SWIFT / BIC</span>
                  <input value={swift} onChange={(event) => setSwift(event.target.value)} />
                </label>
              </>
            )}
            <label className="field">
              <span>Amount in USD</span>
              <input value={amount} inputMode="decimal" onChange={(event) => setAmount(event.target.value)} placeholder={String(minWithdraw)} />
            </label>
            <button type="button" className="btn-line btn-block" onClick={() => setAmount(String(Math.floor(available * 100) / 100))}>
              Max · {usd(available)}
            </button>
            <button type="button" className="btn-primary btn-block" onClick={review}>
              Review withdrawal
            </button>
          </>
        )}
        {step === 'confirm' && (
          <>
            <p className="lede">
              {method} · {holder.trim()}
            </p>
            <div className="stats">
              <div>
                <strong>{usd(value)}</strong>
                <span>Amount</span>
              </div>
              <div>
                <strong>{usd(fee)}</strong>
                <span>2% fee</span>
              </div>
              <div>
                <strong>{usd(net)}</strong>
                <span>You receive</span>
              </div>
            </div>
            <p className="lede">About {localMoney(net, country)} after the transfer fee.</p>
            <button type="button" className="btn-primary btn-block" onClick={submit}>
              Confirm withdrawal
            </button>
            <button type="button" className="btn-line btn-block" onClick={() => setStep('form')}>
              Back
            </button>
          </>
        )}
        {step === 'status' && current && (
          <>
            <p className="escrow" data-state={current.status === 'Payout completed' ? 'Paid' : current.status === 'Processing' ? 'Funds escrowed' : 'Pending approval'}>
              {current.status}
            </p>
            <p className="lede">
              {current.reference} · {usd(current.amount)} via {current.method}
            </p>
            <ol className="payout-steps">
              {(['Request submitted', 'Processing', 'Payout completed'] as const).map((status) => (
                <li key={status} className={current.status === status ? 'on' : ''}>
                  {status}
                </li>
              ))}
            </ol>
            <button type="button" className="btn-primary btn-block" onClick={onClose}>
              Done
            </button>
          </>
        )}
      </Sheet>
    </Overlay>
  )
}

function BuyerHub({
  tab,
  threadId,
  orders,
  email,
  onTab,
  onThread,
  onBack,
  onOpenTemplate,
  onToast,
}: {
  tab: 'purchases' | 'messages'
  threadId: string | null
  orders: Purchase[]
  email: string
  onTab: (tab: 'purchases' | 'messages') => void
  onThread: (id: string | null) => void
  onBack: () => void
  onOpenTemplate: (id: string) => void
  onToast: (text: string) => void
}) {
  const messages = useBuyerChat()
  const sellerRows = useLive(sellerListingsKey, [] as SellerFileListing[])
  const { assets } = useGovernance()
  const library = useUserLibrary(email)
  const [busy, setBusy] = useState('')
  const shelf = [...officialListings(assets), ...listings, ...(Array.isArray(sellerRows) ? sellerRows : []).map(asShopListing)]
  const purchases = orders.filter((order) => !order.refunded && order.listingId !== 'rgm-shop-year')
  const mine = messages.filter((item) => item.buyerEmail === email.trim().toLowerCase())
  const threads = [...new Map(mine.map((item) => [item.threadId, item])).values()]
  const active = threadId ? mine.filter((item) => item.threadId === threadId).slice().reverse() : []
  const head = mine.find((item) => item.threadId === threadId)
  const parsed = threadId ? threadId.split('|') : []
  const talkSeller = head?.seller ?? parsed[1] ?? ''
  const talkListing = head?.listingId ?? parsed[2] ?? ''
  const talkTitle = head?.title ?? purchases.find((order) => order.listingId === talkListing)?.title ?? 'File'

  async function download(listingId: string, title: string, seller: string) {
    const item = shelf.find((row) => row.id === listingId)
    const row = library.find((entry) => entry.listingId === listingId)
    setBusy(listingId)
    const result = await claimAndDownload({
      listingId,
      title: item?.title || row?.title || title,
      seller: item?.seller || row?.seller || seller,
      fileUrl: item?.fileUrl || row?.fileUrl,
      fileName: item?.files[0] || row?.fileName || title,
      image: item?.image || row?.coverUrl,
      price: item?.price ?? row?.price ?? 0,
      kind: row?.kind || 'file',
    })
    setBusy('')
    if (result.ok) countStat([listingId], 'downloads')
    onToast(result.message)
  }

  return (
    <>
      <PanelHead title={tab === 'purchases' ? 'My purchases' : 'Messages'} onBack={onBack} />
      <div className="detail-body">
        {tab === 'purchases' && (
          library.length === 0 && purchases.length === 0 ? (
            <p className="lede">No files in your library yet. Claim a free file on Buy after you sign in.</p>
          ) : (
            <>
              {library.map((row) => {
                const item = shelf.find((entry) => entry.id === row.listingId)
                return (
                  <article key={row.listingId} className="glass-card purchase-row">
                    <button type="button" className="purchase-file" onClick={() => onOpenTemplate(row.listingId)}>
                      <span className="result-img" style={{ background: item?.tone ?? '#ece7df' }}>
                        {(row.coverUrl || item?.image) ? <Photo src={row.coverUrl || item?.image || ''} alt="" /> : null}
                      </span>
                      <span>
                        <strong>{row.title}</strong>
                        <span>{row.seller}</span>
                        <span>{row.claimedAt ? new Date(row.claimedAt).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' }) : 'In your library'}</span>
                      </span>
                    </button>
                    <div className="review-row">
                      <button
                        type="button"
                        className="btn-primary"
                        disabled={busy === row.listingId}
                        onClick={() => void download(row.listingId, row.title, row.seller)}
                      >
                        {busy === row.listingId ? 'Downloading…' : 'Download'}
                      </button>
                      <button
                        type="button"
                        className="btn-line"
                        onClick={() => {
                          onThread(threadIdFor(email, row.seller, row.listingId))
                          onTab('messages')
                        }}
                      >
                        Contact seller
                      </button>
                    </div>
                  </article>
                )
              })}
              {purchases.filter((order) => !library.some((row) => row.listingId === order.listingId)).map((order) => {
                const item = shelf.find((row) => row.id === order.listingId)
                return (
                  <article key={order.id} className="glass-card purchase-row">
                    <button type="button" className="purchase-file" onClick={() => onOpenTemplate(order.listingId)}>
                      <span className="result-img" style={{ background: item?.tone ?? '#ece7df' }}>
                        {item?.image ? <Photo src={item.image} alt="" /> : null}
                      </span>
                      <span>
                        <strong>{order.title}</strong>
                        <span>{new Date(order.createdAt).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })}</span>
                        <span>Order {order.id}</span>
                      </span>
                    </button>
                    <div className="review-row">
                      <button
                        type="button"
                        className="btn-primary"
                        disabled={busy === order.listingId}
                        onClick={() => void download(order.listingId, order.title, order.seller)}
                      >
                        {busy === order.listingId ? 'Downloading…' : 'Download'}
                      </button>
                      <button
                        type="button"
                        className="btn-line"
                        onClick={() => {
                          onThread(threadIdFor(email, order.seller, order.listingId))
                          onTab('messages')
                        }}
                      >
                        Contact seller
                      </button>
                    </div>
                  </article>
                )
              })}
            </>
          )
        )}
        {tab === 'messages' && !threadId && (
          threads.length === 0 ? (
            <p className="lede">No messages yet. Open a purchase and contact the seller.</p>
          ) : (
            threads.map((thread) => (
              <button key={thread.threadId} type="button" className="menu-row" onClick={() => onThread(thread.threadId)}>
                <strong>{thread.seller}</strong>
                <span>{thread.title}</span>
              </button>
            ))
          )
        )}
        {tab === 'messages' && threadId && talkSeller && (
          <ChatThread
            title={talkTitle}
            seller={talkSeller}
            messages={active}
            onSend={async (text, file) => {
              const attached: { fileName?: string; fileUrl?: string } = file ? await attachBuyerFile(file) : {}
              if (file && !attached.fileUrl) onToast('The note is saved. The file stays on this device until storage is open.')
              await postBuyerMessage({
                buyerEmail: email,
                seller: talkSeller,
                listingId: talkListing,
                title: talkTitle,
                from: 'buyer',
                text: text || (file ? file.name : ''),
                fileName: attached.fileName,
                fileUrl: attached.fileUrl,
              })
            }}
          />
        )}
      </div>
    </>
  )
}

function ChatThread({
  title,
  seller,
  messages,
  onSend,
}: {
  title: string
  seller: string
  messages: BuyerMessage[]
  onSend: (text: string, file: File | null) => Promise<void>
}) {
  const [text, setText] = useState('')
  const [file, setFile] = useState<File | null>(null)
  return (
    <form
      className="glass-card"
      onSubmit={(event) => {
        event.preventDefault()
        if (!text.trim() && !file) return
        const next = text
        const attached = file
        setText('')
        setFile(null)
        void onSend(next.trim(), attached)
      }}
    >
      <p className="step">{seller}</p>
      <strong>{title}</strong>
      <div className="thread-log">
        {messages.length === 0 && <p className="lede tight">Start the conversation about this file.</p>}
        {messages.map((message) => (
          <p key={message.id} className={message.from === 'buyer' ? 'you' : 'owner'}>
            {message.text}
            {message.fileUrl ? (
              <>
                {' '}
                <a href={message.fileUrl} target="_blank" rel="noreferrer">
                  {message.fileName || 'File'}
                </a>
              </>
            ) : message.fileName ? (
              ` · ${message.fileName}`
            ) : null}
          </p>
        ))}
      </div>
      <label className="field">
        <span>Message</span>
        <textarea value={text} onChange={(event) => setText(event.target.value)} rows={3} placeholder="Write to the seller" />
      </label>
      <label className="btn-line">
        {file ? file.name : 'Attach a file'}
        <input type="file" hidden onChange={(event) => setFile(event.target.files?.[0] ?? null)} />
      </label>
      <button type="submit" className="btn-primary btn-block">
        Send
      </button>
    </form>
  )
}

function SellerThreads({ shop }: { shop: string }) {
  const messages = useBuyerChat()
  const mine = messages.filter((item) => item.seller.trim().toLowerCase() === shop.trim().toLowerCase())
  const threads = [...new Map(mine.map((item) => [item.threadId, item])).values()]
  const [open, setOpen] = useState<string | null>(null)
  const active = open ? mine.filter((item) => item.threadId === open).slice().reverse() : []
  const head = mine.find((item) => item.threadId === open)
  if (threads.length === 0) return null
  return (
    <article className="glass-card">
      <p className="step">Buyer messages</p>
      {!open &&
        threads.map((thread) => (
          <button key={thread.threadId} type="button" className="menu-row" onClick={() => setOpen(thread.threadId)}>
            <strong>{thread.title}</strong>
            <span>{thread.buyerEmail}</span>
          </button>
        ))}
      {open && head && (
        <ChatThread
          title={head.title}
          seller={head.buyerEmail}
          messages={active}
          onSend={async (text, file) => {
            const attached: { fileName?: string; fileUrl?: string } = file ? await attachBuyerFile(file) : {}
            await postBuyerMessage({
              buyerEmail: head.buyerEmail,
              seller: head.seller,
              listingId: head.listingId,
              title: head.title,
              from: 'seller',
              text: text || (file ? file.name : ''),
              fileName: attached.fileName,
              fileUrl: attached.fileUrl,
            })
          }}
        />
      )}
    </article>
  )
}

function SellerLetters({ shop, email }: { shop: string; email: string }) {
  const letters = useSellerMail().filter((item) => {
    const sameShop = item.shop.trim().toLowerCase() === shop.trim().toLowerCase()
    const sameEmail = email && item.email === email.trim().toLowerCase()
    return sameShop || sameEmail
  })
  if (letters.length === 0) return null
  return (
    <div className="stack">
      {letters.map((letter) => (
        <article key={letter.id} className="glass-card">
          <p className="step">
            {letter.kind === 'tip'
              ? 'Tip from RGM'
              : letter.kind === 'first-sale'
                ? 'First sale'
                : letter.kind === 'warning'
                  ? 'Copyright warning'
                  : 'Note from RGM'}
          </p>
          <strong>{letter.title}</strong>
          <p className="lede tight">{letter.text}</p>
        </article>
      ))}
    </div>
  )
}

async function publishShopMedia(shopName: string, photoData: string, bannerData: string) {
  const handle = shopName
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '') || 'shop'
  let photo = photoData
  let banner = bannerData
  if (photo.startsWith('data:')) {
    const blob = await fetch(photo).then((response) => response.blob()).catch(() => null)
    if (blob) {
      const url = await uploadPublicFile(`shops/${handle}/photo.jpg`, blob, blob.type || 'image/jpeg')
      if (url) photo = url
    }
  }
  if (banner.startsWith('data:')) {
    const blob = await fetch(banner).then((response) => response.blob()).catch(() => null)
    if (blob) {
      const url = await uploadPublicFile(`shops/${handle}/banner.jpg`, blob, blob.type || 'image/jpeg')
      if (url) banner = url
    }
  }
  return { photo, banner }
}

function ShopPanel({
  shop,
  listed,
  onSaveShop,
  onRemoveListing,
  onList,
  onShort,
  onBuyer,
  onBack,
  onToast,
  accountEmail,
}: {
  shop: Shop | null
  listed: Listed[]
  onSaveShop: (shop: Shop) => void
  onRemoveListing: (id: string) => Promise<void>
  onList: () => void
  onShort: () => void
  onBuyer: () => void
  onBack: () => void
  onToast: (text: string) => void
  accountEmail?: string
}) {
  const rules = useDeskRules()
  const shopYearFee = rules.shopYearFee
  const listMonthFee = rules.listMonthFee
  const minWithdraw = rules.minWithdraw
  const { shops: shopQueue } = useGovernance()
  const shopRecord = shopQueue.find((item) => item.name.toLowerCase() === (shop?.name ?? '').toLowerCase())
  const [name, setName] = useState(shop?.name ?? '')
  const [photo, setPhoto] = useState(shop?.photo ?? '')
  const [banner, setBanner] = useState(shop?.banner ?? '')
  const [country, setCountry] = useState(shop?.country ?? '')
  const [payouts, setPayouts] = useState<PayoutRequest[]>(loadPayouts)
  const [withdrawOpen, setWithdrawOpen] = useState(false)
  const [range, setRange] = useState<SaleRange>('month')
  const [circle, setCircle] = useState<'followers' | 'following'>('followers')
  const [editing, setEditing] = useState(!shop)
  const [freeLeft, setFreeLeft] = useState<number | null>(null)
  const [guestShop, setGuestShop] = useState(false)
  const [claiming, setClaiming] = useState(false)
  const [ipCountry, setIpCountry] = useState('')
  const [savingLook, setSavingLook] = useState(false)
  const [removingId, setRemovingId] = useState('')
  useEffect(() => {
    let alive = true
    readIpCountry().then((found) => {
      if (!alive) return
      setIpCountry(found)
      if (found) setCountry((current) => current || found)
    })
    return () => {
      alive = false
    }
  }, [])
  useEffect(() => {
    setName(shop?.name ?? '')
    setPhoto(shop?.photo || shopRecord?.photo || '')
    setBanner(shop?.banner || shopRecord?.banner || '')
    setCountry(shop?.country ?? '')
  }, [shop?.name, shop?.photo, shop?.banner, shop?.country, shop?.until, shopRecord?.photo, shopRecord?.banner])
  useEffect(() => {
    function sync(event: StorageEvent) {
      if (event.key === payoutKey) setPayouts(loadPayouts())
    }
    window.addEventListener('storage', sync)
    return () => window.removeEventListener('storage', sync)
  }, [])
  const shopOrders = (Array.isArray(readJson<Purchase[]>('rgm-orders', [])) ? readJson<Purchase[]>('rgm-orders', []) : []).filter(
    (order) => shop && order.seller.toLowerCase() === shop.name.toLowerCase() && !order.refunded && order.listingId !== 'rgm-shop-year',
  )
  const day = 24 * 60 * 60 * 1000
  const windowFor = range === 'day' ? day : range === 'month' ? 30 * day : range === 'half' ? 182 * day : 365 * day
  const ranged = shopOrders.filter((order) => Date.now() - order.createdAt < windowFor)
  const hits = useWatchLog()
  const listedIds = new Set(listed.map((item) => item.id))
  const periodViews = hits.filter((hit) => listedIds.has(hit.id) && Date.now() - Date.parse(hit.day) < windowFor + day).length
  const followed = (Array.isArray(readJson<string[]>(followsKey, [])) ? readJson<string[]>(followsKey, []) : []).filter((name) => name.trim().length > 0)
  const period = {
    orders: ranged.length,
    revenue: ranged.reduce((sum, order) => sum + order.amount, 0),
    views: periodViews,
    impressions: 0,
    clicks: 0,
  }
  const listingFee = listed.reduce((sum, item) => sum + item.months * listMonthFee, 0)
  const accountChecks = [
    { label: 'Shop name', ok: Boolean(shop?.name.trim()), note: shop?.name.trim() || 'Add a name' },
    { label: 'Shop photo', ok: Boolean(photo), note: photo ? 'Added' : 'Add a photo' },
    { label: 'Shop banner', ok: Boolean(banner), note: banner ? 'Added' : 'Add a banner' },
    { label: 'Shop year', ok: Boolean(shop?.until), note: shop?.until ? `Open until ${shop.until}` : 'Not open' },
    { label: 'Buyer replies', ok: true, note: 'No open complaints' },
  ]
  const filesReady = listed.length > 0 && listed.every((item) => item.fileName)
  const previewsReady = listed.length > 0 && listed.every((item) => item.thumbs.length >= 5 && Boolean(item.demo))
  const reviewed = listed.filter((item) => item.reviews > 0)
  const ratingAvg = reviewed.length ? reviewed.reduce((sum, item) => sum + item.rating, 0) / reviewed.length : 0
  const shopChecks = [
    { label: 'Live templates', ok: listed.length > 0, note: listed.length ? `${listed.length} on the shop` : 'List a template' },
    { label: 'Download files', ok: filesReady, note: filesReady ? 'Every listing has a file' : 'Add the digital file' },
    { label: 'Previews', ok: previewsReady, note: previewsReady ? '5 photos and a demo' : 'Need 5 photos and 1 demo' },
    {
      label: 'Buyer rating',
      ok: reviewed.length > 0 && ratingAvg >= 4,
      note: reviewed.length ? `${ratingAvg.toFixed(1)} average` : 'Waiting for reviews',
    },
    { label: 'Sales this month', ok: shopOrders.filter((order) => Date.now() - order.createdAt < 30 * day).length > 0, note: `${shopOrders.filter((order) => Date.now() - order.createdAt < 30 * day).length} orders` },
  ]
  const accountScore = Math.round((accountChecks.filter((item) => item.ok).length / accountChecks.length) * 100)
  const shopScore = Math.round((shopChecks.filter((item) => item.ok).length / shopChecks.length) * 100)
  const shopCountry = shop?.country || country
  const reserved = payouts.reduce((sum, item) => sum + item.amount, 0)
  const available = Math.max(0, shopOrders.reduce((sum, order) => sum + order.amount, 0) - clearingBalance - reserved)

  useEffect(() => {
    localStorage.setItem(payoutKey, JSON.stringify(payouts))
  }, [payouts])

  const openShopCount = shopQueue.filter((item) => item.status === 'approved' || item.status === 'pending').length

  useEffect(() => {
    if (shop) return
    let alive = true
    readSellerSeats(accountEmail)
      .then((seats) => {
        if (!alive) return
        setFreeLeft(seats.offline ? Math.max(0, freeSellerLimit - openShopCount) : seats.freeLeft)
        setGuestShop(seats.guest === true)
      })
      .catch(() => {
        if (!alive) return
        setFreeLeft(Math.max(0, freeSellerLimit - openShopCount))
        setGuestShop(false)
      })
    return () => {
      alive = false
    }
  }, [shop, accountEmail, openShopCount])

  function shopSlug(value: string) {
    return value.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '')
  }

  function ownShop() {
    const mail = accountEmail?.trim().toLowerCase() ?? ''
    if (!mail) return undefined
    return shopQueue.find((item) => {
      const itemMail = (item.email ?? '').trim().toLowerCase()
      return itemMail === mail && (item.name ?? '').trim().length > 0 && item.status !== 'blocked' && item.status !== 'rejected'
    })
  }

  function shopNameTaken(shopName: string) {
    const next = shopName.trim().toLowerCase()
    const own = shop?.name.trim().toLowerCase() ?? ''
    const nextSlug = shopSlug(shopName)
    const mail = accountEmail?.trim().toLowerCase() ?? ''
    return shopQueue.some((item) => {
      const itemName = (item?.name ?? '').trim().toLowerCase()
      if (!itemName) return false
      if (own && itemName === own) return false
      if (mail && (item.email ?? '').trim().toLowerCase() === mail) return false
      const itemSlug = shopSlug(item.name)
      return itemName === next || (nextSlug.length > 0 && itemSlug === nextSlug)
    })
  }

  async function applyShopLook(shopName: string, nextPhoto: string, nextBanner: string) {
    setSavingLook(true)
    try {
      const uploaded = await publishShopMedia(shopName, nextPhoto, nextBanner)
      setPhoto(uploaded.photo)
      setBanner(uploaded.banner)
      const until =
        shop?.until ||
        (() => {
          const date = new Date()
          date.setFullYear(date.getFullYear() + 1)
          return date.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })
        })()
      onSaveShop({
        name: shopName,
        photo: uploaded.photo,
        banner: uploaded.banner,
        country: shop?.country || country,
        until,
      })
      void updateShopLook(shopName, { photo: uploaded.photo, banner: uploaded.banner }, accountEmail ?? '')
      return uploaded
    } finally {
      setSavingLook(false)
    }
  }

  async function finishOpen(shopName: string, shopCountry: string, notice: string) {
    const creating = !shop
    const until = new Date()
    until.setFullYear(until.getFullYear() + 1)
    const untilLabel = until.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })
    // Save the shop immediately so create never hangs on media upload.
    onSaveShop({
      name: shopName,
      photo,
      banner,
      country: shopCountry,
      until: untilLabel,
    })
    if (creating) followOfficial()
    setName(shopName)
    if (shopCountry) setCountry(shopCountry)
    setEditing(false)
    onToast(creating ? 'Successfully created your account on RGM' : notice)
    try {
      const uploaded = await publishShopMedia(shopName, photo, banner)
      setPhoto(uploaded.photo)
      setBanner(uploaded.banner)
      if (uploaded.photo !== photo || uploaded.banner !== banner) {
        onSaveShop({
          name: shopName,
          photo: uploaded.photo,
          banner: uploaded.banner,
          country: shopCountry,
          until: untilLabel,
        })
      }
      void updateShopLook(shopName, { photo: uploaded.photo, banner: uploaded.banner }, accountEmail ?? '')
    } catch {
      // Shop is already open; media can be updated later.
    }
  }

  async function openFreeShop() {
    if (!accountEmail) {
      onToast('Sign in before opening a shop.')
      return
    }
    if (!name.trim()) {
      onToast('Add a shop name.')
      return
    }
    if (!country) {
      onToast('Choose your country, then open the shop.')
      return
    }
    if (!ipCountry) {
      onToast('Country from connection is still loading — you can still open with the country you chose.')
    }
    const mine = ownShop()
    if (mine) {
      await finishOpen(mine.name, mine.country || country, 'Shop open free')
      return
    }
    if (shopNameTaken(name.trim())) {
      onToast('That shop name is already used. Choose a different name.')
      return
    }
    setClaiming(true)
    try {
      const seat = await claimSellerSeat(accountEmail)
      const namedOpen = shopQueue.filter((item) => (item.name ?? '').trim() && (item.status === 'approved' || item.status === 'pending')).length
      setFreeLeft(seat.offline ? Math.max(0, freeSellerLimit - namedOpen) : seat.freeLeft)
      if (seat.offline) {
        if (namedOpen >= freeSellerLimit) {
          setFreeLeft(0)
          onToast('Free seller shops are full. Shop payment is closed until the wallet is connected.')
          return
        }
        await saveShop(name.trim(), 'Shop open free')
        return
      }
      if (!seat.free) {
        onToast('Free seller shops are full. Shop payment is closed until the wallet is connected.')
        return
      }
      await saveShop(name.trim(), seat.guest ? 'Shop open free · this email is on the desk list' : `Shop open free · ${seat.used} of ${freeSellerLimit}`)
    } catch {
      onToast('Shop open failed. Check your connection and try again.')
    } finally {
      setClaiming(false)
    }
  }

  async function saveShop(shopName: string, notice: string) {
    if (!shopName.trim()) {
      onToast('Add a shop name.')
      return
    }
    if (!country) {
      onToast('Choose your country, then open the shop.')
      return
    }
    const mine = ownShop()
    if (mine && mine.name.trim().toLowerCase() === shopName.trim().toLowerCase()) {
      await finishOpen(mine.name, mine.country || country, notice)
      return
    }
    if (shopNameTaken(shopName)) {
      onToast('That shop name is already used. Choose a different name.')
      return
    }
    const reserved = await reserveShopName(shopName, shop?.name ?? '').catch(() => 'skip' as const)
    if (reserved === 'taken') {
      onToast('That shop name is already used. Choose a different name.')
      return
    }
    const opened = ipCountry && country !== ipCountry ? `${notice}. This country does not match your connection, so the account can be closed.` : notice
    await finishOpen(shopName, country, opened)
    try {
      await rememberShop(shopName, country, accountEmail?.split('@')[0] || 'Seller', accountEmail ?? '', ipCountry)
    } catch {
      // Local shop is already open; desk sync can retry later.
    }
  }
  return (
    <>
      {shop && !editing ? (
        <ShopHead onBack={onBack} onList={onList} onShort={onShort} />
      ) : (
        <PanelHead title={shop ? 'Your shop' : 'Create seller account'} onBack={onBack} />
      )}
      <div className="cover shop-banner">
        {banner ? <img src={banner} alt="" /> : <Photo src={banners.shop} alt="" />}
        {editing ? (
          <button type="button" className="banner-edit" onClick={() => pickImages(false, (urls) => setBanner(urls[0] ?? ''))}>
            Shop banner
          </button>
        ) : (
          shop && (
            <button
              type="button"
              className="banner-edit"
              disabled={savingLook}
              onClick={() =>
                pickImages(false, (urls) => {
                  const next = urls[0] ?? ''
                  if (!next) return
                  void applyShopLook(shop.name, photo, next).then(() => onToast('Shop banner updated'))
                })
              }
            >
              {savingLook ? 'Saving…' : 'Change banner'}
            </button>
          )
        )}
      </div>
      <div className="detail-body">
        {shopRecord && shopRecord.status !== 'approved' && (
          <p className="lede">This shop is {shopRecord.status}{shopRecord.reason ? ` · ${shopRecord.reason}` : ''}.</p>
        )}
        {shop && !editing && <SellerLetters shop={shop.name} email={accountEmail ?? ''} />}
        {shop && !editing && <SellerThreads shop={shop.name} />}
        {editing ? (
          <>
            <button type="button" className="avatar-lg alone" aria-label="Shop photo" onClick={() => pickImages(false, (urls) => setPhoto(urls[0] ?? ''))}>
              {photo ? <img src={photo} alt="" /> : initials(name || 'S')}
            </button>
            <label className="field">
              <span>Shop name</span>
              <input value={name} onChange={(event) => setName(event.target.value)} placeholder="Atelier Reza" />
            </label>
            <p className="lede tight">Each shop name can be used once. The name can be anything.</p>
            <p className="lede tight">
              {ipCountry ? `This connection is in ${ipCountry}.` : 'Reading the country from this connection.'} Choose that country. A different country can close the account.
            </p>
            <CountrySearch value={country} onChange={setCountry} />
            {country && (
              <div className="pay-card">
                <span>Local payout preview</span>
                <strong>{localMoney(minWithdraw, country)}</strong>
                <p>
                  A {money(minWithdraw)} withdrawal is about {localMoney(minWithdraw, country)}. Methods: {payoutMethods(country).join(', ')}.
                </p>
              </div>
            )}
            <div className="pay-card">
              <span>{shop ? 'Shop fee paid' : 'RGM shop fee'}</span>
              <strong>{!shop && (guestShop || (freeLeft !== null && freeLeft > 0)) ? 'Free' : money(shopYearFee)}</strong>
              <p>
                {shop
                  ? `Covers this shop until ${shop.until}.`
                  : guestShop
                    ? 'This email is on the free shop list. The shop fee is skipped.'
                    : freeLeft === null
                      ? 'Checking the 50 free seller shops.'
                      : freeLeft > 0
                        ? `${freeLeft} of ${freeSellerLimit} free seller shops are still open.`
                        : `The first ${freeSellerLimit} free shops are full. Shop payment is closed until the wallet is connected.`}
              </p>
            </div>
            {shop ? (
              <button
                type="button"
                className="btn-primary btn-block"
                disabled={!country}
                onClick={() => saveShop(name.trim(), 'Shop updated')}
              >
                Save shop
              </button>
            ) : freeLeft === 0 ? (
              <p className="lede">The first {freeSellerLimit} free shops are full. Shop payment is closed until the wallet is connected.</p>
            ) : (
              <button
                type="button"
                className="btn-primary btn-block"
                disabled={claiming}
                onClick={() => void openFreeShop()}
              >
                {claiming ? 'Opening shop…' : 'Open shop free'}
              </button>
            )}
          </>
        ) : (
          shop && (
            <>
              <div className="seller-row">
                <span className="avatar-sm shop-face">
                  {photo ? <img src={photo} alt="" /> : initials(shop.name)}
                </span>
                <p>
                  <strong>
                    {shop.name}
                    <BlueTick on={Boolean(shopRecord?.verified && shopRecord.status === 'approved')} />
                  </strong>
                  <span>
                    {shop.country || 'Country not set'} · Open until {shop.until}
                  </span>
                </p>
              </div>
              <button type="button" className="btn-line btn-block" onClick={() => setEditing(true)}>
                Edit shop
              </button>
              {banner ? (
                <button
                  type="button"
                  className="btn-line btn-block"
                  disabled={savingLook}
                  onClick={() => {
                    void applyShopLook(shop.name, photo, '').then(() => onToast('Shop banner cleared'))
                  }}
                >
                  Remove banner
                </button>
              ) : null}
              <label className="field">
                <span>Shop link</span>
                <input value={sitePath(`/shop/${encodeURIComponent(shop.name)}`)} readOnly />
              </label>
              <button
                type="button"
                className="btn-line btn-block"
                onClick={() => {
                  void navigator.clipboard.writeText(sitePath(`/shop/${encodeURIComponent(shop.name)}`))
                  onToast('Shop link copied')
                }}
              >
                Copy shop link
              </button>
            </>
          )
        )}

        {shop && !editing && (
          <>
            <h2 className="subhead">Sales</h2>
            <div className="chips" role="tablist" aria-label="Sales range">
              {saleRanges.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  className={`chip ${range === item.id ? 'on' : ''}`}
                  onClick={() => setRange(item.id)}
                >
                  {item.label}
                </button>
              ))}
            </div>
            <div className="stats">
              <div>
                <strong>{period.orders}</strong>
                <span>Orders</span>
              </div>
              <div>
                <strong>{money(period.revenue)}</strong>
                <span>Earnings</span>
              </div>
              <div>
                <strong>{period.views.toLocaleString()}</strong>
                <span>Views</span>
              </div>
            </div>
            <div className="stats">
              <div>
                <strong>{period.impressions.toLocaleString()}</strong>
                <span>Impressions</span>
              </div>
              <div>
                <strong>{period.clicks.toLocaleString()}</strong>
                <span>Clicks</span>
              </div>
              <div>
                <strong>{listed.length}</strong>
                <span>Listed</span>
              </div>
            </div>
            <p className="lede">Impressions are times a template was shown. Views are opens. Earnings above stay in USD.</p>
            <article className="glass-card">
              <p className="step">Withdraw</p>
              <div className="stats">
                <div>
                  <strong>{usd(available)}</strong>
                  <span>Available</span>
                </div>
                <div>
                  <strong>{usd(clearingBalance)}</strong>
                  <span>Pending</span>
                </div>
                <div>
                  <strong>{localMoney(available, shopCountry)}</strong>
                  <span>{shopCountry}</span>
                </div>
              </div>
              <button type="button" className="btn-primary btn-block" disabled={available < minWithdraw} onClick={() => setWithdrawOpen(true)}>
                Withdraw funds
              </button>
              <p className="lede tight">Minimum withdrawal is {usd(minWithdraw)}. Pending clearing cannot be withdrawn yet.</p>
            </article>
            <h2 className="subhead">Payout history</h2>
            {payouts.length === 0 ? (
              <div className="notice">No withdrawals yet.</div>
            ) : (
              payouts.map((item) => (
                <article key={item.id} className="listed">
                  <strong>
                    {usd(item.amount)} · {item.method}
                  </strong>
                  <span>
                    {item.createdAt} · {item.reference}
                  </span>
                  <span className="escrow" data-state={item.status === 'Payout completed' ? 'Paid' : item.status === 'Processing' ? 'Funds escrowed' : 'Pending approval'}>
                    {item.status}
                  </span>
                </article>
              ))
            )}
            {withdrawOpen && (
              <WithdrawSheet
                country={shopCountry}
                available={available}
                onClose={() => setWithdrawOpen(false)}
                onCreate={(request) => setPayouts((current) => [request, ...current])}
                onStatus={(id, status) => setPayouts((current) => current.map((item) => (item.id === id ? { ...item, status } : item)))}
              />
            )}

            <h2 className="subhead">Fees</h2>
            <div className="pay-card">
              <span>Listing fees</span>
              <strong>{money(listingFee)}</strong>
              <p>
                A file on the shop is {money(listMonthFee)} a month. Four months listed is {money(4)}. The shop itself is {money(shopYearFee)} for the year.
              </p>
            </div>

            <h2 className="subhead">Followers and following</h2>
            <p className="lede">0 people follow this shop. You follow {followed.length} channels on this device.</p>
            <div className="chips" role="tablist" aria-label="Shop circle">
              <button
                type="button"
                className={`chip ${circle === 'followers' ? 'on' : ''}`}
                onClick={() => setCircle('followers')}
              >
                Followers 0
              </button>
              <button
                type="button"
                className={`chip ${circle === 'following' ? 'on' : ''}`}
                onClick={() => setCircle('following')}
              >
                Following {followed.length}
              </button>
            </div>
            <div className="people">
              {circle === 'followers' ? (
                <p className="lede tight">No followers yet.</p>
              ) : followed.length === 0 ? (
                <p className="lede tight">You are not following anyone yet.</p>
              ) : (
                followed.map((place) => (
                  <div key={place} className="person">
                    <span className="initial" style={{ background: toneFor(place) }}>
                      {initials(place)}
                    </span>
                    <p>
                      <strong>{place}</strong>
                      <span>Following</span>
                    </p>
                  </div>
                ))
              )}
            </div>

            <h2 className="subhead">Account and shop health</h2>
            <HealthCard title="Account health" score={accountScore} checks={accountChecks} />
            <HealthCard title="Shop health" score={shopScore} checks={shopChecks} />

            <h2 className="subhead">Buyer country</h2>
            <p className="lede tight">No buyer countries yet. A country is counted only from a real order.</p>

            <h2 className="subhead">Templates</h2>
            <p className="slot-badge">Unlimited templates, videos, and digital files</p>
            <button type="button" className="btn-line btn-block" onClick={onBuyer}>
              See as buyer
            </button>
            {listed.map((item) => (
              <article key={item.id} className="listed">
                {item.thumbs[0] && <img src={item.thumbs[0]} alt="" />}
                <strong>{item.title}</strong>
                <span>
                  {item.category} · {money(item.price)} · {item.fileName}
                </span>
                <span>
                  {viewsFor(item.id, hits)} views · 0 impressions
                </span>
                <span>
                  {item.months} {item.months === 1 ? 'month' : 'months'} listed · {money(item.months * listMonthFee)} fee
                </span>
                {item.tags.length > 0 && <span>{item.tags.map((tag) => `#${tag}`).join(' ')}</span>}
                <div className="listed-actions">
                  <button
                    type="button"
                    className="btn-line"
                    disabled={removingId === item.id}
                    onClick={() => {
                      if (!window.confirm(`Delete “${item.title}” from your shop? Buyers will no longer see this template.`)) return
                      setRemovingId(item.id)
                      void onRemoveListing(item.id)
                        .catch(() => onToast('The template could not be deleted. Try again.'))
                        .finally(() => setRemovingId(''))
                    }}
                  >
                    {removingId === item.id ? 'Deleting…' : 'Delete template'}
                  </button>
                </div>
              </article>
            ))}
            <p className="lede tight">Your templates are yours. Delete any listing anytime. Five templates can be free; a custom template needs a price until checkout opens.</p>
            <button type="button" className="btn-primary btn-block" onClick={onList}>
              List a template
            </button>
          </>
        )}
      </div>
    </>
  )
}

const assetFormats = ['App', 'Web', 'Design', 'Image', 'PDF', 'Print'] as const
const assetIncludes = ['Documentation included', 'Source code included', 'Fonts included'] as const
const assetLicenses = [
  'Personal License (Single use)',
  'Commercial License (Multiple end products)',
  'Extended / Developer License (Resell rights / Source code redistributable)',
] as const

function fileSize(bytes: number) {
  if (bytes < 1024) return `${bytes} B`
  if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} KB`
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`
}

function ListTemplate({
  seller,
  accountEmail,
  onBack,
  onSave,
}: {
  seller: string
  accountEmail: string
  onBack: () => void
  onSave: (item: Listed, file: File) => void
}) {
  const [title, setTitle] = useState('')
  const [category, setCategory] = useState<(typeof listCategories)[number]>(listCategories[0])
  const [subcategory, setSubcategory] = useState<string>(subsForMarket(listCategories[0])[0] || '')
  const [delivery, setDelivery] = useState<DeliveryKind>('instant')
  const [deliveryDays, setDeliveryDays] = useState('5-7 days')
  const [personalizationPrompt, setPersonalizationPrompt] = useState('Business name, brand colors, and project details')
  const [externalLink, setExternalLink] = useState('')
  const [price, setPrice] = useState('')
  const [description, setDescription] = useState('')
  const [tags, setTags] = useState('')
  const [license, setLicense] = useState<(typeof assetLicenses)[number]>(assetLicenses[0])
  const [version, setVersion] = useState('v1.0.0')
  const [formats, setFormats] = useState<string[]>(['PNG'])
  const [includes, setIncludes] = useState<string[]>([])
  const [relatedPaidId, setRelatedPaidId] = useState('')
  const [longDescription, setLongDescription] = useState('')
  const [useCases, setUseCases] = useState('')
  const [pages, setPages] = useState('')
  const [pageSize, setPageSize] = useState('')
  const [thumbs, setThumbs] = useState<string[]>([])
  const [cover, setCover] = useState(0)
  const [demo, setDemo] = useState('')
  const [demoLink, setDemoLink] = useState('')
  const [watermark, setWatermark] = useState(true)
  const [fileName, setFileName] = useState('')
  const [saleFile, setSaleFile] = useState<File | null>(null)
  const [fileMeta, setFileMeta] = useState('')
  const [progress, setProgress] = useState<number | null>(null)
  const [over, setOver] = useState(false)
  const [errors, setErrors] = useState<string[]>([])
  const [copyrightOpen, setCopyrightOpen] = useState(false)
  const amount = price.trim() === '' ? Number.NaN : Number(price)
  const subChoices = subsForMarket(category)
  const needsFile = delivery === 'instant'
  const linkReady = isExternalFileLink(externalLink)
  const faceless = isFacelessProductType(category)
  const previewDemo = (demoLink.trim() && isDemoVideoUrl(demoLink) ? demoLink.trim() : '') || demo

  function toggle(list: string[], value: string, setList: (next: string[]) => void) {
    setList(list.includes(value) ? list.filter((item) => item !== value) : [...list, value])
  }

  function takeFile(next: File | null) {
    if (!next) return
    const allowed = /\.(zip|psd|png|pdf|fig|mp4|mov)$/i.test(next.name)
    if (!allowed) {
      setErrors(['Use a ZIP, PSD, PNG, PDF, or MP4.'])
      return
    }
    setErrors([])
    setSaleFile(next)
    setFileName(next.name)
    setFileMeta(next.name.split('.').pop()?.toUpperCase() ?? 'FILE')
    const reader = new FileReader()
    setProgress(0)
    reader.onprogress = (event) => {
      if (!event.lengthComputable) return
      setProgress(Math.min(99, Math.round((event.loaded / event.total) * 100)))
    }
    reader.onload = () => {
      setProgress(100)
      setFileMeta(`${next.name.split('.').pop()?.toUpperCase()} · ${fileSize(next.size)}`)
    }
    reader.readAsArrayBuffer(next)
  }

  function addThumbs(files: FileList | null) {
    const room = 5 - thumbs.length
    const next = [...(files ?? [])].slice(0, room)
    if (next.length === 0) return
    const urls: string[] = []
    let left = next.length
    next.forEach((file) => {
      readImage(file, (url) => {
        urls.push(url)
        left -= 1
        if (left === 0) setThumbs((current) => [...current, ...urls].slice(0, 5))
      })
    })
  }

  function moveThumb(index: number, direction: -1 | 1) {
    const target = index + direction
    if (target < 0 || target >= thumbs.length) return
    const copy = [...thumbs]
    const [item] = copy.splice(index, 1)
    copy.splice(target, 0, item)
    setThumbs(copy)
    setCover((current) => (current === index ? target : current === target ? index : current))
  }

  return (
    <>
      <PanelHead title="List a template" onBack={onBack} />
      <form
        className="detail-body asset-form"
        onSubmit={(event) => {
          event.preventDefault()
          const nextErrors: string[] = []
          if (!title.trim()) nextErrors.push('Add a title.')
          if (!Number.isFinite(amount) || amount < 0) nextErrors.push('Add a price, or 0 for a free template.')
          if (amount > 0 && amount < 1) nextErrors.push('A custom template needs a price of at least $1.')
          if (needsFile && !linkReady && (!saleFile || !fileName || progress !== 100)) {
            nextErrors.push(
              faceless
                ? 'Add the full deliverable file link (Google Drive, Mega, or ZIP), or upload the pack file.'
                : 'Add the downloadable file, or a https file / Drive / MP4 link.',
            )
          }
          if (linkReady && !isExternalFileLink(externalLink)) nextErrors.push('File links must start with https://')
          if (thumbs.length !== 5) nextErrors.push('Add 5 thumbnail photos.')
          const demoValue =
            (demoLink.trim() && isDemoVideoUrl(demoLink) ? demoLink.trim() : '') ||
            (demo && (demo.startsWith('data:') || isDemoVideoUrl(demo)) ? demo : '')
          if (demoLink.trim() && !isDemoVideoUrl(demoLink)) {
            nextErrors.push('Demo URL must be a direct MP4, Cloudinary, YouTube, or Vimeo https link.')
          }
          if (!demoValue && faceless) nextErrors.push('Add a demo / preview video file or Demo Video URL for Faceless AI Video / B-Roll.')
          if (!demoValue && delivery === 'instant' && category !== 'Custom web & design') nextErrors.push('Add a demo video or Demo Video URL.')
          if (!version.trim()) nextErrors.push('Add a version, such as v1.0.0.')
          if (delivery === 'custom' && !deliveryDays.trim()) nextErrors.push('Add an estimated delivery time, such as 5-7 days.')
          if (!subcategory.trim()) nextErrors.push('Choose a sub-category.')
          const parsed = tags
            .split(/[#,\s]+/)
            .map((tag) => tag.trim())
            .filter(Boolean)
            .slice(0, 8)
          const scan = scanCopyrightText({
            title,
            description,
            tags: parsed,
            fileName: fileName || externalLink,
            metadata: `${category} ${subcategory} ${license} ${version} ${formats.join(' ')} ${includes.join(' ')}`,
          })
          if (scan.blocked) {
            setCopyrightOpen(true)
            void logCopyrightFlag({
              attemptedTitle: title.trim() || fileName || 'Untitled',
              flaggedKeywords: scan.keywords,
              shopName: seller,
              email: accountEmail,
              source: 'seller',
            })
            setErrors([scan.message])
            return
          }
          setErrors(nextErrors)
          if (nextErrors.length > 0) return
          if (needsFile && !linkReady && !saleFile) return
          const ordered = [thumbs[cover], ...thumbs.filter((_, index) => index !== cover)]
          const id = `list-${Date.now()}`
          const placeholder = new File([new Blob(['RGM custom service'])], 'service-brief.txt', { type: 'text/plain' })
          onSave(
            {
              id,
              seller,
              title: title.trim(),
              category,
              subcategory,
              description: description.trim(),
              tags: parsed,
              thumbs: ordered,
              demo: demoValue,
              fileName: fileName || (linkReady ? (faceless ? 'Faceless video pack' : 'External file link') : 'Custom service brief'),
              fileKey: id,
              fileUrl: linkReady ? externalLink.trim() : undefined,
              license,
              version: version.trim(),
              formats,
              includes,
              relatedPaidId: relatedPaidId.trim() || undefined,
              longDescription: longDescription.trim() || undefined,
              useCases: useCases
                .split(/\n+/)
                .map((row) => row.trim())
                .filter(Boolean)
                .slice(0, 8),
              pages: Number(pages) > 0 ? Math.floor(Number(pages)) : undefined,
              pageSize: pageSize.trim() || undefined,
              price: Math.round(amount),
              months: 0,
              views: 0,
              impressions: 0,
              rating: 0,
              reviews: 0,
              market: marketForCategory(category, subcategory),
              delivery,
              deliveryDays: delivery === 'custom' ? deliveryDays.trim() : undefined,
              personalizationPrompt: personalizationPrompt.trim() || undefined,
            },
            saleFile || placeholder,
          )
        }}
      >
        <p className="slot-badge">Unlimited listings. Price 0 is free. A price above zero is a custom template.</p>
        {errors.length > 0 && (
          <div className="form-errors" role="alert">
            {errors.map((error) => (
              <p key={error}>{error}</p>
            ))}
          </div>
        )}

        <section className="glass-card">
          <p className="step">1 · {faceless ? 'Full deliverable file' : 'Digital file or link'}</p>
          <p className="lede tight">
            {faceless
              ? 'Buyers unlock this after free code or purchase: Google Drive, Mega, ZIP, or downloadable video pack. Keep the raw pack here — not the watermarked demo.'
              : 'Upload a ZIP / PSD / PNG / PDF / MP4, or paste a https Drive, ZIP, or MP4 link.'}
          </p>
          <div
            className={`drop-zone ${over ? 'on' : ''}`}
            onDragOver={(event) => {
              event.preventDefault()
              setOver(true)
            }}
            onDragLeave={() => setOver(false)}
            onDrop={(event) => {
              event.preventDefault()
              setOver(false)
              takeFile(event.dataTransfer.files?.[0] ?? null)
            }}
          >
            <strong>{fileName || (faceless ? 'Drop the full video pack / ZIP' : 'Drop a ZIP, PSD, PNG, PDF, or MP4')}</strong>
            <span>{faceless ? 'Full deliverable for the buyer' : 'Source file, video pack, or printable'}</span>
            <label className="btn-line">
              Choose file
              <input
                type="file"
                accept=".zip,.psd,.png,.pdf,.mp4,.mov,application/pdf,application/zip,image/png,video/*"
                hidden
                onChange={(event) => takeFile(event.target.files?.[0] ?? null)}
              />
            </label>
          </div>
          {fileName && <p className="file-chip">{fileMeta || fileName}</p>}
          {progress !== null && (
            <div className="meter">
              <div className="meter-top">
                <strong>Reading file</strong>
                <span>{progress}%</span>
              </div>
              <span className="bar">
                <i style={{ width: `${progress}%` }} />
              </span>
            </div>
          )}
          <label className="field">
            <span>{faceless ? 'Full deliverable file link (Drive / Mega / ZIP / MP4)' : 'Or https file / Drive / MP4 link'}</span>
            <input
              value={externalLink}
              onChange={(event) => setExternalLink(event.target.value)}
              placeholder={faceless ? 'https://drive.google.com/… or https://mega.nz/…' : 'https://…'}
            />
          </label>
        </section>

        <section className="glass-card">
          <p className="step">2 · Listing</p>
          <label className="field">
            <span>Title</span>
            <input value={title} onChange={(event) => setTitle(event.target.value)} placeholder="Evening card" />
          </label>
          <label className="field">
            <span>Category</span>
            <select
              value={category}
              onChange={(event) => {
                const next = event.target.value as (typeof listCategories)[number]
                setCategory(next)
                setSubcategory(subsForMarket(next)[0] || '')
                if (next === 'Custom web & design') setDelivery('custom')
              }}
            >
              {listCategories.map((item) => (
                <option key={item} value={item}>
                  {marketLabel(item)}
                </option>
              ))}
            </select>
          </label>
          <label className="field">
            <span>Sub-category</span>
            <select value={subcategory} onChange={(event) => setSubcategory(event.target.value)}>
              {subChoices.map((item) => (
                <option key={item} value={item}>
                  {item}
                </option>
              ))}
            </select>
          </label>
          <label className="field">
            <span>Deliverable</span>
            <select value={delivery} onChange={(event) => setDelivery(event.target.value as DeliveryKind)}>
              <option value="instant">{deliveryLabels.instant}</option>
              <option value="custom">{deliveryLabels.custom}</option>
            </select>
          </label>
          {delivery === 'custom' && (
            <>
              <label className="field">
                <span>Estimated delivery time</span>
                <input value={deliveryDays} onChange={(event) => setDeliveryDays(event.target.value)} placeholder="5-7 days" />
              </label>
              <label className="field">
                <span>Personalization prompt for buyers</span>
                <input
                  value={personalizationPrompt}
                  onChange={(event) => setPersonalizationPrompt(event.target.value)}
                  placeholder="Business name, colors, and project details"
                />
              </label>
            </>
          )}
          <label className="field">
            <span>Price in USD. Use 0 for a free template.</span>
            <input value={price} inputMode="decimal" onChange={(event) => setPrice(event.target.value)} placeholder="0" />
          </label>
          <label className="field">
            <span>Description</span>
            <textarea value={description} rows={4} onChange={(event) => setDescription(event.target.value)} placeholder="What the buyer downloads" />
          </label>
          <label className="field">
            <span>Hashtags</span>
            <input value={tags} onChange={(event) => setTags(event.target.value)} placeholder="wedding, print, gold" />
          </label>
          <label className="field">
            <span>License</span>
            <select value={license} onChange={(event) => setLicense(event.target.value as (typeof assetLicenses)[number])}>
              {assetLicenses.map((item) => (
                <option key={item} value={item}>
                  {item}
                </option>
              ))}
            </select>
          </label>
          <label className="field">
            <span>Related paid / Pro listing id (optional)</span>
            <input
              value={relatedPaidId}
              onChange={(event) => setRelatedPaidId(event.target.value)}
              placeholder="Only for free files — paste the paid listing id"
            />
          </label>
          <label className="field">
            <span>Long description (optional)</span>
            <textarea
              value={longDescription}
              rows={4}
              onChange={(event) => setLongDescription(event.target.value)}
              placeholder="Extra detail for the product page. Leave blank if the short description is enough."
            />
          </label>
          <label className="field">
            <span>How to use / use cases (optional, one per line)</span>
            <textarea
              value={useCases}
              rows={3}
              onChange={(event) => setUseCases(event.target.value)}
              placeholder="Print at A4&#10;Duplicate a page before editing"
            />
          </label>
          <label className="field">
            <span>Pages (optional)</span>
            <input value={pages} onChange={(event) => setPages(event.target.value)} inputMode="numeric" placeholder="12" />
          </label>
          <label className="field">
            <span>Page size (optional)</span>
            <input value={pageSize} onChange={(event) => setPageSize(event.target.value)} placeholder="A4" />
          </label>
          <label className="field">
            <span>Version</span>
            <input value={version} onChange={(event) => setVersion(event.target.value)} placeholder="v1.0.0" />
          </label>
          <div className="field">
            <span>File format</span>
            <div className="choice-row">
              {assetFormats.map((item) => (
                <button key={item} type="button" className={`choice ${formats.includes(item) ? 'on' : ''}`} onClick={() => toggle(formats, item, setFormats)}>
                  {item}
                </button>
              ))}
            </div>
          </div>
          <div className="field">
            <span>Included</span>
            {assetIncludes.map((item) => (
              <label key={item} className="check-line">
                <input
                  type="checkbox"
                  checked={includes.includes(item)}
                  onChange={() => toggle(includes, item, setIncludes)}
                />
                {item}
              </label>
            ))}
          </div>
        </section>

        <section className="glass-card">
          <p className="step">3 · Preview</p>
          <p className="lede tight">
            {faceless
              ? 'Buyers watch a watermarked demo before purchase. Use a short preview — not the full deliverable pack.'
              : 'Buyers see 5 photos and one demo video on the product page before download.'}
          </p>
          <label className="check-line">
            <input type="checkbox" checked={watermark} onChange={() => setWatermark((current) => !current)} />
            Watermark on the preview
          </label>
          <label className="btn-line">
            Add thumbnails ({thumbs.length}/5)
            <input type="file" accept="image/*" multiple hidden onChange={(event) => addThumbs(event.target.files)} />
          </label>
          <div className="thumb-edit">
            {thumbs.map((src, index) => (
              <article key={`${index}-${src.slice(0, 24)}`} className={watermark ? 'marked' : ''}>
                <img src={src} alt="" />
                {watermark && <em>Preview</em>}
                <button type="button" className={cover === index ? 'on' : ''} onClick={() => setCover(index)}>
                  {cover === index ? 'Cover' : 'Set cover'}
                </button>
                <div>
                  <button type="button" onClick={() => moveThumb(index, -1)} aria-label="Move earlier" disabled={index === 0}>
                    Up
                  </button>
                  <button type="button" onClick={() => moveThumb(index, 1)} aria-label="Move later" disabled={index === thumbs.length - 1}>
                    Down
                  </button>
                </div>
              </article>
            ))}
          </div>
          <label className="field">
            <span>Demo / preview video URL</span>
            <input
              value={demoLink}
              onChange={(event) => setDemoLink(event.target.value)}
              placeholder="https://… MP4, Cloudinary, YouTube, or Vimeo"
            />
          </label>
          <p className="lede tight">Or upload a short MP4 / MOV demo file.</p>
          <label className="btn-line">
            Choose demo video
            <input
              type="file"
              accept="video/mp4,video/quicktime,.mp4,.mov"
              hidden
              onChange={(event) => {
                const file = event.target.files?.[0]
                if (!file) return
                setDemoLink('')
                const reader = new FileReader()
                reader.onload = () => setDemo(String(reader.result))
                reader.readAsDataURL(file)
              }}
            />
          </label>
          {previewDemo && (
            <div className={`player-card ${watermark ? 'marked' : ''}`}>
              <DemoPlayer src={previewDemo} title="Seller demo preview" />
            </div>
          )}
        </section>

        <div className="publish-bar">
          <button type="submit" className="btn-primary btn-block">
            Publish asset to marketplace
          </button>
        </div>
        {copyrightOpen && <CopyrightWarning onClose={() => setCopyrightOpen(false)} />}
      </form>
    </>
  )
}

function BuyerShop({ shop, listed, onBack }: { shop: Shop; listed: Listed[]; onBack: () => void }) {
  const ticked = useGovernance().shops.some((item) => item.name.toLowerCase() === shop.name.toLowerCase() && item.verified && item.status === 'approved')
  return (
    <>
      <PanelHead title={shop.name} onBack={onBack} />
      <div className="cover shop-banner">
        {shop.banner ? <img src={shop.banner} alt="" /> : <Photo src={banners.shop} alt="" />}
      </div>
      <div className="detail-body">
        <div className="seller-row">
          <span className="avatar-sm shop-face">{shop.photo ? <img src={shop.photo} alt="" /> : initials(shop.name)}</span>
          <p>
            <strong>
              {shop.name}
              <BlueTick on={ticked} />
            </strong>
            <span>Digital files · checkout on RGM</span>
          </p>
        </div>
        <p className="lede">Buyers see the live templates, previews, and reviews. Fees, payouts, and shop settings stay private.</p>
        {listed.length === 0 ? (
          <div className="notice">No templates listed yet.</div>
        ) : (
          listed.map((item) => (
            <article key={item.id} className="listed buyer-item">
              {item.demo && (
                <div className="media-frame">
                  <video src={item.demo} controls playsInline />
                  <RgmBadge />
                </div>
              )}
              {item.thumbs.length > 0 && (
                <div className="preview-strip">
                  {item.thumbs.slice(0, 5).map((src, index) => (
                    <span key={`${item.id}-${index}`} className="preview-thumb on">
                      <img src={src} alt="" />
                    </span>
                  ))}
                </div>
              )}
              <strong>{item.title}</strong>
              <span>
                {item.category} · {money(item.price)}
              </span>
              <span>{item.description}</span>
              <span>
                {item.reviews > 0 ? (
                  <>
                    <Stars value={item.rating} /> {item.reviews} reviews
                  </>
                ) : (
                  'No reviews yet'
                )}
              </span>
              {item.tags.length > 0 && <span>{item.tags.map((tag) => `#${tag}`).join(' ')}</span>}
            </article>
          ))
        )}
      </div>
    </>
  )
}

const shortCategories = [
  'Faceless Video B-Roll',
  'Luxury Lifestyle',
  'Coding/Tech',
  'Nature/Motivation',
  'Aesthetic Motion Graphics',
  'Others',
] as const

const resolutions = ['4K', 'HD', 'Vertical 9:16'] as const
const licenses = ['Personal Use', 'Commercial Use', 'Extended Rights'] as const
const titleLimit = 80

function frameFromVideo(file: File, onUrl: (url: string) => void) {
  const url = URL.createObjectURL(file)
  const video = document.createElement('video')
  video.preload = 'auto'
  video.muted = true
  video.src = url
  video.onloadeddata = () => {
    video.currentTime = Math.min(0.2, Number.isFinite(video.duration) ? video.duration : 0.2)
  }
  video.onseeked = () => {
    const canvas = document.createElement('canvas')
    canvas.width = 360
    canvas.height = 640
    const context = canvas.getContext('2d')
    if (context) context.drawImage(video, 0, 0, canvas.width, canvas.height)
    onUrl(canvas.toDataURL('image/jpeg', 0.82))
    URL.revokeObjectURL(url)
  }
}

function ShortUpload({
  products,
  channelName,
  ownerEmail = '',
  onBack,
  onPublish,
}: {
  products: Listed[]
  channelName: string
  ownerEmail?: string
  onBack: () => void
  onPublish: (video: Uploaded) => void
}) {
  const [fileName, setFileName] = useState('')
  const [file, setFile] = useState<File | null>(null)
  const [thumb, setThumb] = useState('')
  const [over, setOver] = useState(false)
  const [progress, setProgress] = useState<number | null>(null)
  const [title, setTitle] = useState('')
  const [description, setDescription] = useState('')
  const [category, setCategory] = useState<(typeof shortCategories)[number]>(shortCategories[0])
  const [tags, setTags] = useState('')
  const [linked, setLinked] = useState('')
  const [paid, setPaid] = useState(false)
  const [price, setPrice] = useState('')
  const [resolution, setResolution] = useState<(typeof resolutions)[number]>('Vertical 9:16')
  const [license, setLicense] = useState<(typeof licenses)[number]>('Personal Use')
  const [isUploading, setIsUploading] = useState(false)
  const uploading = useRef(false)

  function takeVideo(next: File | null) {
    if (!next || uploading.current) return
    const ok = /video\/(mp4|quicktime)/.test(next.type) || /\.(mp4|mov)$/i.test(next.name)
    if (!ok) return
    setFile(next)
    setFileName(next.name)
    frameFromVideo(next, setThumb)
  }

  const tagList = tags
    .split(/[#,\s]+/)
    .map((tag) => tag.trim())
    .filter(Boolean)
    .slice(0, 8)
  const amount = Number(price)
  const ready = title.trim().length > 0 && file !== null && (!paid || amount > 0) && progress === null

  return (
    <>
      <PanelHead title="Upload short video" onBack={onBack} />
      <form
        className="detail-body"
        onSubmit={(event) => {
          event.preventDefault()
          if (uploading.current || !ready || !file) return
          uploading.current = true
          setIsUploading(true)
          setProgress(0)
          const chosen = file
          const id = `up-${Date.now()}`
          void saveFilmFile(id, chosen)
            .then(() => uploadPublicFile(`videos/${id}.mp4`, chosen, chosen.type || 'video/mp4', setProgress))
            .then(async (videoUrl) => {
              const fingerprint = await hashFileBytes(chosen)
              const scan = fileCopyright({
                id,
                title: title.trim(),
                kind: 'video',
                owner: channelName,
                url: videoUrl,
                hash: fingerprint,
              })
              if (scan.blocked) {
                void warnCopyrightSeller({ id, title: title.trim(), kind: 'video', owner: channelName })
                setProgress(null)
                uploading.current = false
                setIsUploading(false)
                onBack()
                return
              }
              if (videoUrl) {
                await publishSharedVideo({
                  id,
                  title: title.trim(),
                  kind: 'Short',
                  channel: channelName,
                  thumb: thumb.startsWith('http') ? thumb : '',
                  videoUrl,
                  description: description.trim(),
                  ownerEmail,
                })
              }
              setProgress(100)
              onPublish({
                id,
                title: title.trim(),
                kind: 'Short',
                category,
                description: description.trim(),
                tags: tagList,
                thumb,
                uploadedAt: new Date().toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' }),
                views: 0,
                likes: 0,
                retention: 0,
                revenue: 0,
                impressions: 0,
                watchHours: 0,
                videoKey: id,
                videoUrl,
              })
            })
            .catch(() => {
              uploading.current = false
              setIsUploading(false)
              setProgress(null)
            })
        }}
      >
        <section className="glass-card">
          <p className="step">1 · Media</p>
          <div
            className={`drop-zone ${over ? 'on' : ''}`}
            onDragOver={(event) => {
              event.preventDefault()
              setOver(true)
            }}
            onDragLeave={() => setOver(false)}
            onDrop={(event) => {
              event.preventDefault()
              setOver(false)
              takeVideo(event.dataTransfer.files?.[0] ?? null)
            }}
          >
            {file ? <VideoFilePreview file={file} kind="Short" /> : <strong>Drop an MP4 or MOV</strong>}
            <span>{fileName || 'The preview plays on this device before you publish.'}</span>
            <label className={`btn-line ${isUploading ? 'is-off' : ''}`}>
              Choose video
              <input
                type="file"
                accept="video/mp4,video/quicktime,.mp4,.mov"
                hidden
                disabled={isUploading}
                onChange={(event) => takeVideo(event.target.files?.[0] ?? null)}
              />
            </label>
          </div>
          {progress !== null && (
            <div className="meter">
              <div className="meter-top">
                <strong>Uploading video: {progress}% completed</strong>
                <span>{progress}%</span>
              </div>
              <span className="bar">
                <i style={{ width: `${progress}%` }} />
              </span>
            </div>
          )}
          <div className="thumb-pick">
            {thumb ? <img src={thumb} alt="" /> : <span>Thumbnail</span>}
            <div>
              <p>A frame is taken from the video. Replace it with your own image.</p>
              <button type="button" className="btn-line" onClick={() => pickImages(false, (urls) => setThumb(urls[0] ?? thumb))}>
                Custom thumbnail
              </button>
            </div>
          </div>
        </section>

        <section className="glass-card">
          <p className="step">2 · Details</p>
          <label className="field">
            <span>
              Title <em>{title.length}/{titleLimit}</em>
            </span>
            <input
              value={title}
              maxLength={titleLimit}
              onChange={(event) => setTitle(event.target.value)}
              placeholder="One quiet frame"
            />
          </label>
          <label className="field">
            <span>Description</span>
            <textarea value={description} rows={4} onChange={(event) => setDescription(event.target.value)} placeholder="What the short shows" />
          </label>
          <label className="field">
            <span>Category</span>
            <select value={category} onChange={(event) => setCategory(event.target.value as (typeof shortCategories)[number])}>
              {shortCategories.map((item) => (
                <option key={item} value={item}>
                  {item}
                </option>
              ))}
            </select>
          </label>
          <label className="field">
            <span>Hashtags</span>
            <input value={tags} onChange={(event) => setTags(event.target.value)} placeholder="faceless, paper, quiet" />
          </label>
          {tagList.length > 0 && (
            <div className="tag-row">
              {tagList.map((tag) => (
                <span key={tag}>#{tag}</span>
              ))}
            </div>
          )}
        </section>

        <section className="glass-card">
          <p className="step">3 · Product</p>
          <label className="field">
            <span>Linked template</span>
            <select value={linked} onChange={(event) => setLinked(event.target.value)}>
              <option value="">None</option>
              {products.map((item) => (
                <option key={item.id} value={item.id}>
                  {item.title}
                </option>
              ))}
            </select>
          </label>
          <div className="field">
            <span>This short is</span>
            <div className="seg">
              <button type="button" className={!paid ? 'on' : ''} onClick={() => setPaid(false)}>
                Free demo
              </button>
              <button type="button" className={paid ? 'on' : ''} onClick={() => setPaid(true)}>
                Paid asset
              </button>
            </div>
          </div>
          {paid && (
            <label className="field">
              <span>Price in USD</span>
              <input value={price} inputMode="decimal" onChange={(event) => setPrice(event.target.value)} placeholder="12" />
            </label>
          )}
        </section>

        <section className="glass-card">
          <p className="step">4 · Rights</p>
          <div className="field">
            <span>Resolution</span>
            <div className="choice-row">
              {resolutions.map((item) => (
                <button key={item} type="button" className={`choice ${resolution === item ? 'on' : ''}`} onClick={() => setResolution(item)}>
                  {item}
                </button>
              ))}
            </div>
          </div>
          <label className="field">
            <span>License</span>
            <select value={license} onChange={(event) => setLicense(event.target.value as (typeof licenses)[number])}>
              {licenses.map((item) => (
                <option key={item} value={item}>
                  {item}
                </option>
              ))}
            </select>
          </label>
        </section>

        <button type="submit" className="btn-primary btn-block" disabled={!ready || isUploading}>
          {isUploading ? 'Uploading…' : 'Publish short video'}
        </button>
      </form>
    </>
  )
}

function ShopHead({ onBack, onList, onShort }: { onBack: () => void; onList: () => void; onShort: () => void }) {
  return (
    <header className="shop-head">
      <div className="shop-head-title">
        <button type="button" className="icon-btn" aria-label="Back" onClick={onBack}>
          <Icon name="back" size={18} />
        </button>
        <p className="page-title">Your shop</p>
      </div>
      <div className="shop-actions">
        <button type="button" className="btn-primary" onClick={onList}>
          + List template
        </button>
        <button type="button" className="btn-line" onClick={onShort}>
          + Upload short video
        </button>
      </div>
    </header>
  )
}

function AffiliatePanel({ email, onBack, onToast }: { email: string; onBack: () => void; onToast: (text: string) => void }) {
  const link = affiliateLink(email)
  const [book, setBook] = useState<AffiliateBook>({ joined: 0, earned: 0, live: false })

  useEffect(() => {
    let live = true
    void ensureAffiliate(email)
      .then(() => readAffiliate(email))
      .then((next) => {
        if (live) setBook(next)
      })
    return () => {
      live = false
    }
  }, [email])

  return (
    <>
      <PanelHead title="Affiliate" onBack={onBack} />
      <div className="detail-body">
        <p className="lede">Share this link. You earn 10% of each template a new person buys after they join from it.</p>
        <p className="channel-url">{link}</p>
        <button
          type="button"
          className="btn-primary btn-block"
          onClick={() => {
            void navigator.clipboard.writeText(link)
            onToast('Affiliate link copied')
          }}
        >
          Copy affiliate link
        </button>
        <div className="stats">
          <div>
            <strong>{book.joined}</strong>
            <span>Joined</span>
          </div>
          <div>
            <strong>{money(book.earned)}</strong>
            <span>Earned</span>
          </div>
        </div>
        {!book.live && <p className="lede tight">The link is ready. Joined and earned counts appear after the affiliate list is connected.</p>}
      </div>
    </>
  )
}

function PanelHead({ title, onBack }: { title: string; onBack: () => void }) {
  return (
    <header className="topbar pay-top">
      <button type="button" className="icon-btn" aria-label="Back" onClick={onBack}>
        <Icon name="back" size={18} />
      </button>
      <p className="page-title">{title}</p>
    </header>
  )
}

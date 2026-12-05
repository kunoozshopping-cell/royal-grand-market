import { lazy, Suspense, useEffect, useState } from 'react'
import { clearSamples } from './clearSamples'
import { rememberReferrer, reverseSale } from './affiliate'
import { type Uploaded } from './data'
import { dropFilmFile } from './filmStore'
import { removeSharedVideo } from './mediaSync'
import { duplicateUploadIds } from './watchLog'
import { completeGoogleSessionIfPresent } from './authGoogle'
import { loadAccount, sessionKey, accountKey, signedInNow, sessionStale, markActive, type RgmAccount } from './legal'
import { touchAccountSession } from './security'
import { ensureSupabase } from './supabaseClient'

function remoteSignOut() {
  void ensureSupabase().then((client) => void client?.auth.signOut())
}
import { readUserLibrary, recordLibraryClaim } from './userLibrary'
import { setListingLike } from './buyerMarket'
import { countStat, startImpressionWatch } from './templateStats'
import type { Purchase } from './paypal'
import { HomeScreen } from './components/HomeScreen'
import { AuthGate } from './components/AuthGate'
import { ErrorBoundary } from './components/ErrorBoundary'
import { SupportButton } from './components/SupportButton'
import { UpdatesButton } from './components/UpdatesButton'
import { TabBar, type Tab } from './components/TabBar'
import { LocalePicker } from './components/LocalePicker'
import { LegalDocument, legalRoute } from './components/LegalDocument'
import { useBuyerLocale } from './buyerLocale'

const ShopScreen = lazy(() => import('./components/ShopScreen').then((mod) => ({ default: mod.ShopScreen })))
const ShortsScreen = lazy(() => import('./components/ShortsScreen').then((mod) => ({ default: mod.ShortsScreen })))
const LongScreen = lazy(() => import('./components/LongScreen').then((mod) => ({ default: mod.LongScreen })))
const ProfileScreen = lazy(() => import('./components/ProfileScreen').then((mod) => ({ default: mod.ProfileScreen })))
const AffiliateScreen = lazy(() =>
  import('./components/AffiliateScreen').then((mod) => ({ default: mod.AffiliateScreen })),
)
const FreeLibraryScreen = lazy(() =>
  import('./components/FreeLibraryScreen').then((mod) => ({ default: mod.FreeLibraryScreen })),
)

function ScreenWait({ label }: { label: string }) {
  return <div className="boot-wait">Loading {label}…</div>
}

clearSamples()

function sharePath() {
  const path = window.location.pathname
  if (path === '/builder') return { kind: 'builder' as const, slug: '' }
  const category = path.match(/^\/c\/([^/]+)\/?$/)
  if (category) return { kind: 'category' as const, slug: decodeURIComponent(category[1]) }
  const shop = path.match(/^\/shop\/([^/]+)\/?$/)
  if (shop) return { kind: 'shop' as const, slug: decodeURIComponent(shop[1]) }
  const channel = path.match(/^\/@([^/]+)\/?$/)
  if (channel) return { kind: 'channel' as const, slug: decodeURIComponent(channel[1]) }
  const item = path.match(/^\/item\/([^/]+)\/?$/)
  if (item) return { kind: 'item' as const, slug: decodeURIComponent(item[1]) }
  if (path === '/affiliate' || path === '/affiliate/') return { kind: 'affiliate' as const, slug: '' }
  const affiliateItem = path.match(/^\/affiliate\/([^/]+)\/?$/)
  if (affiliateItem) return { kind: 'affiliate' as const, slug: decodeURIComponent(affiliateItem[1]) }
  if (path === '/free' || path === '/free/') return { kind: 'free' as const, slug: '' }
  const freeItem = path.match(/^\/free\/([^/]+)\/?$/)
  if (freeItem) return { kind: 'free' as const, slug: decodeURIComponent(freeItem[1]) }
  return null
}

export default function App() {
  const locale = useBuyerLocale()
  const shared = sharePath()
  const [tab, setTab] = useState<Tab>(
    shared?.kind === 'shop' || shared?.kind === 'builder' || shared?.kind === 'item' || shared?.kind === 'category'
      ? 'shop'
      : shared?.kind === 'channel'
        ? 'long'
        : shared?.kind === 'affiliate'
          ? 'affiliate'
          : 'home',
  )
  const [freeOpen, setFreeOpen] = useState(shared?.kind === 'free')
  const [freeFocus, setFreeFocus] = useState(shared?.kind === 'free' ? shared.slug : '')
  const [seen, setSeen] = useState(() => new Set<Tab>([tab]))
  useEffect(() => {
    // Prefetch Buy after first paint so home does not compete for bandwidth.
    const timer = window.setTimeout(() => {
      void import('./components/ShopScreen')
    }, 4500)
    return () => window.clearTimeout(timer)
  }, [])
  const [shopVisit, setShopVisit] = useState(0)
  useEffect(() => {
    startImpressionWatch()
  }, [])
  useEffect(() => {
    function onPop() {
      const next = sharePath()
      if (next?.kind === 'item') {
        setTemplateId(next.slug)
        setTab('shop')
        return
      }
      if (next?.kind === 'shop') {
        setTemplateId(null)
        setShopQuery(next.slug.replace(/-/g, ' '))
        setTab('shop')
        return
      }
      if (next?.kind === 'category') {
        setTemplateId(null)
        setTab('shop')
        return
      }
      if (next?.kind === 'affiliate') {
        setFreeOpen(false)
        setTab('affiliate')
        return
      }
      if (next?.kind === 'free') {
        setFreeOpen(true)
        setFreeFocus(next.slug)
        setTab('home')
        return
      }
      if (window.location.pathname === '/' || window.location.pathname === '') {
        setTemplateId(null)
        setFreeOpen(false)
        setFreeFocus('')
      }
    }
    window.addEventListener('popstate', onPop)
    return () => window.removeEventListener('popstate', onPop)
  }, [])
  useEffect(() => {
    setSeen((current) => {
      if (current.has(tab)) return current
      const next = new Set(current)
      next.add(tab)
      return next
    })
  }, [tab])
  useEffect(() => {
    function quiet(video: HTMLVideoElement) {
      video.dataset.live = '0'
      video.pause()
      video.muted = true
    }
    function guard(event: Event) {
      const video = event.target
      if (!(video instanceof HTMLVideoElement)) return
      const screen = video.closest('section.screen')
      if (screen instanceof HTMLElement && screen.hidden) {
        quiet(video)
        return
      }
      const scroller = video.closest('.shorts-scroller')
      if (!(scroller instanceof HTMLElement)) return
      const slide = video.closest('[data-film]')
      if (!(slide instanceof HTMLElement)) {
        quiet(video)
        return
      }
      const box = scroller.getBoundingClientRect()
      if (box.height < 40) return
      const rect = slide.getBoundingClientRect()
      const dist = Math.abs(rect.top + rect.height / 2 - (box.top + box.height / 2))
      if (dist > box.height * 0.45) quiet(video)
    }
    document.addEventListener('play', guard, true)
    document.addEventListener('playing', guard, true)
    return () => {
      document.removeEventListener('play', guard, true)
      document.removeEventListener('playing', guard, true)
    }
  }, [])
  useEffect(() => {
    document.querySelectorAll('section.screen').forEach((screen) => {
      if (!(screen instanceof HTMLElement) || !screen.hidden) return
      screen.querySelectorAll('video').forEach((video) => {
        video.dataset.live = '0'
        video.pause()
        video.muted = true
      })
    })
  }, [tab])
  const [templateId, setTemplateId] = useState<string | null>(shared?.kind === 'item' ? shared.slug : null)
  const [shopQuery, setShopQuery] = useState(shared?.kind === 'shop' ? shared.slug.replace(/-/g, ' ') : '')
  const [watchId, setWatchId] = useState<string | null>(null)
  const [saved, setSaved] = useState<string[]>([])
  const [owned, setOwned] = useState<string[]>([])
  const [libraryReady, setLibraryReady] = useState('')
  const [orders, setOrders] = useState<Purchase[]>(() => {
    try {
      const raw = localStorage.getItem('rgm-orders')
      if (!raw) return []
      const parsed: unknown = JSON.parse(raw)
      return Array.isArray(parsed) ? (parsed as Purchase[]) : []
    } catch {
      return []
    }
  })
  const [videos, setVideos] = useState<Uploaded[]>(() => {
    try {
      const raw = localStorage.getItem('rgm-uploads')
      const parsed: unknown = raw ? JSON.parse(raw) : []
      const rows = Array.isArray(parsed) ? (parsed as Uploaded[]) : []
      const drop = duplicateUploadIds(rows)
      return drop.size === 0 ? rows : rows.filter((item) => !drop.has(item.id))
    } catch {
      return []
    }
  })
  const [toast, setToast] = useState<string | null>(null)
  const [account, setAccount] = useState<RgmAccount | null>(() => (signedInNow() ? loadAccount() : null))
  const buyerMail = account?.email.trim().toLowerCase() ?? ''
  const [authOpen, setAuthOpen] = useState(false)
  const [authAfter, setAuthAfter] = useState<'stay' | 'seller'>('stay')
  function openAuth(after: 'stay' | 'seller' = 'stay') {
    setAuthAfter(after)
    setAuthOpen(true)
  }
  const [sellerAsk, setSellerAsk] = useState(0)
  const [dashboardAsk, setDashboardAsk] = useState(0)
  useEffect(() => {
    if (!sessionStale()) return
    localStorage.removeItem(sessionKey)
    remoteSignOut()
    setAccount(null)
  }, [])
  useEffect(() => {
    let alive = true
    void completeGoogleSessionIfPresent().then((next) => {
      if (!alive || !next) return
      setAccount(next)
      setAuthOpen(false)
      setToast('Signed in')
    })
    return () => {
      alive = false
    }
  }, [])
  useEffect(() => {
    if (!account) return
    let serverAt = 0
    const sync = () => {
      markActive()
      if (Date.now() - serverAt < 15 * 60 * 1000) return
      serverAt = Date.now()
      void touchAccountSession().then((result) => {
        if (!result.idle) return
        localStorage.removeItem(sessionKey)
        remoteSignOut()
        setAccount(null)
      })
    }
    sync()
    const timer = window.setInterval(sync, 15 * 60 * 1000)
    window.addEventListener('focus', sync)
    return () => {
      window.clearInterval(timer)
      window.removeEventListener('focus', sync)
    }
  }, [account])
  useEffect(() => {
    rememberReferrer()
  }, [])

  useEffect(() => {
    if (!toast) return
    const timer = window.setTimeout(() => setToast(null), 2200)
    return () => window.clearTimeout(timer)
  }, [toast])

  useEffect(() => {
    if (!buyerMail) {
      setSaved([])
      setOwned([])
      setLibraryReady('')
      return
    }
    try {
      const raw = localStorage.getItem(`rgm-buyer:${buyerMail}`)
      const parsed = raw ? (JSON.parse(raw) as { saved?: unknown; owned?: unknown }) : {}
      setSaved(Array.isArray(parsed.saved) ? parsed.saved.filter((id): id is string => typeof id === 'string') : [])
      setOwned(Array.isArray(parsed.owned) ? parsed.owned.filter((id): id is string => typeof id === 'string') : [])
    } catch {
      setSaved([])
      setOwned([])
    }
    setLibraryReady(buyerMail)
  }, [buyerMail])

  useEffect(() => {
    if (!buyerMail || libraryReady !== buyerMail) return
    localStorage.setItem(`rgm-buyer:${buyerMail}`, JSON.stringify({ saved, owned }))
  }, [buyerMail, libraryReady, saved, owned])

  useEffect(() => {
    if (!buyerMail) return
    void readUserLibrary().then((rows) => {
      if (rows.length === 0) return
      setOwned((current) => {
        const extra = rows.map((row) => row.listingId).filter((id) => !current.includes(id))
        return extra.length ? [...current, ...extra] : current
      })
    })
  }, [buyerMail])

  useEffect(() => {
    localStorage.setItem('rgm-orders', JSON.stringify(orders))
  }, [orders])

  useEffect(() => {
    localStorage.setItem('rgm-uploads', JSON.stringify(videos))
  }, [videos])

  useEffect(() => {
    function sync(event: StorageEvent) {
      if (event.key === 'rgm-orders' && event.newValue) {
        try {
          const parsed: unknown = JSON.parse(event.newValue)
          if (!Array.isArray(parsed)) return
          const next = parsed as Purchase[]
          setOrders(next)
          const closed = new Set(next.filter((order) => order.refunded).map((order) => order.listingId))
          setOwned((current) => current.filter((id) => !closed.has(id)))
        } catch {
          /* keep the orders already on screen */
        }
      }
    }
    window.addEventListener('storage', sync)
    return () => window.removeEventListener('storage', sync)
  }, [])

  function showToast(text: string) {
    setToast(text)
  }

  function openTemplate(id: string) {
    const path = `/item/${encodeURIComponent(id)}`
    if (window.location.pathname !== path) window.history.pushState(null, '', path)
    setTemplateId(id)
    setTab('shop')
  }

  function openShop(name: string) {
    setTemplateId(null)
    setShopQuery(name)
    const path = `/shop/${encodeURIComponent(name)}`
    if (window.location.pathname !== path) window.history.pushState(null, '', path)
    setTab('shop')
  }

  function openItem(id: string) {
    const path = `/item/${encodeURIComponent(id)}`
    if (window.location.pathname !== path) window.history.pushState(null, '', path)
    setTemplateId(id)
  }

  function toggleSave(id: string) {
    setSaved((current) => {
      const on = !current.includes(id)
      if (buyerMail) void setListingLike(id, buyerMail, on)
      countStat([id], 'favorites', on ? 1 : -1)
      return on ? [...current, id] : current.filter((item) => item !== id)
    })
  }

  const publicLegal = legalRoute()
  if (publicLegal) return <LegalDocument page={publicLegal} />

  return (
    <div className="stage">
      <aside className="stage-brand">
        <p className="stage-kicker">RGM</p>
        <p className="stage-name">Royal Grand Market</p>
        <p className="deck">Templates with a price. Films in two lengths. A seller studio, with promotion beside it.</p>
        <div className="stage-points">
          <span>Home</span>
          <span>Affiliate</span>
          <span>Shorts</span>
          <span>Long</span>
          <span>Buy</span>
          <span>Profile</span>
        </div>
      </aside>

      <div
        className={`phone ${tab === 'shorts' ? 'is-shorts' : ''}`}
        key={`${locale.language}-${locale.currency}`}
      >
        <main className="phone-body">
          <ErrorBoundary label="Home">
          <HomeScreen
            hidden={tab !== 'home' || freeOpen}
            saved={saved}
            onToggleSave={toggleSave}
            onOpenTemplate={openTemplate}
            onShop={() => {
              setFreeOpen(false)
              setTemplateId(null)
              setShopQuery('')
              setTab('shop')
            }}
            onOpenFree={() => {
              setFreeOpen(true)
              setFreeFocus('')
              setTab('home')
              window.history.pushState({}, '', '/free')
            }}
            onOpenShop={openShop}
            onOpenSeller={() => {
              if (!account) {
                openAuth('seller')
                return
              }
              setFreeOpen(false)
              setTab('profile')
              setSellerAsk((value) => value + 1)
            }}
            onBell={() => showToast('You are all caught up')}
            signedIn={Boolean(account)}
            buyerName={account?.name ?? ''}
            buyerEmail={account?.email ?? ''}
            onNeedAccount={() => openAuth('stay')}
          />
          </ErrorBoundary>
          {freeOpen && (
          <ErrorBoundary label="Free library">
          <Suspense fallback={<ScreenWait label="Free library" />}>
          <FreeLibraryScreen
            hidden={false}
            focusSlug={freeFocus}
            signedIn={Boolean(account)}
            onNeedAccount={() => openAuth('stay')}
          />
          </Suspense>
          </ErrorBoundary>
          )}
          {seen.has('affiliate') && (
          <ErrorBoundary label="Affiliate">
          <Suspense fallback={<ScreenWait label="Affiliate" />}>
          <AffiliateScreen
            hidden={tab !== 'affiliate'}
            focusId={shared?.kind === 'affiliate' ? shared.slug : ''}
          />
          </Suspense>
          </ErrorBoundary>
          )}
          {seen.has('shorts') && (
          <ErrorBoundary label="Shorts">
          <Suspense fallback={<ScreenWait label="Shorts" />}>
          <ShortsScreen
            hidden={tab !== 'shorts'}
            uploads={videos}
            channelName={account?.name ?? ''}
            viewerEmail={account?.email ?? ''}
            onOpenTemplate={openTemplate}
            onOpenShop={openShop}
            onOpenLong={(id) => {
              setWatchId(id)
              setTab('long')
            }}
            onToast={showToast}
          />
          </Suspense>
          </ErrorBoundary>
          )}
          {seen.has('long') && (
          <ErrorBoundary label="Long">
          <Suspense fallback={<ScreenWait label="Long" />}>
          <LongScreen
            hidden={tab !== 'long'}
            uploads={videos}
            channelName={account?.name ?? ''}
            viewerEmail={account?.email ?? ''}
            channelQuery={shared?.kind === 'channel' ? shared.slug.replace(/-/g, ' ') : ''}
            watchId={watchId}
            onOpen={setWatchId}
            onBack={() => setWatchId(null)}
            onToast={showToast}
          />
          </Suspense>
          </ErrorBoundary>
          )}
          {seen.has('shop') && (
          <ErrorBoundary label="Buy">
          <Suspense fallback={<ScreenWait label="Buy" />}>
          <ShopScreen
            hidden={tab !== 'shop'}
            sellerQuery={shopQuery}
            initialCategorySlug={shared?.kind === 'category' ? shared.slug : ''}
            templateId={templateId}
            saved={saved}
            owned={owned}
            orders={orders}
            onToggleSave={toggleSave}
            onOpen={openItem}
            onBack={() => {
              if (window.location.pathname.startsWith('/item/')) window.history.replaceState(null, '', '/')
              setTemplateId(null)
            }}
            buyerName={account?.name ?? ''}
            buyerEmail={account?.email ?? ''}
            signedIn={Boolean(account)}
            onNeedAccount={() => openAuth('stay')}
            onBuy={(id) => {
              setOwned((current) => (current.includes(id) ? current : [...current, id]))
              if (!account) return
              void recordLibraryClaim({ listingId: id, title: 'RGM file', price: 0 })
              showToast('File saved to your library')
            }}
            onMarkDownload={(id) => {
              setOrders((current) => current.map((order) => (order.listingId === id && !order.refunded ? { ...order, downloaded: true } : order)))
            }}
            onRefund={(id) => {
              const order = orders.find((item) => item.listingId === id && !item.refunded)
              if (account?.referredBy && order) void reverseSale(account.referredBy, order.id)
              setOrders((current) => current.map((item) => (item.listingId === id ? { ...item, refunded: true } : item)))
              setOwned((current) => current.filter((item) => item !== id))
              showToast('Payment returned. The file is closed.')
            }}
            shopVisit={shopVisit}
          />
          </Suspense>
          </ErrorBoundary>
          )}
          {seen.has('profile') && (
          <ErrorBoundary label="Profile">
          <Suspense fallback={<ScreenWait label="Profile" />}>
          <ProfileScreen
            hidden={tab !== 'profile'}
            videos={videos}
            owned={owned.map((id) => ({ id, title: id, price: 0, image: '', tone: '#16342c' }))}
            orders={orders}
            onPublishShort={(video) => {
              setVideos((current) => (current.some((item) => item.id === video.id) ? current : [video, ...current]))
              showToast(video.kind === 'Long' ? 'Long video published' : 'Short video published')
            }}
            onRemoveVideo={(id) => {
              setVideos((current) => current.filter((item) => item.id !== id))
              dropFilmFile(id)
              void removeSharedVideo(id)
              showToast('Video deleted')
            }}
            onOpenTemplate={openTemplate}
            onClearVideos={() => setVideos([])}
            onToast={showToast}
            accountName={account?.name}
            accountEmail={account?.email}
            onWatch={() => setTab('shorts')}
            onBuy={() => {
              setTemplateId(null)
              setTab('shop')
            }}
            onNeedAccount={() => openAuth('stay')}
            sellerAsk={sellerAsk}
            dashboardAsk={dashboardAsk}
            onSellerReady={(next, meta) => {
              setAccount(next)
              setAuthOpen(false)
              setTab('profile')
              if (meta?.created) showToast('Successfully opened your account on RGM')
            }}
            onLeave={(reason) => {
              localStorage.removeItem(sessionKey)
              if (reason === 'delete') localStorage.removeItem(accountKey)
              remoteSignOut()
              setAccount(null)
              setAuthOpen(false)
            }}
          />
          </Suspense>
          </ErrorBoundary>
          )}
        </main>
        {authOpen && (
          <div className="auth-layer">
            <button type="button" className="auth-close" onClick={() => setAuthOpen(false)}>
              Close
            </button>
            <AuthGate
              onEnter={(next, meta) => {
                setAccount(next)
                setAuthOpen(false)
                if (meta?.created) {
                  showToast('Successfully opened your account on RGM')
                } else {
                  showToast('Signed in')
                }
                if (authAfter === 'seller') {
                  setTab('profile')
                  setDashboardAsk((value) => value + 1)
                }
              }}
            />
          </div>
        )}
        <TabBar
            tab={tab}
            dark={tab === 'shorts'}
            onChange={(next) => {
              setFreeOpen(false)
              setFreeFocus('')
              setTab(next)
              if (next === 'shop') {
                setTemplateId(null)
                setShopVisit((value) => value + 1)
              }
              if (next === 'long') setWatchId(null)
              if (next === 'affiliate') {
                if (!window.location.pathname.startsWith('/affiliate')) {
                  window.history.pushState(null, '', '/affiliate')
                }
              } else if (
                window.location.pathname.startsWith('/affiliate') ||
                window.location.pathname.startsWith('/free')
              ) {
                window.history.replaceState(null, '', '/')
              }
            }}
          />
        <div className="fab-stack">
          <LocalePicker />
          <UpdatesButton />
          <SupportButton name={account?.name ?? ''} email={account?.email ?? ''} />
        </div>
        <div id="rgm-overlay" />
        {toast && (
          <div className="toast" role="status">
            {toast}
          </div>
        )}
      </div>
    </div>
  )
}

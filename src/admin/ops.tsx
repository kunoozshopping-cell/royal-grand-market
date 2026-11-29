import { useEffect, useRef, useState } from 'react'
import { PRODUCTION_ORIGIN } from '../siteUrl'
import { dropFilmFile, frameFromVideo, saveFilmFile } from '../filmStore'
import { pageOf, PageBar, usePage } from '../listPage'
import { OfficialMark } from '../components/FilmClip'
import { adLabel, confirmAdPayment, reviewAd, splitPayout, type Campaign, type Sponsorship } from '../components/CreatorStudio'
import { useLive, type FeedRank } from '../control'
import { ensureSupabase } from '../supabaseClient'
import { publishSharedVideo, uploadPrivateFile, uploadPublicFile } from '../mediaSync'
import { formatThumbKb, reuploadOptimizedThumbnail, uploadOptimizedThumbnail } from '../imageOptimize'
import { listingTwinKey } from '../listingTwin'
import { recordListingRedirects } from '../listingRedirects'
import { publishSellerListing, sellerListingsKey, unlistSellerListing, type SellerFileListing } from '../sellerFiles'
import { listingIndexUrls, notifyIndexNow } from './notifyIndexNow'
import { emptyListingLikes, listingLikesKey } from '../buyerMarket'
import { formatListingStat, mergeFavoriteCounts, useListingStats, type StatTotals } from '../templateStats'
import { formatDownloadTime, useDownloadLog } from '../downloadLog'
import { catalogGroups, isFacelessProductType, marketLabel, subsForMarket } from '../catalogTaxonomy'
import { isDemoVideoUrl, isDeliverableLink } from '../demoPlayer'
import { COPYRIGHT_BLOCK_MESSAGE, logCopyrightFlag, scanCopyrightText } from '../copyrightScan'
import { CopyrightWarning } from '../components/CopyrightWarning'
import { postSellerLetter, sendUserNotice, type SellerLetter } from '../sellerMail'
import type { Purchase } from '../paypal'
import { listingDescription, listingTitle, seoText } from '../seo'
import {
  closedSellerNames,
  ensureOfficialShop,
  netSales,
  officialAssetToSeller,
  officialName,
  parseAssets,
  parseListingTags,
  pngFile,
  saleBook,
  saleCutPercent,
  salesKey,
  sellerHealth,
  starterSales,
  type AbuseReport,
  type ChannelRecord,
  type CopyrightMark,
  type OfficialAsset,
  type OfficialFilm,
  type BlueBadge,
  type ShopRecord,
  type SupportThread,
  type VideoCase,
} from '../governance'

function pct(value: number) {
  return `${Math.round(value * 100)}%`
}

/** Display-only Google result preview for the official listing form. */
function GooglePreviewBox({
  title,
  description,
  price,
  category,
  listingId,
  tags = '',
  coverHttps = false,
  demoHttps = false,
  peers = [],
}: {
  title: string
  description: string
  price: number
  category: string
  listingId?: string
  tags?: string
  coverHttps?: boolean
  demoHttps?: boolean
  peers?: { id: string; title: string }[]
}) {
  const input = {
    id: listingId || 'new',
    title: title.trim() || 'Product title',
    price: Number.isFinite(price) ? price : 0,
    seller: officialName,
    category,
    blurb: description,
    description,
  }
  const pageTitle = listingTitle(input)
  const meta = listingDescription(input)
  const titleLen = seoText(title).length
  const descLen = seoText(description).length
  const pathId = listingId || '(id after publish)'
  const titleKey = seoText(title).toLowerCase()
  const warnings: string[] = []
  if (/\b(royal grand market|rgm)\b/i.test(title)) warnings.push('Brand is added automatically')
  const dup = peers.find((row) => {
    if (listingId && row.id === listingId) return false
    const other = seoText(row.title).toLowerCase()
    if (!titleKey || !other) return false
    return other === titleKey || other.includes(titleKey) || titleKey.includes(other)
  })
  if (dup) warnings.push(`Possible duplicate of ${dup.title} (${dup.id})`)
  if (!seoText(tags)) warnings.push('Add 5–8 English tags')
  if (!coverHttps) warnings.push('Add a cover photo (1200×900, 4:3)')
  if (/faceless|b-roll|b roll|video/i.test(category) && !demoHttps) {
    warnings.push('Add a watermarked demo for Google Video')
  }
  return (
    <div className="google-preview" aria-live="polite">
      <p className="google-preview-label">Google preview</p>
      <p className="google-preview-title">{pageTitle}</p>
      <p className="google-preview-url">royalgrandmarket.com/item/{pathId}</p>
      <p className="google-preview-desc">{meta}</p>
      <p className="google-preview-counts">
        <span className={titleLen > 60 ? 'over' : ''}>title {titleLen}/60</span>
        <span className={descLen > 155 ? 'over' : ''}>description {descLen}/155</span>
      </p>
      {warnings.length > 0 && (
        <ul className="google-preview-warn">
          {warnings.map((note) => (
            <li key={note}>{note}</li>
          ))}
        </ul>
      )}
    </div>
  )
}

function TagKeywordsField({
  value,
  onChange,
  hint = 'cozy, desk, coffee, faceless, b-roll',
}: {
  value: string
  onChange: (next: string) => void
  hint?: string
}) {
  const parsed = parseListingTags(value)
  return (
    <label className="field tag-keywords">
      <span>Tags / keywords</span>
      <input
        value={value}
        onChange={(event) => onChange(event.target.value)}
        placeholder={hint}
        autoComplete="off"
        spellCheck={false}
      />
      {parsed.length > 0 ? (
        <span className="tag-preview">{parsed.map((tag) => `#${tag}`).join(' ')}</span>
      ) : (
        <span className="lede">Type keywords under Short description. Comma or space. No brand names.</span>
      )}
    </label>
  )
}

function LiveSuccess({ text }: { text: string }) {
  const box = useRef<HTMLDivElement>(null)
  useEffect(() => {
    box.current?.scrollIntoView({ behavior: 'smooth', block: 'center' })
  }, [text])
  return (
    <div ref={box} className="desk-success" role="status">
      <strong>SUCCESS</strong>
      <p>{text}</p>
      <p>Buyers can open Buy, watch the demo, and download the file.</p>
      <a className="btn ok" href="/" target="_blank" rel="noreferrer">
        Open Buy
      </a>
    </div>
  )
}

export function ShopDesk({
  shops,
  holds,
  orders,
  onShops,
  onHolds,
}: {
  shops: ShopRecord[]
  holds: string[]
  orders: Purchase[]
  onShops: (shops: ShopRecord[]) => void
  onHolds: (holds: string[]) => void
}) {
  const [reasons, setReasons] = useState<Record<string, string>>({})
  const sales = useLive(salesKey, starterSales)
  const book = saleBook(orders, sales)
  const pending = shops.filter((shop) => shop.status === 'pending')
  const rest = shops.filter((shop) => shop.status !== 'pending')

  function commit(shop: ShopRecord, status: ShopRecord['status']) {
    const reason = (reasons[shop.id] ?? shop.reason).trim()
    const at = new Date().toISOString()
    onShops(
      shops.map((item) =>
        item.id === shop.id
          ? { ...item, status, reason, log: [...item.log, { at, action: status, reason }] }
          : item,
      ),
    )
    const closed = status === 'blocked' || status === 'rejected'
    if (closed && !holds.some((name) => name.toLowerCase() === shop.name.toLowerCase())) onHolds([...holds, shop.name])
    if (status === 'approved') onHolds(holds.filter((name) => name.toLowerCase() !== shop.name.toLowerCase()))
  }

  return (
    <>
      <header className="head">
        <h2>Shops</h2>
        <p>Approve a new shop, or block it with a reason. A blocked or rejected shop leaves the shelf. Health uses disputes, finished orders, and file ratings.</p>
      </header>
      <h3 className="group-label">Pending applications</h3>
      {pending.length === 0 ? <p className="empty">No shops are waiting.</p> : <div className="stack">{pending.map((shop) => row(shop))}</div>}
      <h3 className="group-label">All shops</h3>
      <div className="stack">{rest.map((shop) => row(shop))}</div>
    </>
  )

  function row(shop: ShopRecord) {
    const health = sellerHealth(shop.name, book)
    return (
      <article key={shop.id} className={`card plain ${shop.status === 'blocked' || shop.status === 'rejected' || shop.status === 'flagged' ? 'dim' : ''}`}>
        <div>
          <strong>
            {shop.name} {shop.verified ? <i className="tick">✓</i> : null}
          </strong>
          <span>
            {shop.ipCountry
              ? shop.country && shop.ipCountry !== shop.country
                ? `This person's real country is ${shop.ipCountry}, not ${shop.country}.`
                : `This person's real country is ${shop.ipCountry}.`
              : 'Real country has not been read for this person yet.'}
          </span>
          <span>
            {shop.owner} · selected {shop.country || 'none'} · {shop.status}
            {shop.reason ? ` · ${shop.reason}` : ''}
          </span>
          <span>
            Health {health.score} · disputes {pct(health.dispute)} · completion {pct(health.completion)} · file quality {pct(health.quality)} · {health.files} files · {health.orders} orders
            {shop.graceUntil ? ` · ${timeLeft(shop.graceUntil)}` : ''}
          </span>
          {shop.log.length > 0 && <span>Last log · {shop.log[shop.log.length - 1].action} {shop.log[shop.log.length - 1].reason}</span>}
        </div>
        <label className="field slim">
          <span>Reason</span>
          <input
            value={reasons[shop.id] ?? shop.reason}
            onChange={(event) => setReasons((current) => ({ ...current, [shop.id]: event.target.value }))}
            placeholder="Why this decision"
          />
        </label>
        <div className="banner-actions">
          <button type="button" className="btn" onClick={() => commit(shop, 'approved')}>Approve</button>
          <button type="button" className="btn ghost" onClick={() => commit(shop, 'rejected')}>Reject</button>
          <button type="button" className="btn ghost" onClick={() => commit(shop, shop.status === 'blocked' ? 'approved' : 'blocked')}>
            {shop.status === 'blocked' ? 'Unblock account' : 'Block account'}
          </button>
          <button
            type="button"
            className={`btn ${shop.verified ? '' : 'ghost'}`}
            onClick={() => onShops(shops.map((item) => (item.id === shop.id ? { ...item, verified: !item.verified } : item)))}
          >
            {shop.verified ? 'Revoke blue tick' : 'Grant blue tick'}
          </button>
        </div>
      </article>
    )
  }
}

export function ChannelDesk({
  channels,
  onChange,
}: {
  channels: ChannelRecord[]
  onChange: (channels: ChannelRecord[]) => void
}) {
  const [reasons, setReasons] = useState<Record<string, string>>({})

  function commit(channel: ChannelRecord, status: ChannelRecord['status']) {
    const reason = (reasons[channel.id] ?? channel.reason).trim()
    onChange(channels.map((item) => (item.id === channel.id ? { ...item, status, reason } : item)))
  }

  return (
    <>
      <header className="head">
        <h2>Channels</h2>
        <p>A channel that is not approved leaves Shorts and Long. Blue tick is the verified mark on that name.</p>
      </header>
      <div className="stack">
        {channels.map((channel) => (
          <article key={channel.id} className={`card plain ${channel.status === 'approved' ? '' : 'dim'}`}>
            <div>
              <strong>
                {channel.name} {channel.verified ? <i className="tick">✓</i> : null}
              </strong>
              <span>
                {channel.kind} · {channel.status}
                {channel.reason ? ` · ${channel.reason}` : ''}
              </span>
            </div>
            <label className="field slim">
              <span>Reason</span>
              <input
                value={reasons[channel.id] ?? channel.reason}
                onChange={(event) => setReasons((current) => ({ ...current, [channel.id]: event.target.value }))}
              />
            </label>
            <div className="banner-actions">
              <button type="button" className="btn" onClick={() => commit(channel, 'approved')}>Approve</button>
              <button type="button" className="btn ghost" onClick={() => commit(channel, 'suspended')}>Suspend</button>
              <button type="button" className="btn ghost" onClick={() => commit(channel, channel.status === 'blocked' ? 'approved' : 'blocked')}>
                {channel.status === 'blocked' ? 'Unblock' : 'Block'}
              </button>
              <button
                type="button"
                className={`btn ${channel.verified ? '' : 'ghost'}`}
                onClick={() => onChange(channels.map((item) => (item.id === channel.id ? { ...item, verified: !item.verified } : item)))}
              >
                {channel.verified ? 'Revoke blue tick' : 'Grant blue tick'}
              </button>
            </div>
          </article>
        ))}
      </div>
    </>
  )
}

function usd(amount: number) {
  return `$${amount.toFixed(2)}`
}

function timeLeft(iso: string) {
  const day = new Date(iso).toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' })
  return Date.parse(iso) < Date.now() ? `Time ended ${day}` : `Time until ${day}`
}

type AccountStatus = 'live' | 'blocked' | 'pending' | 'suspended'

type AccountView = {
  key: string
  name: string
  role: 'Seller' | 'User'
  detail: string
  status: AccountStatus
  health: number
  sales: number
  cut: number
  graceUntil?: string
  shopId?: string
  channelId?: string
}

function shopStanding(status: ShopRecord['status']): AccountStatus {
  if (status === 'approved') return 'live'
  if (status === 'blocked' || status === 'rejected' || status === 'flagged') return 'blocked'
  return 'pending'
}

function channelStanding(status: ChannelRecord['status']): AccountStatus {
  if (status === 'approved') return 'live'
  if (status === 'blocked') return 'blocked'
  if (status === 'suspended') return 'suspended'
  return 'pending'
}

export function AccountsDesk({
  shops,
  channels,
  orders,
  ads,
  holds,
  onShops,
  onChannels,
  onHolds,
}: {
  shops: ShopRecord[]
  channels: ChannelRecord[]
  orders: Purchase[]
  ads: Campaign[]
  holds: string[]
  onShops: (shops: ShopRecord[]) => void
  onChannels: (channels: ChannelRecord[]) => void
  onHolds: (holds: string[]) => void
}) {
  const sales = useLive(salesKey, starterSales)
  const book = saleBook(orders, sales)
  const [query, setQuery] = useState('')
  const [filter, setFilter] = useState<'all' | 'sellers' | 'users' | 'live' | 'blocked' | 'health'>('all')
  const [days, setDays] = useState<Record<string, string>>({})
  const shopNames = new Set(shops.map((shop) => shop.name.toLowerCase()))
  const cutRate = saleCutPercent / 100

  const rows: AccountView[] = [
    ...shops.map((shop) => {
      const health = sellerHealth(shop.name, book)
      const taken = netSales(shop.name, book)
      const channel = channels.find((item) => item.name.toLowerCase() === shop.name.toLowerCase())
      return {
        key: shop.id,
        name: shop.name,
        role: 'Seller' as const,
        detail: `${shop.owner} · ${shop.country}`,
        status: shopStanding(shop.status),
        health: health.score,
        sales: taken,
        cut: taken * cutRate,
        graceUntil: shop.graceUntil ?? channel?.graceUntil,
        shopId: shop.id,
        channelId: channel?.id,
      }
    }),
    ...channels
      .filter((channel) => !shopNames.has(channel.name.toLowerCase()))
      .map((channel) => {
        const health = sellerHealth(channel.name, book)
        const taken = netSales(channel.name, book)
        return {
          key: channel.id,
          name: channel.name,
          role: 'User' as const,
          detail: channel.kind,
          status: channelStanding(channel.status),
          health: health.score,
          sales: taken,
          cut: taken * cutRate,
          graceUntil: channel.graceUntil,
          channelId: channel.id,
        }
      }),
  ]

  const salesCut = book.filter((line) => !line.refunded).reduce((sum, line) => sum + line.amount, 0) * cutRate
  const adsRevenue = ads.filter((ad) => ad.paid).reduce((sum, ad) => sum + ad.budget, 0)
  const liveCount = rows.filter((row) => row.status === 'live').length
  const blockedCount = rows.filter((row) => row.status === 'blocked').length
  const healthCount = rows.filter((row) => row.health <= 30).length
  const needle = query.trim().toLowerCase()
  const visible = rows.filter((row) => {
    if (needle && !`${row.name} ${row.detail} ${row.role}`.toLowerCase().includes(needle)) return false
    if (filter === 'sellers') return row.role === 'Seller'
    if (filter === 'users') return row.role === 'User'
    if (filter === 'live') return row.status === 'live'
    if (filter === 'blocked') return row.status === 'blocked'
    if (filter === 'health') return row.health <= 30
    return true
  })

  function patchShop(id: string, status: ShopRecord['status'], reason: string, graceUntil?: string) {
    const at = new Date().toISOString()
    onShops(
      shops.map((item) =>
        item.id === id
          ? {
              ...item,
              status,
              reason,
              graceUntil,
              log: [...item.log, { at, action: status, reason }],
            }
          : item,
      ),
    )
  }

  function patchChannel(id: string, status: ChannelRecord['status'], reason: string, graceUntil?: string) {
    onChannels(channels.map((item) => (item.id === id ? { ...item, status, reason, graceUntil } : item)))
  }

  function blockAccount(row: AccountView) {
    const reason = 'Health 30'
    if (row.shopId) {
      patchShop(row.shopId, 'blocked', reason, undefined)
      if (!holds.some((name) => name.toLowerCase() === row.name.toLowerCase())) onHolds([...holds, row.name])
    }
    if (row.channelId) patchChannel(row.channelId, 'blocked', reason, undefined)
  }

  function unblockAccount(row: AccountView) {
    if (row.shopId) patchShop(row.shopId, 'approved', '', undefined)
    if (row.channelId) patchChannel(row.channelId, 'approved', '', undefined)
    onHolds(holds.filter((name) => name.toLowerCase() !== row.name.toLowerCase()))
  }

  function giveTime(row: AccountView) {
    const span = Math.min(90, Math.max(1, Number(days[row.key] || 7) || 7))
    const until = new Date(Date.now() + span * 24 * 60 * 60 * 1000).toISOString()
    const reason = `Time given · ${span} days`
    if (row.shopId) {
      const shop = shops.find((item) => item.id === row.shopId)
      patchShop(row.shopId, shop?.status === 'blocked' ? 'blocked' : shop?.status ?? 'approved', reason, until)
    }
    if (row.channelId) {
      const channel = channels.find((item) => item.id === row.channelId)
      const status = channel?.status === 'suspended' ? 'approved' : channel?.status ?? 'approved'
      patchChannel(row.channelId, status, reason, until)
    }
  }

  return (
    <>
      <header className="head">
        <h2>All users</h2>
        <p>
          Every user account and every seller account. Health 30 or below can be blocked, or given time before a block. RGM keeps {saleCutPercent}% of each seller sale. Ads revenue is campaign money after payment is confirmed.
        </p>
      </header>
      <div className="stats">
        <article>
          <span>Live accounts</span>
          <strong>{liveCount}</strong>
        </article>
        <article>
          <span>Blocked accounts</span>
          <strong>{blockedCount}</strong>
        </article>
        <article>
          <span>Health 30</span>
          <strong>{healthCount}</strong>
        </article>
        <article>
          <span>RGM revenue</span>
          <strong>{usd(salesCut + adsRevenue)}</strong>
        </article>
        <article>
          <span>Ads revenue</span>
          <strong>{usd(adsRevenue)}</strong>
        </article>
        <article>
          <span>{saleCutPercent}% of seller sales</span>
          <strong>{usd(salesCut)}</strong>
        </article>
      </div>
      <label className="field search">
        <span>Search accounts</span>
        <input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Name or country" />
      </label>
      <div className="choice-row">
        {(
          [
            ['all', 'All'],
            ['sellers', 'Sellers'],
            ['users', 'Users'],
            ['live', 'Live'],
            ['blocked', 'Blocked'],
            ['health', 'Health 30'],
          ] as const
        ).map(([id, label]) => (
          <button key={id} type="button" className={filter === id ? 'on' : ''} onClick={() => setFilter(id)}>
            {label}
          </button>
        ))}
      </div>
      <div className="stack">
        {visible.map((row) => {
          const low = row.health <= 30
          return (
            <article key={row.key} className={`card plain ${row.status === 'blocked' ? 'dim' : ''} ${low ? 'risk' : ''}`}>
              <div>
                <strong>
                  {row.name} · {row.role}
                </strong>
                <span>
                  {row.detail} · {row.status}
                  {row.graceUntil ? ` · ${timeLeft(row.graceUntil)}` : ''}
                </span>
                <span>
                  Health {row.health} · Sales {usd(row.sales)} · RGM {saleCutPercent}% {usd(row.cut)}
                </span>
              </div>
              {low && (
                <label className="field slim">
                  <span>Days</span>
                  <input
                    inputMode="numeric"
                    value={days[row.key] ?? '7'}
                    onChange={(event) => setDays((current) => ({ ...current, [row.key]: event.target.value }))}
                  />
                </label>
              )}
              {low && (
                <div className="banner-actions">
                  {row.status === 'blocked' ? (
                    <button type="button" className="btn" onClick={() => unblockAccount(row)}>
                      Unblock
                    </button>
                  ) : (
                    <button type="button" className="btn" onClick={() => blockAccount(row)}>
                      Block
                    </button>
                  )}
                  <button type="button" className="btn ghost" onClick={() => giveTime(row)}>
                    Give time
                  </button>
                </div>
              )}
            </article>
          )
        })}
      </div>
    </>
  )
}

function ListingActivityCards() {
  const likeRows = useLive(listingLikesKey, emptyListingLikes)
  const likes = Array.isArray(likeRows) ? likeRows : []
  const { totals: rawTotals, byId, note } = useListingStats(undefined, true)
  const merged = mergeFavoriteCounts(byId, likes)
  const totals = Object.values(merged).reduce(
    (sum, row) => ({
      views: sum.views + row.views,
      impressions: sum.impressions + row.impressions,
      downloads: sum.downloads + row.downloads,
      favorites: sum.favorites + row.favorites,
    }),
    { views: 0, impressions: 0, downloads: 0, favorites: 0 },
  )
  const shown = rawTotals ? totals : null
  return (
    <>
      <div className="stats four" style={{ marginTop: 8 }}>
        {[
          ['Views', shown?.views],
          ['Impressions', shown?.impressions],
          ['Favorites', shown?.favorites],
          ['Downloads', shown?.downloads],
        ].map(([label, value]) => (
          <article key={label}>
            <span>{label}</span>
            <strong>{typeof value === 'number' ? value.toLocaleString() : '—'}</strong>
          </article>
        ))}
      </div>
      <p className="lede">
        {note || 'Real counts from the live shop. A view is a product open. An impression is a card that stayed on screen. Favorites are hearts. Downloads are completed files.'}
      </p>
      <DownloadLogCards limit={8} />
    </>
  )
}

function DownloadLogCards({ limit }: { limit?: number }) {
  const { rows, note } = useDownloadLog(true)
  const shown = limit ? rows.slice(0, limit) : rows
  return (
    <>
      <h3 className="group-label">Buyer downloads</h3>
      <p className="lede">
        {note || 'Every buyer who downloaded a file, with the email on their RGM account.'}
      </p>
      {shown.length === 0 ? (
        <p className="empty">No downloads yet. When a signed-in buyer saves a file, the email lands here.</p>
      ) : (
        <div className="stack">
          {shown.map((row, index) => (
            <article key={`${row.listingId}-${row.buyerEmail}-${index}`} className="card plain">
              <div>
                <strong>{row.buyerEmail || 'Signed-in buyer'}</strong>
                <span>
                  {row.title} · {row.seller}
                  {row.at ? ` · ${formatDownloadTime(row.at)}` : ''}
                </span>
              </div>
              <em>{row.downloadCount > 1 ? `${row.downloadCount}×` : '1×'}</em>
            </article>
          ))}
        </div>
      )}
    </>
  )
}

export function DownloadLogDesk() {
  return (
    <>
      <header className="head">
        <h2>Downloads</h2>
        <p>Real buyer emails for every template or faceless file that left the shop. The list refreshes every 15 seconds.</p>
      </header>
      <DownloadLogCards />
    </>
  )
}

export function DashboardDesk({
  orders,
  ads,
  deals,
  payouts,
  payoutFeePercent,
  copyrightWaiting = 0,
  copyrightStruck = 0,
  onOpenCopyright,
  reports = [],
  onOpenReports,
}: {
  orders: Purchase[]
  ads: Campaign[]
  deals: Sponsorship[]
  payouts: { amount: number; status: string }[]
  payoutFeePercent: number
  copyrightWaiting?: number
  copyrightStruck?: number
  onOpenCopyright?: () => void
  reports?: AbuseReport[]
  onOpenReports?: () => void
}) {
  const sales = useLive(salesKey, starterSales)
  const book = saleBook(orders, sales)
  const salesCut = book.filter((line) => !line.refunded).reduce((sum, line) => sum + line.amount, 0) * (saleCutPercent / 100)
  const adsRevenue = ads.filter((ad) => ad.paid).reduce((sum, ad) => sum + ad.budget, 0)
  const brandFee = deals.filter((deal) => deal.escrow === 'Paid').reduce((sum, deal) => sum + splitPayout(deal.budget).fee, 0)
  const payoutFee = payouts
    .filter((item) => item.status === 'Payout completed')
    .reduce((sum, item) => sum + Math.round(item.amount * (payoutFeePercent / 100) * 100) / 100, 0)
  const total = salesCut + adsRevenue + brandFee + payoutFee
  const lines = [
    { label: 'Seller sales', note: `${saleCutPercent}% of every completed seller sale`, amount: salesCut },
    { label: 'Ads', note: 'Campaign money after payment is confirmed', amount: adsRevenue },
    { label: 'Brand deals', note: 'RGM commission on deals marked paid', amount: brandFee },
    { label: 'Payout fees', note: `${payoutFeePercent}% kept on completed withdrawals`, amount: payoutFee },
  ]

  const openFileReports = reports.filter((item) => item.status === 'open')

  return (
    <>
      <header className="head">
        <h2>Dashboard</h2>
        <p>All RGM profit in one place. Refunded sales are left out. An ad counts after payment is confirmed.</p>
      </header>
      <h3 className="group-label">Reported files</h3>
      {openFileReports.length === 0 ? (
        <p className="lede">No open reports. Flags from templates and faceless videos land here.</p>
      ) : (
        <div className="stack">
          {openFileReports.slice(0, 8).map((report) => (
            <article key={report.id} className="card plain">
              <div>
                <strong>{report.target}</strong>
                <span>
                  {report.kind} · {report.reason}
                  {report.fromEmail ? ` · ${report.fromEmail}` : ''}
                  {' · '}
                  {new Date(report.createdAt).toLocaleString()}
                </span>
              </div>
            </article>
          ))}
        </div>
      )}
      {onOpenReports && (
        <button type="button" className="btn" style={{ margin: '12px 0 22px' }} onClick={onOpenReports}>
          Open Reports
        </button>
      )}
      <h3 className="group-label">Templates and faceless videos</h3>
      <ListingActivityCards />
      {(copyrightWaiting > 0 || copyrightStruck > 0) && (
        <article className={`card plain ${copyrightWaiting > 0 ? 'risk' : ''}`} style={{ marginTop: 18 }}>
          <div>
            <strong>
              {copyrightWaiting > 0
                ? `Copyright alert · ${copyrightWaiting} file${copyrightWaiting === 1 ? '' : 's'} waiting`
                : `Copyright · ${copyrightStruck} removed from live`}
            </strong>
            <span>
              {copyrightWaiting > 0
                ? 'Open Copyright, check the file, then Clear or mark Copyright. A copyright mark takes the file off RGM and warns the seller.'
                : 'Marked copyright files stay off Buy, Shorts, and Long so the domain stays safer.'}
            </span>
          </div>
          {onOpenCopyright && (
            <button type="button" className="btn" onClick={onOpenCopyright}>
              Open Copyright
            </button>
          )}
        </article>
      )}
      <article className="profit-total">
        <span>All profit</span>
        <strong>{usd(total)}</strong>
      </article>
      <div className="stack">
        {lines.map((line) => (
          <article key={line.label} className="card plain profit-line">
            <div>
              <strong>{line.label}</strong>
              <span>{line.note}</span>
            </div>
            <strong>{usd(line.amount)}</strong>
          </article>
        ))}
      </div>
    </>
  )
}

export function VideoDesk({
  videos,
  copyrightIds,
  onChange,
}: {
  videos: VideoCase[]
  copyrightIds: string[]
  onChange: (videos: VideoCase[]) => void
}) {
  const [filter, setFilter] = useState<'all' | VideoCase['status']>('all')
  const blocked = new Set(copyrightIds)
  const rows = videos.filter((video) => filter === 'all' || video.status === filter)
  return (
    <>
      <header className="head">
        <h2>Videos</h2>
        <p>Approve a draft to put it on the feed. A copyright video cannot be approved. Remove takes a film off Shorts or Long.</p>
      </header>
      <div className="choice-row">
        {(['all', 'draft', 'live', 'removed'] as const).map((item) => (
          <button key={item} type="button" className={filter === item ? 'on' : ''} onClick={() => setFilter(item)}>
            {item}
          </button>
        ))}
      </div>
      <div className="stack">
        {rows.map((video) => {
          const copyright = blocked.has(video.id)
          return (
            <article key={video.id} className={`card plain ${video.status === 'removed' || copyright ? 'dim' : ''}`}>
              <div>
                <strong>{video.title}</strong>
                <span>
                  {video.channel} · {video.kind} · {copyright ? 'copyright' : video.status}
                </span>
                <span>
                  {video.views.toLocaleString()} views · {video.watchHours.toLocaleString()} watch hours · {video.comments} comments · {video.reports} reports
                </span>
              </div>
              <div className="banner-actions">
                <button
                  type="button"
                  className="btn"
                  disabled={copyright}
                  onClick={() => {
                    if (copyright) return
                    onChange(videos.map((item) => (item.id === video.id ? { ...item, status: 'live' } : item)))
                  }}
                >
                  {copyright ? 'Copyright · not approved' : 'Approve'}
                </button>
                <button type="button" className="btn ghost" onClick={() => onChange(videos.map((item) => (item.id === video.id ? { ...item, status: 'removed' } : item)))}>
                  Force delete
                </button>
              </div>
            </article>
          )
        })}
      </div>
    </>
  )
}

export function SellerNotesDesk({
  shops,
  letters,
}: {
  shops: ShopRecord[]
  letters: SellerLetter[]
}) {
  const [shopId, setShopId] = useState(shops[0]?.id ?? '')
  const [text, setText] = useState('')
  const [note, setNote] = useState('')
  const shop = shops.find((item) => item.id === shopId) ?? shops[0]
  const mine = letters.filter((item) => shop && item.shop.trim().toLowerCase() === shop.name.trim().toLowerCase())
  async function send(kind: 'note' | 'tip') {
    if (!shop || !text.trim()) return
    setNote('')
    await postSellerLetter({
      shop: shop.name,
      email: shop.email ?? '',
      kind,
      title: kind === 'tip' ? 'A tip for your shop' : 'A note from RGM',
      text: text.trim(),
    })
    setText('')
    setNote(shop.email ? 'Saved in the seller shop. The email leaves when the mail key is connected.' : 'Saved in the seller shop. This shop has no email yet.')
  }
  return (
    <>
      <header className="head">
        <h2>Seller notes</h2>
        <p>Write to any seller, or leave a tip. The note opens in that seller’s shop. The first sale sends its own letter.</p>
      </header>
      {shops.length === 0 ? (
        <p className="empty">No shops yet.</p>
      ) : (
        <>
          <label className="field search">
            <span>Seller shop</span>
            <select value={shop?.id ?? ''} onChange={(event) => setShopId(event.target.value)}>
              {shops.map((item) => (
                <option key={item.id} value={item.id}>
                  {item.name}
                  {item.email ? ` · ${item.email}` : ''}
                </option>
              ))}
            </select>
          </label>
          <label className="field">
            <span>Message</span>
            <textarea value={text} onChange={(event) => setText(event.target.value)} rows={5} placeholder="A clear tip, or a note just for this seller." />
          </label>
          <div className="choice-row">
            <button type="button" className="btn" onClick={() => void send('note')}>
              Send message
            </button>
            <button type="button" className="btn ghost" onClick={() => void send('tip')}>
              Send tip
            </button>
          </div>
          {note && <p className="lede">{note}</p>}
          <div className="stack">
            {mine.map((letter) => (
              <article key={letter.id} className="card plain">
                <div>
                  <strong>{letter.title}</strong>
                  <span>
                    {letter.kind} · {letter.email || 'No email on the shop'}
                  </span>
                  <span>{letter.text}</span>
                </div>
              </article>
            ))}
          </div>
        </>
      )}
    </>
  )
}

export function CopyrightDesk({
  rows,
  onChange,
}: {
  rows: CopyrightMark[]
  onChange: (rows: CopyrightMark[]) => void
}) {
  const [filter, setFilter] = useState<'all' | CopyrightMark['kind'] | 'review' | 'copyright'>('all')
  const waiting = rows.filter((row) => row.status === 'review').length
  const struck = rows.filter((row) => row.status === 'copyright').length
  const shown = rows.filter((row) => {
    if (filter === 'all') return true
    if (filter === 'copyright' || filter === 'review') return row.status === filter
    return row.kind === filter
  })
  function mark(id: string, status: CopyrightMark['status']) {
    onChange(rows.map((row) => (row.id === id ? { ...row, status } : row)))
  }
  return (
    <>
      <header className="head">
        <h2>Copyright</h2>
        <p>
          The system fingerprints each upload. If the same file already has a copyright strike, it is flagged and taken off live automatically. Duplicate fingerprints also show a system flag here. Mark Copyright to remove a file and warn the seller. Clear keeps it live.
        </p>
      </header>
      {(waiting > 0 || struck > 0) && (
        <article className={`card plain ${waiting > 0 ? 'risk' : ''}`} style={{ marginTop: 18 }}>
          <div>
            <strong>{waiting > 0 ? `${waiting} waiting for review` : 'No files waiting'}</strong>
            <span>
              {struck > 0
                ? `${struck} marked copyright and taken off the live shop. Check new uploads so the RGM domain stays safe.`
                : 'Check new uploads so a copyright file does not stay live.'}
            </span>
          </div>
        </article>
      )}
      <div className="choice-row">
        {(['all', 'review', 'video', 'template', 'copyright'] as const).map((item) => (
          <button key={item} type="button" className={filter === item ? 'on' : ''} onClick={() => setFilter(item)}>
            {item}
          </button>
        ))}
      </div>
      <div className="stack">
        {shown.length === 0 && <p className="empty">No files in this list yet. A seller upload appears here at the moment it is sent.</p>}
        {shown.map((row) => (
          <article key={row.id} className={`card plain ${row.status === 'copyright' || row.signal === 'duplicate' || row.signal === 'match' ? 'risk' : ''}`}>
            <div>
              <strong>{row.title}</strong>
              <span>
                {row.owner} · {row.kind} · {row.status}
                {row.signal === 'match' || row.signal === 'duplicate' ? ' · system flag' : ''}
              </span>
              {row.flagNote && <span>{row.flagNote}</span>}
              {row.url && (
                <a href={row.url} target="_blank" rel="noreferrer">
                  Open the file
                </a>
              )}
            </div>
            <div className="banner-actions">
              <button type="button" className="btn ghost" onClick={() => mark(row.id, 'clear')}>
                Clear
              </button>
              <button type="button" className="btn" onClick={() => mark(row.id, 'copyright')}>
                Copyright
              </button>
            </div>
          </article>
        ))}
      </div>
    </>
  )
}

export function FeedDesk({
  rows,
  rank,
  sellingOpen,
  onRank,
  onSelling,
  onTick,
}: {
  rows: { id: string; pin: string; title: string; channel: string; kind: string; ticked?: boolean; extraPins?: string[] }[]
  rank: FeedRank
  sellingOpen: boolean
  onRank: (rank: FeedRank) => void
  onSelling: (open: boolean) => void
  onTick: (name: string, on: boolean) => void
}) {
  const [pinId, setPinId] = useState('')
  const [filter, setFilter] = useState('All')
  const trending = Array.isArray(rank.trending) ? rank.trending : []
  const filters = ['All', 'Shop', 'Template', 'Brand website', 'Brand video', 'Brand deal', 'Short', 'Long']
  function pin(keys: string[]) {
    const clean = keys.map((item) => item.trim()).filter(Boolean)
    if (clean.length === 0) return
    onRank({ ...rank, trending: [...clean, ...trending.filter((item) => !clean.includes(item))] })
    setPinId('')
  }
  function unpin(keys: string[]) {
    const drop = new Set(keys)
    onRank({ ...rank, trending: trending.filter((item) => !drop.has(item)) })
  }
  const shown = rows.filter((row) => filter === 'All' || row.kind === filter)
  return (
    <>
      <header className="head">
        <h2>For You</h2>
        <p>Put a seller shop, template, brand website, brand video, or brand deal on For You. Give a seller the blue tick from the same row. Selling off still blocks new listings and uploads.</p>
      </header>
      <article className="card plain">
        <div>
          <strong>{sellingOpen ? 'Selling is on' : 'Selling is off'}</strong>
          <span>Off means nobody can list a template or upload a video.</span>
        </div>
        <button type="button" className="btn" onClick={() => onSelling(!sellingOpen)}>
          {sellingOpen ? 'Turn selling off' : 'Turn selling on'}
        </button>
      </article>
      <div className="choice-row">
        <button type="button" className={rank.adsOnTop !== false ? 'on' : ''} onClick={() => onRank({ ...rank, adsOnTop: rank.adsOnTop === false })}>
          Ads on top
        </button>
        <button type="button" className={rank.officialFirst !== false ? 'on' : ''} onClick={() => onRank({ ...rank, officialFirst: rank.officialFirst === false })}>
          RGM Official first
        </button>
      </div>
      <div className="choice-row">
        {filters.map((item) => (
          <button key={item} type="button" className={filter === item ? 'on' : ''} onClick={() => setFilter(item)}>
            {item}
          </button>
        ))}
      </div>
      <label className="field search">
        <span>Video, template, or shop id</span>
        <input value={pinId} onChange={(event) => setPinId(event.target.value)} placeholder="Paste an id to put it on top" />
      </label>
      <div className="choice-row">
        <button type="button" className="btn" onClick={() => pin([pinId])}>
          Put on top
        </button>
      </div>
      <div className="stack">
        {shown.map((row) => {
          const keys = [row.pin, ...(row.extraPins ?? [])]
          const pinned = trending.includes(row.pin)
          const shop = row.kind === 'Shop'
          return (
            <article key={row.id} className="card plain">
              <div>
                <strong>
                  {row.title} {row.ticked ? <i className="tick">✓</i> : null}
                </strong>
                <span>
                  {row.channel} · {row.kind}
                  {pinned ? ' · On For You' : ''}
                </span>
              </div>
              <div className="banner-actions">
                {shop && (
                  <button type="button" className={row.ticked ? 'btn' : 'btn ghost'} onClick={() => onTick(row.channel, !row.ticked)}>
                    {row.ticked ? 'Revoke blue tick' : 'Blue tick'}
                  </button>
                )}
                <button type="button" className="btn ghost" onClick={() => (pinned ? unpin(keys) : pin(keys))}>
                  {pinned ? 'Remove' : shop ? 'For You' : 'Trending'}
                </button>
              </div>
            </article>
          )
        })}
      </div>
    </>
  )
}

export function ReportDesk({
  reports,
  videos,
  onReports,
  onVideos,
  onHideTemplate,
}: {
  reports: AbuseReport[]
  videos: VideoCase[]
  onReports: (reports: AbuseReport[]) => void
  onVideos: (videos: VideoCase[]) => void
  onHideTemplate: (id: string) => void
}) {
  function mark(id: string, status: AbuseReport['status']) {
    onReports(reports.map((item) => (item.id === id ? { ...item, status } : item)))
  }
  return (
    <>
      <header className="head">
        <h2>Abuse reports</h2>
        <p>Flags from the shop land here. Remove a reported film, or dismiss the flag.</p>
      </header>
      <div className="stack">
        {reports.map((report) => (
          <article key={report.id} className={`card plain ${report.status === 'open' ? '' : 'dim'}`}>
            <div>
              <strong>{report.target}</strong>
              <span>
                {report.kind} · {report.reason} · {report.status}
              </span>
            </div>
            <div className="banner-actions">
              {report.kind === 'template' && (
                <button
                  type="button"
                  className="btn"
                  onClick={() => {
                    onHideTemplate(report.targetId)
                    mark(report.id, 'actioned')
                  }}
                >
                  Hide file
                </button>
              )}
              {report.kind !== 'template' && (
                <button
                  type="button"
                  className="btn"
                  onClick={() => {
                    onVideos(videos.map((item) => (item.id === report.targetId ? { ...item, status: 'removed', reports: item.reports + 1 } : item)))
                    mark(report.id, 'actioned')
                  }}
                >
                  Remove video
                </button>
              )}
              <button type="button" className="btn ghost" onClick={() => mark(report.id, 'dismissed')}>
                Dismiss
              </button>
            </div>
          </article>
        ))}
      </div>
    </>
  )
}

export function SupportDesk({
  threads,
  onThreads,
  ownerNotes,
  onOwner,
}: {
  threads: SupportThread[]
  onThreads: (threads: SupportThread[]) => void
  ownerNotes: { from: 'owner' | 'you'; text: string }[]
  onOwner: (text: string) => void
}) {
  const [active, setActive] = useState('owner')
  const [draft, setDraft] = useState('')
  const people = [{ id: 'owner', label: 'Account owner' }, ...threads.map((thread) => ({ id: thread.id, label: `${thread.person} · ${thread.topic}` }))]
  const thread = threads.find((item) => item.id === active)

  function send() {
    const text = draft.trim()
    if (!text) return
    if (active === 'owner') onOwner(text)
    else if (thread) {
      onThreads(
        threads.map((item) =>
          item.id === thread.id ? { ...item, messages: [...item.messages, { from: 'admin', text, at: new Date().toISOString() }] } : item,
        ),
      )
    }
    setDraft('')
  }

  return (
    <>
      <header className="head">
        <h2>Support</h2>
        <p>Write to the account owner, or to a buyer or seller thread. The owner reply shows under Message the RGM owner.</p>
      </header>
      <div className="choice-row">
        {people.map((person) => (
          <button key={person.id} type="button" className={active === person.id ? 'on' : ''} onClick={() => setActive(person.id)}>
            {person.label}
          </button>
        ))}
      </div>
      <div className="thread">
        {active === 'owner'
          ? ownerNotes.map((note, index) => (
              <p key={`${note.from}-${index}`} className={note.from === 'owner' ? 'owner' : 'you'}>
                <span>{note.from === 'owner' ? 'Admin' : 'User'}</span>
                {note.text}
              </p>
            ))
          : thread?.messages.map((note, index) => (
              <p key={`${note.from}-${index}`} className={note.from === 'admin' ? 'owner' : 'you'}>
                <span>{note.from === 'admin' ? 'Admin' : thread.person}</span>
                {note.text}
              </p>
            ))}
      </div>
      <label className="field">
        <span>Message</span>
        <textarea value={draft} rows={3} onChange={(event) => setDraft(event.target.value)} />
      </label>
      <button type="button" className="btn" onClick={send}>
        Send
      </button>
    </>
  )
}

function baseName(name: string) {
  return name.replace(/\.[^.]+$/, '').trim().toLowerCase()
}

function photoKey(name: string) {
  return baseName(name).replace(/[-_ ](cover|[1-5])$/, '')
}

function photoOrder(name: string) {
  const match = baseName(name).match(/[-_ ]([1-5])$/)
  return match ? Number(match[1]) : 0
}

export function OfficialDesk({
  assets,
  films,
  canPublish,
  onAssets,
  onFilms,
}: {
  assets: OfficialAsset[]
  films: OfficialFilm[]
  canPublish: boolean
  onAssets: (assets: OfficialAsset[]) => Promise<string> | void
  onFilms: (films: OfficialFilm[]) => Promise<string> | void
}) {
  const [price, setPrice] = useState('0')
  const [offer, setOffer] = useState<OfficialAsset['offer']>('free')
  const [notice, setNotice] = useState('')
  const [table, setTable] = useState('')
  const [coverLink, setCoverLink] = useState('')
  const likeRows = useLive(listingLikesKey, emptyListingLikes)
  const likes = Array.isArray(likeRows) ? likeRows : []
  const { totals: rawTotals, byId: rawById, note: statNote } = useListingStats(
    assets.map((asset) => asset.id),
    canPublish,
  )
  const { rows: downRows } = useDownloadLog(canPublish)
  const byId = mergeFavoriteCounts(rawById, likes)
  function buyerMails(id: string) {
    const mails = [...new Set(downRows.filter((row) => row.listingId === id && row.buyerEmail).map((row) => row.buyerEmail))]
    return mails.length ? `Downloaded by ${mails.join(', ')}` : 'No downloads yet'
  }
  const totals: StatTotals | null = rawTotals
    ? assets.reduce(
        (sum, asset) => {
          const row = byId[asset.id]
          return {
            views: sum.views + (row?.views || 0),
            impressions: sum.impressions + (row?.impressions || 0),
            downloads: sum.downloads + (row?.downloads || 0),
            favorites: sum.favorites + (row?.favorites || 0),
          }
        },
        { views: 0, impressions: 0, downloads: 0, favorites: 0 },
      )
    : rawTotals
  const [fileTitle, setFileTitle] = useState('')
  const [blurb, setBlurb] = useState('')
  const [tags, setTags] = useState('')
  const [title, setTitle] = useState('')
  const [digital, setDigital] = useState<File | null>(null)
  const [thumbs, setThumbs] = useState<(File | null)[]>([null, null, null, null, null])
  const [thumbUrls, setThumbUrls] = useState<(string | null)[]>([null, null, null, null, null])
  const [kind, setKind] = useState<OfficialFilm['kind']>('Short')
  const [video, setVideo] = useState<File | null>(null)
  const [demo, setDemo] = useState<File | null>(null)
  const [demoLink, setDemoLink] = useState('')
  const [filmPrice, setFilmPrice] = useState('0')
  const [filmBlurb, setFilmBlurb] = useState('')
  const [filmTags, setFilmTags] = useState('')
  const [filmDemoLink, setFilmDemoLink] = useState('')
  const [filmDeliverable, setFilmDeliverable] = useState('')
  const [assetCategory, setAssetCategory] = useState<(typeof catalogGroups)[number]['market']>('Graphics & SVGs')
  const [assetSub, setAssetSub] = useState<string>(subsForMarket('Graphics & SVGs')[0] || '')
  const [externalFile, setExternalFile] = useState('')
  const [busy, setBusy] = useState(false)
  const [listOk, setListOk] = useState(false)
  const [copyrightOpen, setCopyrightOpen] = useState(false)
  const [assetPage, setAssetPage] = usePage(`official-assets|${assets.length}`)
  const [priceDrafts, setPriceDrafts] = useState<Record<string, string>>({})
  const [optimizeLog, setOptimizeLog] = useState('')
  const sellerRows = useLive(sellerListingsKey, [] as SellerFileListing[])

  const pushedIds = useRef(new Set<string>())
  useEffect(() => {
    const ready = assets.filter((item) => item.fileUrl && !pushedIds.current.has(item.id))
    if (ready.length === 0) return
    let alive = true
    void (async () => {
      await ensureOfficialShop()
      if (!alive) return
      for (const item of ready) {
        await publishSellerListing(officialAssetToSeller(item))
        pushedIds.current.add(item.id)
        if (!alive) return
      }
    })()
    return () => {
      alive = false
    }
  }, [assets])

  function officialScan(input: { title?: string; blurb?: string; tags?: string[] | string; fileName?: string }) {
    return scanCopyrightText({
      title: input.title,
      description: input.blurb,
      blurb: input.blurb,
      tags: input.tags,
      fileName: input.fileName,
    })
  }

  async function blockOfficial(title: string, keywords: string[], fileName = '') {
    setCopyrightOpen(true)
    setNotice(COPYRIGHT_BLOCK_MESSAGE)
    await logCopyrightFlag({
      attemptedTitle: title || fileName || 'Untitled official file',
      flaggedKeywords: keywords,
      shopName: 'RGM Official',
      source: 'official',
    })
  }

  async function uploadDigital(file: File, index: number, named?: string, about?: string): Promise<OfficialAsset | null> {
    if (pngFile(file)) return null
    const id = `official-${Date.now()}-${index}-${file.size}`
    const client = await ensureSupabase()
    const uid = client ? (await client.auth.getSession()).data.session?.user?.id : ''
    if (!uid) return null
    const fileUrl = await uploadPrivateFile(
      `${uid}/files/${id}/${file.name}`,
      file,
      file.type || 'application/octet-stream',
    )
    if (!fileUrl) return null
    const amount = Number(price)
    return {
      id,
      title: (named || file.name.replace(/\.[^.]+$/, '')).trim(),
      price: Number.isFinite(amount) ? amount : 0,
      offer,
      files: (file.name.split('.').pop() ?? 'file').toUpperCase(),
      fileName: file.name,
      blurb: (about || 'Official file from RGM.').trim(),
      fileUrl,
    }
  }

  async function saveList(next: OfficialAsset[], done: string) {
    const missingFile = next.some((item) => !item.fileUrl)
    if (missingFile) {
      setListOk(false)
      setNotice('Every listing needs a file URL or uploaded file before it can go live on Buy.')
      return false
    }
    try {
      await ensureOfficialShop()
      for (const item of next) {
        await publishSellerListing(officialAssetToSeller(item))
        pushedIds.current.add(item.id)
      }
    } catch {
      setListOk(false)
      setNotice(`${done} The live shop did not accept the file. Try again.`)
      return false
    }
    // One product once: new rows replace older assets with the same seller + title.
    const kept = [...next]
    const twinKeys = new Set(next.map((item) => listingTwinKey({ seller: 'RGM Official', title: item.title, fileUrl: item.fileUrl, id: item.id })))
    const replacedIds: string[] = []
    const previous = assets.filter((item) => {
      const twin = listingTwinKey({ seller: 'RGM Official', title: item.title, fileUrl: item.fileUrl, id: item.id })
      if (twinKeys.has(twin) && !next.some((row) => row.id === item.id)) {
        pushedIds.current.delete(item.id)
        replacedIds.push(item.id)
        void unlistSellerListing(item.id).catch(() => undefined)
        return false
      }
      return true
    })
    if (replacedIds.length && next[0]?.id) {
      void recordListingRedirects(replacedIds, next[0].id).catch(() => undefined)
    }
    await onAssets([...kept, ...previous])
    notifyIndexNow(next.flatMap((item) => listingIndexUrls(item.id, item.category)))
    setListOk(true)
    setNotice(
      next.length > 1
        ? `SUCCESS. ${next.length} files are live on RGM. Buyers can open or download them on Buy now.`
        : `SUCCESS. ${next[0]?.title || 'This file'} is live on RGM. Buyers can open or download it on Buy now.`,
    )
    return true
  }

  async function saveFilms(next: OfficialFilm[], done: string) {
    const failed = await onFilms(next)
    if (failed) {
      setNotice(`${done} Shorts/Long saved on this browser. Buy still goes live from the file link.`)
    }
    return true
  }

  async function removeAsset(asset: OfficialAsset) {
    // Drop Buy shelf copy (and title twins), then desk assets, so RGM no longer shows the product.
    setBusy(true)
    setListOk(false)
    const twin = listingTwinKey({
      seller: officialName,
      title: asset.title,
      fileUrl: asset.fileUrl,
      id: asset.id,
    })
    const dropIds = new Set(
      assets
        .filter(
          (item) =>
            item.id === asset.id ||
            listingTwinKey({ seller: officialName, title: item.title, fileUrl: item.fileUrl, id: item.id }) === twin,
        )
        .map((item) => item.id),
    )
    dropIds.add(asset.id)
    try {
      await unlistSellerListing(asset.id, { seller: officialName, title: asset.title })
      for (const id of dropIds) pushedIds.current.delete(id)
    } catch (error) {
      setBusy(false)
      setNotice(`${asset.title} is still on Buy. ${error instanceof Error ? error.message : 'Try again.'}`)
      return
    }
    const nextAssets = assets.filter((item) => !dropIds.has(item.id))
    const failed = await onAssets(nextAssets)
    notifyIndexNow(listingIndexUrls(asset.id, asset.category))
    setBusy(false)
    setNotice(
      failed
        ? `${asset.title} was taken off Buy, but the desk list said: ${failed}`
        : `${asset.title} is removed from RGM Buy for everyone.`,
    )
  }

  function offerForAmount(current: OfficialAsset['offer'] | OfficialFilm['offer'], amount: number): OfficialAsset['offer'] {
    if (amount <= 0) return 'free'
    return current === 'custom' ? 'custom' : 'premium'
  }

  function draftPrice(id: string, fallback: number) {
    return priceDrafts[id] ?? String(fallback ?? 0)
  }

  async function saveListedPrice(id: string, raw: string) {
    const amount = Number(raw)
    if (!Number.isFinite(amount) || amount < 0) {
      setNotice('Add a price in USD, or 0 to keep it free.')
      return
    }
    const rounded = Math.round(amount * 100) / 100
    const found = assets.find((item) => item.id === id)
    const film = films.find((item) => item.id === id)
    if (!found && !film) return
    const label = found?.title || film?.title || 'This file'
    setBusy(true)
    try {
      if (found) {
        const nextAsset = { ...found, price: rounded, offer: offerForAmount(found.offer, rounded) }
        await ensureOfficialShop()
        await publishSellerListing(officialAssetToSeller(nextAsset))
        const failed = await onAssets(assets.map((item) => (item.id === id ? nextAsset : item)))
        if (failed) {
          setNotice(`${label} is priced on Buy. The file row said: ${failed}`)
          return
        }
      }
      if (film) {
        const failed = await onFilms(
          films.map((item) =>
            item.id === id ? { ...item, price: rounded, offer: offerForAmount(item.offer, rounded) } : item,
          ),
        )
        if (failed) {
          setNotice(`${label} is priced on Buy. The film row said: ${failed}`)
          return
        }
      }
      setPriceDrafts((current) => ({ ...current, [id]: String(rounded) }))
      if (found) notifyIndexNow(listingIndexUrls(found.id, found.category))
      setNotice(rounded > 0 ? `${label} is now $${rounded} on Buy.` : `${label} is free on Buy.`)
    } finally {
      setBusy(false)
    }
  }

  async function uploadPhotos(id: string, photos: File[]) {
    const uploaded: string[] = []
    for (const [index, photo] of photos.slice(0, 5).entries()) {
      const url = await uploadOptimizedThumbnail(`thumbnails/${id}/photo-${index + 1}`, photo)
      if (url) uploaded.push(url)
    }
    return uploaded
  }

  async function makeFacelessPack(input: {
    title: string
    file: File | null
    amount: number
    kind: OfficialFilm['kind']
    blurb: string
    tags?: string[]
    demoLink: string
    deliverable: string
    keepLocal?: boolean
  }): Promise<{ film: OfficialFilm; asset: OfficialAsset } | null> {
    const id = `film-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`
    const paid = input.amount > 0
    const filmOffer: OfficialAsset['offer'] = paid ? (offer === 'custom' ? 'custom' : 'premium') : 'free'
    let uploadedUrl = ''
    let posterUrl = ''
    let duration = '0:00'
    if (input.file) {
      if (input.keepLocal !== false) {
        try {
          await saveFilmFile(id, input.file)
        } catch {
          /* IndexedDB quota is not required for Buy downloads */
        }
      }
      const frame = await frameFromVideo(input.file).catch(() => ({ poster: '', duration: '0:00' }))
      uploadedUrl = await uploadPublicFile(`videos/${id}.mp4`, input.file, input.file.type || 'video/mp4')
      if (!uploadedUrl) {
        setListOk(false)
        setNotice(`The video did not reach storage: ${input.file.name}`)
        return null
      }
      posterUrl = frame.poster
      duration = frame.duration
      if (posterUrl.startsWith('data:')) {
        const blob = await fetch(posterUrl).then((response) => response.blob())
        const uploaded = await uploadOptimizedThumbnail(`covers/${id}/poster`, blob)
        if (uploaded) posterUrl = uploaded
      }
    }
    const previewUrl = (input.demoLink && isDemoVideoUrl(input.demoLink) ? input.demoLink : '') || uploadedUrl
    if (!previewUrl) {
      setListOk(false)
      setNotice('Add a demo video so buyers can watch a preview.')
      return null
    }
    const fullFile =
      (input.deliverable && isDeliverableLink(input.deliverable) ? input.deliverable : '') ||
      uploadedUrl ||
      (isDeliverableLink(previewUrl) && !previewUrl.includes('youtube') && !previewUrl.includes('vimeo') ? previewUrl : '')
    if (!fullFile) {
      setListOk(false)
      setNotice(
        paid
          ? 'Add a Full deliverable file link (Drive / Mega / ZIP) so the video can go live on Buy.'
          : 'Upload the video file or add a Full deliverable link so free Faceless can go live on Buy.',
      )
      return null
    }
    const blurbText =
      input.blurb.trim() || (paid ? 'Paid faceless video from RGM Official.' : 'Free faceless video from RGM Official.')
    const thumbs = posterUrl.startsWith('http') ? [posterUrl, posterUrl, posterUrl, posterUrl, posterUrl] : []
    return {
      film: {
        id,
        title: input.title,
        kind: input.kind,
        views: 0,
        status: 'live',
        comments: [],
        poster: posterUrl,
        fileName: input.file?.name || 'Faceless video pack',
        duration,
        videoUrl: uploadedUrl || previewUrl,
        price: input.amount,
        offer: filmOffer,
        blurb: blurbText,
      },
      asset: {
        id,
        title: input.title,
        price: input.amount,
        offer: filmOffer,
        files: 'MP4',
        fileName: input.file?.name || 'Faceless video pack',
        fileUrl: fullFile,
        blurb: blurbText,
        thumbnailUrl: posterUrl.startsWith('http') ? posterUrl : undefined,
        thumbs,
        demoUrl: previewUrl,
        category: 'Faceless video & B-roll',
        subcategory: 'AI faceless packs',
        tags: (input.tags ?? []).filter(Boolean).slice(0, 12),
      },
    }
  }

  async function copyThumb(id: string, link: string) {
    try {
      const response = await fetch(link)
      const blob = await response.blob()
      if (!response.ok || !blob.type.startsWith('image/')) return ''
      return (await uploadOptimizedThumbnail(`thumbnails/${id}/cover`, blob)) || ''
    } catch {
      return ''
    }
  }

  async function optimizeExistingThumbnails() {
    if (!canPublish || busy) return
    setBusy(true)
    setOptimizeLog('')
    const lines: string[] = []
    let changed = 0
    let skipped = 0
    try {
      const nextAssets = [...assets]
      const assetIndex = new Map(nextAssets.map((row, index) => [row.id, index]))
      const nextFilms = [...films]
      const filmIndex = new Map(nextFilms.map((row, index) => [row.id, index]))
      const shelf = Array.isArray(sellerRows) ? [...sellerRows] : []

      for (let i = 0; i < nextAssets.length; i++) {
        const asset = nextAssets[i]
        const cover = asset.thumbnailUrl || asset.thumbs?.[0] || ''
        if (!cover) {
          skipped += 1
          continue
        }
        setNotice(`Optimizing thumbnails… ${i + 1}/${nextAssets.length}`)
        const result = await reuploadOptimizedThumbnail(cover, `thumbnails/${asset.id}/opt`, asset.title)
        if (!result) {
          skipped += 1
          continue
        }
        const thumbs = [result.url, ...(asset.thumbs || []).filter((src) => src && src !== cover)].slice(0, 5)
        const updated = { ...asset, thumbnailUrl: result.url, thumbs }
        nextAssets[i] = updated
        lines.push(`${asset.title}: ${formatThumbKb(result.oldBytes)} → ${formatThumbKb(result.newBytes)}`)
        changed += 1
        try {
          await publishSellerListing(officialAssetToSeller(updated))
        } catch {
          /* desk asset still updated below */
        }
        const fi = filmIndex.get(asset.id)
        if (fi !== undefined && nextFilms[fi]?.poster === cover) {
          nextFilms[fi] = { ...nextFilms[fi], poster: result.url }
        }
      }

      for (const row of shelf) {
        if (assetIndex.has(row.id)) continue
        const cover = row.thumbs?.[0] || ''
        if (!cover) {
          skipped += 1
          continue
        }
        setNotice(`Optimizing seller thumbs… ${row.title}`)
        const result = await reuploadOptimizedThumbnail(cover, `thumbnails/${row.id}/opt`, row.title)
        if (!result) {
          skipped += 1
          continue
        }
        const thumbs = [result.url, ...row.thumbs.filter((src) => src && src !== cover)].slice(0, 5)
        try {
          await publishSellerListing({ ...row, thumbs })
          lines.push(`${row.title} (seller): ${formatThumbKb(result.oldBytes)} → ${formatThumbKb(result.newBytes)}`)
          changed += 1
        } catch {
          lines.push(`${row.title}: upload ok but shelf update failed`)
        }
      }

      if (changed > 0) {
        await onAssets(nextAssets)
        const filmChanged = nextFilms.some((film, index) => film.poster !== films[index]?.poster)
        if (filmChanged) await onFilms(nextFilms)
        notifyIndexNow(nextAssets.flatMap((item) => listingIndexUrls(item.id, item.category)))
      }
      const summary = `Optimized ${changed} thumbnail${changed === 1 ? '' : 's'}. Skipped ${skipped} (missing or already ≤300 KB). Old files were kept.`
      setNotice(summary)
      setOptimizeLog(lines.length ? lines.join('\n') : 'No oversized thumbnails found.')
      setListOk(changed > 0)
    } catch {
      setNotice('Thumbnail optimize stopped. Sign in again and retry.')
      setListOk(false)
    } finally {
      setBusy(false)
    }
  }

  return (
    <>
      <header className="head">
        <h2>RGM Official</h2>
        <p>
          List a digital template with 5 photos and one demo video so buyers can preview before download. Faceless videos list on Buy as downloadable MP4s. RGM holds unlimited templates, videos, and digital files.
        </p>
      </header>
      <div className="stats five">
        {[
          ['Views', totals?.views],
          ['Impressions', totals?.impressions],
          ['Favorites', totals?.favorites],
          ['Downloads', totals?.downloads],
          ['Files listed', assets.filter((asset) => asset.fileUrl).length],
        ].map(([label, value]) => (
          <article key={label}>
            <span>{label}</span>
            <strong>{typeof value === 'number' ? value.toLocaleString() : '—'}</strong>
          </article>
        ))}
      </div>
      <p className="lede">
        {!canPublish
          ? 'Sign in at the top of this page to see the counts.'
          : statNote || 'Real views, on-screen impressions, favorites, and completed downloads. They refresh every 15 seconds.'}
      </p>
      <h3 className="group-label">List a digital template</h3>
      <p className="lede">Buyers need 5 thumbnail photos and 1 demo video before they download. Box 1 is the cover on the shop.</p>
      <div className="thumb-picks">
        {thumbs.map((_, index) => (
          <label key={index} className="thumb-slot">
            {thumbUrls[index] ? <img src={thumbUrls[index] ?? ''} alt="" /> : <span>{index === 0 ? '+ Cover' : `+ Thumbnail ${index + 1}`}</span>}
            <input
              className="file-input"
              type="file"
              accept="image/*"
              onChange={(event) => {
                const file = event.target.files?.[0] ?? null
                event.target.value = ''
                if (!file) return
                if (!file.type.startsWith('image/')) {
                  setNotice('Thumbnails are photos. Choose a picture.')
                  return
                }
                setThumbs((current) => current.map((item, slot) => (slot === index ? file : item)))
                setThumbUrls((current) =>
                  current.map((item, slot) => {
                    if (slot !== index) return item
                    if (item) URL.revokeObjectURL(item)
                    return URL.createObjectURL(file)
                  }),
                )
              }}
            />
          </label>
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
      <label className="btn ghost">
        {demo ? `Demo · ${demo.name}` : 'Or choose demo video file'}
        <input
          className="file-input"
          type="file"
          accept="video/mp4,video/quicktime,.mp4,.mov"
          onChange={(event) => {
            const file = event.target.files?.[0] ?? null
            event.target.value = ''
            setDemo(file)
            if (file) setDemoLink('')
          }}
        />
      </label>
      <div className="rules">
        <label className="field">
          <span>Title</span>
          <input value={fileTitle} onChange={(event) => setFileTitle(event.target.value)} placeholder="File title" />
          <span className="field-hint">Write what buyers type in Google, e.g. &apos;Daily Planner 2027 Printable PDF&apos;</span>
        </label>
        <label className="field">
          <span>Product type / category</span>
          <select
            value={assetCategory}
            onChange={(event) => {
              const next = event.target.value as (typeof catalogGroups)[number]['market']
              setAssetCategory(next)
              setAssetSub(subsForMarket(next)[0] || '')
            }}
          >
            {catalogGroups.map((group) => (
              <option key={group.market} value={group.market}>
                {group.label}
              </option>
            ))}
          </select>
        </label>
        <label className="field">
          <span>Sub-category</span>
          <select value={assetSub} onChange={(event) => setAssetSub(event.target.value)}>
            {subsForMarket(assetCategory).map((item) => (
              <option key={item} value={item}>
                {item}
              </option>
            ))}
          </select>
        </label>
        <label className="field">
          <span>File price</span>
          <input value={price} inputMode="decimal" onChange={(event) => setPrice(event.target.value)} />
        </label>
        <label className="field">
          <span>Offer</span>
          <select value={offer} onChange={(event) => setOffer(event.target.value as OfficialAsset['offer'])}>
            <option value="free">Free</option>
            <option value="premium">Premium</option>
            <option value="custom">Custom</option>
          </select>
        </label>
      </div>
      <label className="field">
        <span>Thumbnail image link</span>
        <input value={coverLink} onChange={(event) => setCoverLink(event.target.value)} placeholder="https://… (used when the Cover slot is empty)" />
      </label>
      <label className="field">
        <span>Short description</span>
        <input value={blurb} onChange={(event) => setBlurb(event.target.value)} placeholder="What the buyer receives" />
      </label>
      <GooglePreviewBox
        title={fileTitle}
        description={blurb}
        price={Number(price) || 0}
        category={assetCategory}
        tags={tags}
        coverHttps={Boolean(thumbUrls[0] || /^https:\/\//i.test(coverLink.trim()))}
        demoHttps={Boolean(demo || /^https:\/\//i.test(demoLink.trim()))}
        peers={assets.map((asset) => ({ id: asset.id, title: asset.title }))}
      />
      <TagKeywordsField value={tags} onChange={setTags} hint="wedding, card, print, gold, template" />
      <label className="field">
        <span>Deliverable link (paste any live https link)</span>
        <input
          value={externalFile}
          onChange={(event) => setExternalFile(event.target.value.trim())}
          placeholder="Canva template · Google Drive · Mega · PDF · ZIP · MP4 · any https://"
        />
      </label>
      <p className="lede tight">
        Buyers get this exact link. Canva / Drive / Mega open in a new tab. Direct PDF / ZIP / MP4 download on the phone. Same title is not listed twice.
      </p>
      <label className="btn ghost">
        {digital ? digital.name : 'Choose a file, not a PNG'}
        <input
          className="file-input"
          type="file"
          onChange={(event) => {
            const file = event.target.files?.[0] ?? null
            event.target.value = ''
            if (file && pngFile(file)) {
              setDigital(null)
              setNotice('PNG files are not listed. Choose another digital file.')
              return
            }
            setDigital(file)
          }}
        />
      </label>
      <button
        type="button"
        className={`btn ${listOk ? 'ok' : ''}`}
        disabled={busy || !canPublish || !fileTitle.trim() || (!digital && !/^https:\/\//i.test(externalFile.trim()))}
        onClick={() => {
          const file = digital
          const demoFile = demo
          const photos = thumbs.filter((item): item is File => item !== null)
          const link = externalFile.trim()
          if (!file && !/^https:\/\//i.test(link)) return
          if (photos.length < 5) {
            setNotice('Add all 5 thumbnail photos so buyers can preview the template.')
            return
          }
          const pastedDemo = demoLink.trim()
          if (pastedDemo && !isDemoVideoUrl(pastedDemo)) {
            setNotice('Demo URL must be a direct MP4, Cloudinary, YouTube, or Vimeo https link.')
            return
          }
          if (!demoFile && !pastedDemo && isFacelessProductType(assetCategory)) {
            setNotice('Add a demo video file or Demo / preview video URL for Faceless AI Video / B-Roll.')
            return
          }
          // Canva / Drive / PDF template links: 5 thumbnails are enough; demo video optional.
          const listingTags = parseListingTags(tags)
          const scan = officialScan({
            title: fileTitle,
            blurb,
            tags: listingTags,
            fileName: file?.name || 'external-link',
          })
          if (scan.blocked) {
            void blockOfficial(fileTitle.trim() || file?.name || 'external-link', scan.keywords, file?.name || 'external-link')
            return
          }
          setBusy(true)
          setListOk(false)
          setNotice(`Uploading file and thumbnails…`)
          const run = file
            ? uploadDigital(file, 0, fileTitle, blurb)
            : Promise.resolve({
                id: `official-${Date.now()}-link`,
                title: fileTitle.trim(),
                price: Number(price) || 0,
                offer,
                files: /canva\.com/i.test(link)
                  ? 'CANVA'
                  : /\.pdf(\?|#|$)/i.test(link)
                    ? 'PDF'
                    : /\.(zip|rar)(\?|#|$)/i.test(link)
                      ? 'ZIP'
                      : /drive\.google|mega\.(nz|io)/i.test(link)
                        ? 'LINK'
                        : 'LINK',
                fileName: /canva\.com/i.test(link) ? 'Canva template link' : 'External file link',
                blurb: blurb.trim() || 'Official file from RGM.',
                fileUrl: link,
              } satisfies OfficialAsset)
          void run
            .then(async (asset) => {
              if (!asset) {
                setListOk(false)
                setNotice('That file was not listed. PNG is skipped, and a file that misses storage stays off the shop.')
                return
              }
              setNotice('Uploading 5 thumbnails…')
              const uploaded = await uploadPhotos(asset.id, photos)
              if (uploaded.length < 5) {
                setListOk(false)
                setNotice('All 5 photos must reach storage before the template is listed.')
                return
              }
              let demoUrl = pastedDemo && isDemoVideoUrl(pastedDemo) ? pastedDemo : ''
              if (!demoUrl && demoFile) {
                setNotice('Uploading demo video…')
                demoUrl = await uploadPublicFile(`demos/${asset.id}.mp4`, demoFile, demoFile.type || 'video/mp4')
                if (!demoUrl) {
                  setListOk(false)
                  setNotice('The demo video did not reach storage, so the file was not listed.')
                  return
                }
              }
              const cover = uploaded[0]
              thumbUrls.forEach((url) => {
                if (url) URL.revokeObjectURL(url)
              })
              setFileTitle('')
              setBlurb('')
              setTags('')
              setCoverLink('')
              setExternalFile('')
              setDigital(null)
              setDemo(null)
              setDemoLink('')
              setThumbs([null, null, null, null, null])
              setThumbUrls([null, null, null, null, null])
              await saveList(
                [
                  {
                    ...asset,
                    thumbnailUrl: cover,
                    thumbs: uploaded.slice(0, 5),
                    demoUrl: demoUrl || undefined,
                    category: assetCategory,
                    subcategory: assetSub,
                    tags: listingTags,
                  },
                ],
                `${asset.title} · file + 5 thumbnails listed on RGM (${marketLabel(assetCategory)} · ${assetSub}).`,
              )
            })
            .catch(() => {
              setListOk(false)
              setNotice('Listing failed. Check the file, thumbnails, and try again.')
            })
            .finally(() => setBusy(false))
        }}
      >
        {busy ? 'Uploading…' : listOk ? 'SUCCESS · LIVE' : 'List on RGM'}
      </button>
      {listOk ? <LiveSuccess text={notice} /> : notice ? (
        <p className="desk-list-note" role="status">
          {notice}
        </p>
      ) : null}
      {!canPublish && <p className="lede">Sign in at the top of this page first. Then the list button opens.</p>}
      <article className="house">
        <OfficialMark />
        <div>
          <strong>
            RGM Official <i className="tick">✓</i>
          </strong>
          <span>Channel name · RGM Official</span>
          <span>Shop name · RGM Official · {assets.length} files · {films.filter((film) => film.status === 'live').length} live films</span>
        </div>
      </article>
      <h3 className="group-label">Many templates at once</h3>
      <p className="lede">
        Pick the template files and their photos together. A photo with the same name as a file is its cover. For example, wedding-card.zip with wedding-card.jpg. More photos can be named wedding-card-2.jpg up to wedding-card-5.jpg. The file name becomes the title.
      </p>
      <div className="rules">
        <label className="field">
          <span>File price</span>
          <input value={price} inputMode="decimal" onChange={(event) => setPrice(event.target.value)} />
        </label>
        <label className="field">
          <span>Offer</span>
          <select value={offer} onChange={(event) => setOffer(event.target.value as OfficialAsset['offer'])}>
            <option value="free">Free</option>
            <option value="premium">Premium</option>
            <option value="custom">Custom</option>
          </select>
        </label>
      </div>
      <div className="banner-actions">
        <label className={`btn ${busy || !canPublish ? 'ghost' : ''}`}>
          {busy ? 'Uploading…' : 'Pick files and photos'}
          <input
            className="file-input"
            type="file"
            multiple
            disabled={busy || !canPublish}
            onChange={(event) => {
              const list = [...(event.target.files ?? [])]
              event.target.value = ''
              const isPhoto = (file: File) => file.type.startsWith('image/') || /\.(jpe?g|png|webp|gif)$/i.test(file.name)
              const photos = list.filter(isPhoto)
              const files = list.filter((file) => !isPhoto(file))
              if (files.length === 0) {
                setNotice('Pick the template files too, not only photos.')
                return
              }
              const lonely = files.filter((file) => !photos.some((photo) => photoKey(photo.name) === baseName(file.name)))
              const ready = files.filter((file) => !lonely.includes(file))
              if (ready.length === 0) {
                setNotice(`No photo matched a file name. Name the cover like the file: ${baseName(files[0].name)}.jpg`)
                return
              }
              setBusy(true)
              void (async () => {
                const listed: OfficialAsset[] = []
                const missed: string[] = []
                const blocked: string[] = []
                for (const [index, file] of ready.entries()) {
                  const named = file.name.replace(/\.[^.]+$/, '')
                  const scan = officialScan({ title: named, fileName: file.name })
                  if (scan.blocked) {
                    blocked.push(file.name)
                    await blockOfficial(named, scan.keywords, file.name)
                    continue
                  }
                  setNotice(`Uploading ${index + 1} of ${ready.length}: ${file.name}`)
                  const asset = await uploadDigital(file, index)
                  const own = photos
                    .filter((photo) => photoKey(photo.name) === baseName(file.name))
                    .sort((a, b) => photoOrder(a.name) - photoOrder(b.name))
                  const thumbs = asset ? await uploadPhotos(asset.id, own) : []
                  if (!asset || thumbs.length === 0) {
                    missed.push(file.name)
                    continue
                  }
                  listed.push({ ...asset, thumbnailUrl: thumbs[0], thumbs })
                }
                const notes = [
                  lonely.length > 0 ? `No photo for: ${lonely.map((file) => file.name).join(', ')}.` : '',
                  missed.length > 0 ? `Did not reach storage: ${missed.join(', ')}.` : '',
                  blocked.length > 0 ? `Copyright blocked: ${blocked.join(', ')}.` : '',
                ].filter(Boolean)
                if (listed.length === 0) {
                  setNotice(['Nothing was listed.', ...notes].join(' '))
                  return
                }
                await saveList(listed, [`Listed ${listed.length} of ${files.length} templates.`, ...notes].join(' '))
              })().finally(() => setBusy(false))
            }}
          />
        </label>
      </div>
      <h3 className="group-label">Templates from a table</h3>
      <p className="lede">
        One row per template. Put the file link in files (https://…) so buyers can download it. A row with only a format like PDF stays off the shop until it has a file. The thumbnail is copied into storage when the site allows it.
      </p>
      <label className="field">
        <span>CSV or JSON</span>
        <textarea
          rows={5}
          value={table}
          placeholder={'title,price,offer,files,thumbnail_url,blurb,tags\nEid card,0,free,PDF,https://example.com/thumb.jpg,A free official file,card print gold'}
          onChange={(event) => setTable(event.target.value)}
        />
      </label>
      <div className="banner-actions">
        <button
          type="button"
          className="btn"
          disabled={busy || !canPublish || !table.trim()}
          onClick={() => {
            let rows: OfficialAsset[] = []
            try {
              rows = parseAssets(table)
            } catch {
              setNotice('That table could not be read. Use the header row above, or a JSON array.')
              return
            }
            if (rows.length === 0) {
              setNotice('No rows to list. Keep the header row: title,price,offer,files,thumbnail_url,blurb,tags')
              return
            }
            setBusy(true)
            void (async () => {
              const ready: OfficialAsset[] = []
              let kept = 0
              let blocked = 0
              for (const [index, row] of rows.entries()) {
                const scan = officialScan({ title: row.title, blurb: row.blurb, tags: row.tags, fileName: row.fileName || row.files })
                if (scan.blocked) {
                  blocked += 1
                  await blockOfficial(row.title, scan.keywords, row.fileName || row.files)
                  continue
                }
                setNotice(`Saving ${index + 1} of ${rows.length}: ${row.title}`)
                if (!row.thumbnailUrl) {
                  ready.push(row)
                  continue
                }
                const copied = await copyThumb(row.id, row.thumbnailUrl)
                if (!copied) kept += 1
                const cover = copied || row.thumbnailUrl
                ready.push({ ...row, thumbnailUrl: cover, thumbs: [cover] })
              }
              const withFile = ready.filter((row) => row.fileUrl).length
              const notes = [
                `Listed ${ready.length} rows. ${withFile} have a file and are on the shop.`,
                ready.length > withFile ? `${ready.length - withFile} wait for a file link.` : '',
                kept > 0 ? `${kept} thumbnail site${kept === 1 ? '' : 's'} blocked copying, so those covers use the link directly.` : '',
                blocked > 0 ? `${blocked} row${blocked === 1 ? '' : 's'} blocked by the copyright scanner.` : '',
              ].filter(Boolean)
              setTable('')
              if (ready.length === 0) {
                setNotice(notes.join(' ') || 'Nothing was listed.')
                return
              }
              await saveList(ready, notes.join(' '))
            })().finally(() => setBusy(false))
          }}
        >
          List table
        </button>
      </div>
      {notice && <p className="lede">{notice}</p>}
      {optimizeLog && (
        <pre className="lede" style={{ whiteSpace: 'pre-wrap', maxHeight: 220, overflow: 'auto' }}>
          {optimizeLog}
        </pre>
      )}
      {copyrightOpen && <CopyrightWarning onClose={() => setCopyrightOpen(false)} />}
      <div className="banner-actions" style={{ marginBottom: 12 }}>
        <button
          type="button"
          className="btn"
          disabled={!canPublish || busy}
          onClick={() => void optimizeExistingThumbnails()}
        >
          {busy ? 'Working…' : 'Optimize existing thumbnails'}
        </button>
      </div>
      <p className="lede">
        Shrinks product covers over 300 KB to WebP (max 800px) with long browser cache. Uses your signed-in admin
        session. Does not delete old files.
      </p>
      {assets.length > 0 && (
        <>
          <h3 className="group-label">{assets.length} files on RGM Official</h3>
          <p className="lede">A file listed free can get a price later. Type USD and press Set price. 0 keeps it free.</p>
          <div className="stack">
            {pageOf(assets, assetPage).map((asset) => (
              <article key={asset.id} className="card plain">
                <div>
                  {(asset.thumbnailUrl || asset.thumbs?.[0]) && (
                    <img src={asset.thumbnailUrl || asset.thumbs?.[0]} alt="" width={72} height={72} style={{ objectFit: 'cover', borderRadius: 8, display: 'block', marginBottom: 6 }} />
                  )}
                  <strong>{asset.title}</strong>
                  <span>
                    RGM Official · {asset.offer} · {asset.price > 0 ? `$${asset.price}` : 'Free'} · {asset.fileName || asset.files}
                    {asset.fileUrl ? ' · on the shop' : ' · no file, so it is not on the shop'}
                    {(asset.thumbs?.length ?? 0) >= 5 ? ' · 5 photos' : ''}
                    {asset.demoUrl ? ' · demo' : ''}
                    {(asset.tags?.length ?? 0) > 0 ? ` · ${asset.tags?.join(', ')}` : ''}
                  </span>
                  <span>{formatListingStat(byId[asset.id])}</span>
                  <span>{buyerMails(asset.id)}</span>
                </div>
                <label className="field slim">
                  <span>Price USD · 0 is free</span>
                  <input
                    inputMode="decimal"
                    value={draftPrice(asset.id, asset.price)}
                    disabled={busy}
                    onChange={(event) => setPriceDrafts((current) => ({ ...current, [asset.id]: event.target.value }))}
                  />
                </label>
                <div className="banner-actions">
                  <button type="button" className="btn" disabled={busy} onClick={() => void saveListedPrice(asset.id, draftPrice(asset.id, asset.price))}>
                    Set price
                  </button>
                  <button
                    type="button"
                    className="btn ghost"
                    disabled={!canPublish || busy}
                    onClick={() => void removeAsset(asset)}
                  >
                    Remove
                  </button>
                </div>
              </article>
            ))}
          </div>
          <PageBar page={assetPage} total={assets.length} onPage={setAssetPage} />
        </>
      )}
      <h3 className="group-label">Faceless AI Video / B-Roll Asset</h3>
      <p className="lede">
        Price 0 lists the video file on Buy for free download. Use Publish free short/long for the feed. Pick as many MP4s as you want. Each uploaded file is the demo and the file the buyer downloads.
      </p>
      <div className="rules">
        <label className="field">
          <span>Title</span>
          <input value={title} onChange={(event) => setTitle(event.target.value)} placeholder="Faceless video title" />
        </label>
        <label className="field">
          <span>Kind</span>
          <select value={kind} onChange={(event) => setKind(event.target.value as OfficialFilm['kind'])}>
            <option>Short</option>
            <option>Long</option>
          </select>
        </label>
        <label className="field">
          <span>Price in USD · 0 is free</span>
          <input value={filmPrice} inputMode="decimal" onChange={(event) => setFilmPrice(event.target.value)} placeholder="0" />
        </label>
      </div>
      <label className="field">
        <span>Short description</span>
        <input value={filmBlurb} onChange={(event) => setFilmBlurb(event.target.value)} placeholder="What the buyer gets" />
      </label>
      <TagKeywordsField value={filmTags} onChange={setFilmTags} hint="coding, desk, night, faceless, b-roll" />
      <label className="field">
        <span>Demo / preview video URL (optional if you upload a file)</span>
        <input
          value={filmDemoLink}
          onChange={(event) => setFilmDemoLink(event.target.value)}
          placeholder="https://… MP4, Cloudinary, YouTube, or Vimeo"
        />
      </label>
      <label className="field">
        <span>Full deliverable file link (Drive / Mega / ZIP) · paid Buy listings</span>
        <input
          value={filmDeliverable}
          onChange={(event) => setFilmDeliverable(event.target.value)}
          placeholder="https://drive.google.com/… or https://mega.nz/…"
        />
      </label>
      <label className="btn ghost">
        {video ? video.name : 'Choose a faceless video file'}
        <input
          className="file-input"
          type="file"
          accept="video/*"
          onChange={(event) => setVideo(event.target.files?.[0] ?? null)}
        />
      </label>
      <label className={`btn ${busy || !canPublish ? 'ghost' : ''}`}>
        {busy ? 'Uploading…' : 'Pick many faceless videos'}
        <input
          className="file-input"
          type="file"
          accept="video/*"
          multiple
          disabled={busy || !canPublish}
          onChange={(event) => {
            const files = [...(event.target.files ?? [])]
            event.target.value = ''
            if (files.length === 0) return
            const amount = Number(filmPrice)
            if (!Number.isFinite(amount) || amount < 0) {
              setNotice('Add a price, or 0 for a free faceless video.')
              return
            }
            setBusy(true)
            setListOk(false)
            void (async () => {
              const listed: OfficialAsset[] = []
              const missed: string[] = []
              const blocked: string[] = []
              for (const [index, file] of files.entries()) {
                const named = file.name.replace(/\.[^.]+$/, '').trim() || `Faceless video ${index + 1}`
                const listingTags = parseListingTags(filmTags)
                const scan = officialScan({ title: named, blurb: filmBlurb, tags: listingTags, fileName: file.name })
                if (scan.blocked) {
                  blocked.push(file.name)
                  await blockOfficial(named, scan.keywords, file.name)
                  continue
                }
                setNotice(`Uploading ${index + 1} of ${files.length}: ${file.name}`)
                const packed = await makeFacelessPack({
                  title: named,
                  file,
                  amount,
                  kind,
                  blurb: filmBlurb,
                  tags: listingTags,
                  demoLink: '',
                  deliverable: '',
                  keepLocal: false,
                })
                if (!packed) {
                  missed.push(file.name)
                  continue
                }
                listed.push(packed.asset)
              }
              const notes = [
                missed.length > 0 ? `Did not reach storage: ${missed.join(', ')}.` : '',
                blocked.length > 0 ? `Copyright blocked: ${blocked.join(', ')}.` : '',
              ].filter(Boolean)
              if (listed.length === 0) {
                setNotice(['Nothing was listed.', ...notes].join(' '))
                return
              }
              await saveList(listed, [`Listed ${listed.length} of ${files.length} faceless videos on Buy.`, ...notes].join(' '))
            })().finally(() => setBusy(false))
          }}
        />
      </label>
      <p className="lede">
        Pick as many MP4s as you want in one go. Keep price at 0 for free. Each video file is what the buyer downloads. Shorts stay empty unless you use Publish free short.
      </p>
      <button
        type="button"
        className="btn"
        disabled={busy || !canPublish || !title.trim() || (!video && !isDemoVideoUrl(filmDemoLink))}
        onClick={() => {
          const name = title.trim()
          const file = video
          const pastedDemo = filmDemoLink.trim()
          const deliverable = filmDeliverable.trim()
          if (!name) return
          if (!file && !isDemoVideoUrl(pastedDemo)) {
            setNotice('Add a faceless video file or a Demo / preview video URL.')
            return
          }
          if (pastedDemo && !isDemoVideoUrl(pastedDemo)) {
            setNotice('Demo URL must be a direct MP4, Cloudinary, YouTube, or Vimeo https link.')
            return
          }
          const amount = Number(filmPrice)
          if (!Number.isFinite(amount) || amount < 0) {
            setNotice('Add a price, or 0 for a free faceless video.')
            return
          }
          if (amount > 0 && deliverable && !isDeliverableLink(deliverable)) {
            setNotice('Full deliverable link must start with https://')
            return
          }
          const listingTags = parseListingTags(filmTags)
          const scan = officialScan({ title: name, blurb: filmBlurb, tags: listingTags, fileName: file?.name || pastedDemo })
          if (scan.blocked) {
            void blockOfficial(name, scan.keywords, file?.name || pastedDemo)
            return
          }
          setBusy(true)
          setListOk(false)
          setNotice(file ? `Uploading ${file.name}…` : 'Publishing faceless listing…')
          void makeFacelessPack({
            title: name,
            file,
            amount,
            kind,
            blurb: filmBlurb,
            tags: listingTags,
            demoLink: pastedDemo,
            deliverable,
          })
            .then(async (packed) => {
              if (!packed) return
              const filmsOk = await saveFilms([packed.film, ...films], `${name} film row`)
              if (!filmsOk) return
              await publishSharedVideo({
                id: packed.film.id,
                title: name,
                kind,
                channel: officialName,
                thumb: packed.film.poster?.startsWith('http') ? packed.film.poster : '',
                videoUrl: packed.film.videoUrl || packed.asset.demoUrl || '',
                description: packed.film.blurb || '',
                ownerEmail: '',
              })
              const listed = await saveList(
                [packed.asset],
                amount > 0
                  ? `${name} · live on Buy as Faceless AI Video / B-Roll.`
                  : `${name} · free Faceless live on Buy + ${kind === 'Short' ? 'Shorts' : 'Long'}.`,
              )
              if (!listed) return
              setTitle('')
              setVideo(null)
              setFilmBlurb('')
              setFilmTags('')
              setFilmPrice('0')
              setFilmDemoLink('')
              setFilmDeliverable('')
            })
            .catch(() => {
              setListOk(false)
              setNotice('That video could not be read. Try another file or demo URL.')
            })
            .finally(() => setBusy(false))
        }}
      >
        {busy ? 'Publishing…' : listOk ? 'SUCCESS · LIVE' : Number(filmPrice) > 0 ? 'List paid video on Buy' : `Publish free ${kind.toLowerCase()}`}
      </button>
      {listOk ? <LiveSuccess text={notice} /> : notice ? (
        <p className="desk-list-note" role="status">
          {notice}
        </p>
      ) : null}
      <div className="stack">
        {films.map((film) => (
          <article key={film.id} className="card plain">
            <div>
              <strong>{film.title}</strong>
              <span>
                RGM Official · {film.kind} · {film.status} · {(film.price ?? 0) > 0 ? `$${film.price}` : 'Free'} · {film.duration || '0:00'}
                {film.fileName ? ` · ${film.fileName}` : ''}
                {film.videoUrl ? ' · online' : ''}
              </span>
              <span>{formatListingStat(byId[film.id])}</span>
              <span>{buyerMails(film.id)}</span>
              {film.comments.map((note, index) => (
                <span key={`${note.name}-${index}`}>
                  {note.name}: {note.text}{' '}
                  <button
                    type="button"
                    className="text-link"
                    onClick={() =>
                      onFilms(
                        films.map((item) =>
                          item.id === film.id ? { ...item, comments: item.comments.filter((_, noteIndex) => noteIndex !== index) } : item,
                        ),
                      )
                    }
                  >
                    Delete comment
                  </button>
                </span>
              ))}
            </div>
            <label className="field slim">
              <span>Price USD · 0 is free</span>
              <input
                inputMode="decimal"
                value={draftPrice(film.id, film.price ?? 0)}
                disabled={busy}
                onChange={(event) => setPriceDrafts((current) => ({ ...current, [film.id]: event.target.value }))}
              />
            </label>
            <div className="banner-actions">
              <button type="button" className="btn" disabled={busy} onClick={() => void saveListedPrice(film.id, draftPrice(film.id, film.price ?? 0))}>
                Set price
              </button>
              <button
                type="button"
                className="btn ghost"
                onClick={() => onFilms(films.map((item) => (item.id === film.id ? { ...item, status: item.status === 'live' ? 'draft' : 'live' } : item)))}
              >
                {film.status === 'live' ? 'Move to draft' : 'Publish'}
              </button>
              <button
                type="button"
                className="btn ghost"
                onClick={() => {
                  dropFilmFile(film.id)
                  onFilms(films.filter((item) => item.id !== film.id))
                }}
              >
                Delete film
              </button>
            </div>
          </article>
        ))}
      </div>
    </>
  )
}

export function BadgeDesk({
  badges,
  onChange,
}: {
  badges: BlueBadge[]
  onChange: (badges: BlueBadge[]) => void
}) {
  const [name, setName] = useState('')
  const [role, setRole] = useState<BlueBadge['role']>('seller')

  function grant() {
    const next = name.trim()
    if (!next) return
    const found = badges.find((item) => item.name.toLowerCase() === next.toLowerCase())
    if (found) {
      onChange(badges.map((item) => (item.id === found.id ? { ...item, role } : item)))
    } else {
      onChange([{ id: `badge-${Date.now()}`, name: next, role }, ...badges])
    }
    setName('')
  }

  return (
    <>
      <header className="head">
        <h2>Blue tick</h2>
        <p>Give the blue tick to any user or seller. The mark shows beside that name on the shop, shorts, and long videos.</p>
      </header>
      <div className="rules">
        <label className="field">
          <span>Name</span>
          <input value={name} onChange={(event) => setName(event.target.value)} placeholder="Seller or user name" />
        </label>
        <label className="field">
          <span>Who</span>
          <select value={role} onChange={(event) => setRole(event.target.value as BlueBadge['role'])}>
            <option value="seller">Seller</option>
            <option value="user">User</option>
          </select>
        </label>
      </div>
      <button type="button" className="btn" onClick={grant}>
        Grant blue tick
      </button>
      <div className="stack">
        {badges.length === 0 && <p className="empty">No extra blue ticks yet. Shops and channels can still be marked from their own pages.</p>}
        {badges.map((badge) => (
          <article key={badge.id} className="card plain">
            <div>
              <strong>
                {badge.name} <i className="tick">✓</i>
              </strong>
              <span>{badge.role}</span>
            </div>
            <button type="button" className="btn ghost" onClick={() => onChange(badges.filter((item) => item.id !== badge.id))}>
              Revoke
            </button>
          </article>
        ))}
      </div>
    </>
  )
}

export function AdsDesk({ ads, onChange }: { ads: Campaign[]; onChange: (ads: Campaign[]) => void }) {
  return (
    <>
      <header className="head">
        <h2>Client ads</h2>
        <p>A brand website stays waiting until you approve it. The ad runs only after payment is confirmed.</p>
      </header>
      {ads.length === 0 ? (
        <p className="empty">No client ads yet.</p>
      ) : (
        <div className="stack">
          {ads.map((ad) => (
            <article key={ad.id} className={`card plain ${ad.status === 'live' && ad.paid ? '' : 'dim'}`}>
              <div>
                <strong>{ad.name}</strong>
                <span>
                  {ad.website} · ${ad.budget} · {adLabel(ad)}
                </span>
              </div>
              <div className="banner-actions">
                <button type="button" className="btn ghost" onClick={() => onChange(ads.map((item) => (item.id === ad.id ? reviewAd(item, 'waiting') : item)))}>
                  Waiting
                </button>
                <button type="button" className="btn" onClick={() => onChange(ads.map((item) => (item.id === ad.id ? reviewAd(item, 'approved') : item)))}>
                  Approve
                </button>
                <button type="button" className="btn" disabled={ad.paid} onClick={() => onChange(ads.map((item) => (item.id === ad.id ? confirmAdPayment(item) : item)))}>
                  {ad.paid ? 'Payment confirmed' : 'Confirm payment'}
                </button>
              </div>
            </article>
          ))}
        </div>
      )}
    </>
  )
}

export function UpdatesDesk({
  rows,
  onChange,
}: {
  rows: { id: string; title: string; body: string; at: string }[]
  onChange: (rows: { id: string; title: string; body: string; at: string }[]) => void
}) {
  const [title, setTitle] = useState('')
  const [body, setBody] = useState('')
  const [note, setNote] = useState('')

  function publish() {
    const nextTitle = title.trim()
    const nextBody = body.trim()
    if (nextTitle.length < 2 || nextBody.length < 2) {
      setNote('Add a title and the update text.')
      return
    }
    onChange([
      {
        id: `update-${Date.now()}`,
        title: nextTitle,
        body: nextBody,
        at: new Date().toISOString(),
      },
      ...rows,
    ])
    setTitle('')
    setBody('')
    setNote('Posted. Buyers and sellers see it on the Updates button.')
  }

  return (
    <>
      <header className="head">
        <h2>Updates</h2>
        <p>Post a short note when something new is ready on RGM. It shows on the Updates button in the shop.</p>
      </header>
      <label className="field">
        <span>Title</span>
        <input value={title} onChange={(event) => setTitle(event.target.value)} placeholder="New free templates" />
      </label>
      <label className="field">
        <span>Update</span>
        <textarea rows={4} value={body} onChange={(event) => setBody(event.target.value)} placeholder="What changed for users" />
      </label>
      <button type="button" className="btn" onClick={publish}>
        Post update
      </button>
      {note && <p className="lede">{note}</p>}
      <div className="stack">
        {rows.length === 0 && <p className="empty">No updates posted yet.</p>}
        {rows.map((item) => (
          <article key={item.id} className="card plain">
            <div>
              <strong>{item.title}</strong>
              <span>{new Date(item.at).toLocaleString()}</span>
              <span>{item.body}</span>
            </div>
            <button type="button" className="btn ghost" onClick={() => onChange(rows.filter((row) => row.id !== item.id))}>
              Remove
            </button>
          </article>
        ))}
      </div>
    </>
  )
}

export function NoticeDesk({ knownEmails = [] }: { knownEmails?: string[] }) {
  const freeSubject = 'New free templates on Royal Grand Market'
  const freeText =
    `New free templates are live on Royal Grand Market. Open Buy, sign in, and use code RGMFREE to download them.\n\n${PRODUCTION_ORIGIN}/`
  const [email, setEmail] = useState('')
  const [subject, setSubject] = useState(freeSubject)
  const [text, setText] = useState(freeText)
  const [note, setNote] = useState('')
  const [busy, setBusy] = useState(false)
  const emails = [...new Set(knownEmails.map((item) => item.trim().toLowerCase()).filter((item) => item.includes('@')))]

  return (
    <>
      <header className="head">
        <h2>Buyer email</h2>
        <p>Send a buyer a message about new free templates, or any other notice. Type an email, or pick one from people already on RGM.</p>
      </header>
      <div className="choice-row">
        <button
          type="button"
          className="on"
          onClick={() => {
            setSubject(freeSubject)
            setText(freeText)
          }}
        >
          Free template notice
        </button>
      </div>
      {emails.length > 0 && (
        <label className="field">
          <span>Known emails</span>
          <select
            value={emails.includes(email.trim().toLowerCase()) ? email.trim().toLowerCase() : ''}
            onChange={(event) => setEmail(event.target.value)}
          >
            <option value="">Choose an email</option>
            {emails.map((item) => (
              <option key={item} value={item}>
                {item}
              </option>
            ))}
          </select>
        </label>
      )}
      <label className="field">
        <span>Buyer email</span>
        <input type="email" value={email} onChange={(event) => setEmail(event.target.value)} placeholder="name@email.com" />
      </label>
      <label className="field">
        <span>Subject</span>
        <input value={subject} onChange={(event) => setSubject(event.target.value)} />
      </label>
      <label className="field">
        <span>Message</span>
        <textarea rows={6} value={text} onChange={(event) => setText(event.target.value)} placeholder="Write the notice" />
      </label>
      <button
        type="button"
        className="btn"
        disabled={busy}
        onClick={() => {
          setBusy(true)
          void sendUserNotice(email, subject, text)
            .then((result) => {
              setNote(result)
              if (result.startsWith('The message was sent')) setText(freeText)
            })
            .finally(() => setBusy(false))
        }}
      >
        Send to this email
      </button>
      {note && <p className="lede">{note}</p>}
    </>
  )
}

export function shopHoldNames(shops: ShopRecord[], holds: string[]) {
  return [...new Set([...holds, ...closedSellerNames(shops)])]
}

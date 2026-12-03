import { useMemo, useState } from 'react'
import {
  DISCOVER_CATEGORIES,
  cleanCreatorPosts,
  creatorPostsKey,
  emptyCreatorPosts,
  type CreatorPost,
} from '../creatorPosts'
import {
  cleanCreatorWebsites,
  creatorWebsitesKey,
  dnsVerificationRecord,
  emptyCreatorWebsites,
  isHttpsUrl,
  isWebsiteVerified,
  makeVerifyToken,
  metaVerificationTag,
  verifiedSiteForCreator,
  verifyWebsiteMeta,
  websitesForOwner,
  type CreatorWebsite,
} from '../creatorWebsites'
import {
  analyticsEventsKey,
  cleanAnalyticsEvents,
  emptyAnalyticsEvents,
  summarizeCreatorAnalytics,
  type AnalyticsRange,
} from '../creatorAnalytics'
import {
  cleanPinterestQueue,
  emptyPinterestQueue,
  pinterestQueueKey,
  suggestPinKeywords,
  type PinterestPinDraft,
} from '../pinterestPublish'
import { uploadOptimizedThumbnail } from '../imageOptimize'
import { readJson, useLive, writeJson } from '../control'
import { pushDocument } from '../supabaseClient'

export function CreatorGrowthPanel({
  email,
  handle,
  displayName,
  signedIn,
}: {
  email: string
  handle: string
  displayName?: string
  signedIn: boolean
}) {
  const sites = cleanCreatorWebsites(useLive(creatorWebsitesKey, emptyCreatorWebsites, { idle: true }))
  const events = cleanAnalyticsEvents(useLive(analyticsEventsKey, emptyAnalyticsEvents, { idle: true }))
  const posts = cleanCreatorPosts(useLive(creatorPostsKey, emptyCreatorPosts, { idle: true }))
  const pinDrafts = cleanPinterestQueue(useLive(pinterestQueueKey, emptyPinterestQueue, { idle: true }))
  const mineSites = websitesForOwner(sites, email)
  const cleanHandle = handle.replace(/^@/, '').toLowerCase()
  const verifiedSite = verifiedSiteForCreator(sites, email, cleanHandle)
  const myPosts = posts.filter((item) => item.creatorHandle === cleanHandle || item.creatorId === email.trim().toLowerCase())

  const [range, setRange] = useState<AnalyticsRange>('7d')
  const [note, setNote] = useState('')
  const [busy, setBusy] = useState(false)

  const [homeTitle, setHomeTitle] = useState('')
  const [homeDescription, setHomeDescription] = useState('')
  const [homeCategory, setHomeCategory] = useState('Templates')
  const [homeImage, setHomeImage] = useState('')
  const [homeProductId, setHomeProductId] = useState('')
  const [homeWebsite, setHomeWebsite] = useState('')
  const [homeLabel, setHomeLabel] = useState<'free' | 'premium' | 'inspiration'>('inspiration')

  const destination = (homeWebsite.trim() && isHttpsUrl(homeWebsite) ? homeWebsite.trim() : '') || verifiedSite?.url || ''

  const [siteName, setSiteName] = useState('')
  const [siteUrl, setSiteUrl] = useState('')
  const [siteCategory, setSiteCategory] = useState('Creator site')
  const [siteDescription, setSiteDescription] = useState('')
  const [method, setMethod] = useState<'meta' | 'dns'>('meta')

  const [pinTitle, setPinTitle] = useState('')
  const [pinDescription, setPinDescription] = useState('')
  const [pinImage, setPinImage] = useState('')
  const [pinDest, setPinDest] = useState('')

  const totals = useMemo(
    () => summarizeCreatorAnalytics(events, cleanHandle, range),
    [events, cleanHandle, range],
  )
  const myPinDrafts = pinDrafts.filter((item) => item.creatorHandle === cleanHandle)

  async function savePosts(next: CreatorPost[], message: string) {
    writeJson(creatorPostsKey, next)
    void pushDocument(creatorPostsKey, next)
    setNote(message)
  }

  async function uploadHomeImage(file: File | null | undefined) {
    if (!file || !file.type.startsWith('image/')) {
      setNote('Choose an image for your Home pin.')
      return
    }
    setBusy(true)
    try {
      const url = await uploadOptimizedThumbnail(`posts/${cleanHandle || 'creator'}/home`, file)
      if (!url) {
        setNote('Image upload failed. Sign in again and retry.')
        return
      }
      setHomeImage(url)
      setNote('Image uploaded — submit the pin next.')
    } finally {
      setBusy(false)
    }
  }

  async function submitHomePin() {
    if (!signedIn || !email) {
      setNote('Sign in to create a Home pin.')
      return
    }
    if (!cleanHandle) {
      setNote('Set your channel name first so your pin has a @handle.')
      return
    }
    if (!homeTitle.trim() || !homeImage.trim()) {
      setNote('Title and image are required for a Home pin.')
      return
    }
    if (!destination || !isHttpsUrl(destination)) {
      setNote('Connect & verify your website first (below). Pin taps send buyers to your site — like Pinterest.')
      return
    }
    const linkedVerified = mineSites.some((site) => isWebsiteVerified(site) && site.url === destination)
    if (!linkedVerified && destination !== verifiedSite?.url) {
      setNote('Use your verified connected website as the pin destination so traffic is trusted.')
      return
    }
    const row: CreatorPost = {
      id: `post-${Date.now().toString(36)}`,
      title: homeTitle.trim(),
      description: homeDescription.trim(),
      category: homeCategory.trim() || 'Templates',
      tags: [],
      imageUrl: homeImage.trim(),
      creatorId: email.trim().toLowerCase(),
      creatorName: (displayName || cleanHandle).trim() || cleanHandle,
      creatorHandle: cleanHandle,
      productId: homeProductId.trim() || undefined,
      websiteUrl: destination,
      label: homeLabel,
      status: 'pending',
      createdAt: new Date().toISOString(),
    }
    const others = posts.filter((item) => item.id !== row.id)
    await savePosts(
      [row, ...others],
      'Home pin submitted. After approval, taps open your website (Pinterest-style traffic).',
    )
    setHomeTitle('')
    setHomeDescription('')
    setHomeImage('')
    setHomeProductId('')
    setHomeWebsite('')
  }

  async function saveSites(next: CreatorWebsite[], message: string) {
    writeJson(creatorWebsitesKey, next)
    void pushDocument(creatorWebsitesKey, next)
    setNote(message)
  }

  async function addWebsite() {
    if (!signedIn || !email) {
      setNote('Sign in to connect a website.')
      return
    }
    if (!siteName.trim() || !isHttpsUrl(siteUrl)) {
      setNote('Name and https:// URL are required.')
      return
    }
    const row: CreatorWebsite = {
      id: `site-${Date.now().toString(36)}`,
      ownerEmail: email.trim().toLowerCase(),
      ownerId: '',
      name: siteName.trim(),
      url: siteUrl.trim(),
      category: siteCategory.trim() || 'Creator site',
      description: siteDescription.trim(),
      logoUrl: '',
      verifyMethod: method,
      verifyToken: makeVerifyToken(),
      createdAt: new Date().toISOString(),
    }
    await saveSites(
      [row, ...mineSites.filter((item) => item.id !== row.id), ...sites.filter((item) => item.ownerEmail !== email.trim().toLowerCase())],
      'Website saved — verify ownership next.',
    )
    setSiteName('')
    setSiteUrl('')
    setSiteDescription('')
  }

  async function runVerify(site: CreatorWebsite) {
    if (site.verifyMethod === 'dns') {
      setNote(`Add DNS TXT: ${dnsVerificationRecord(site.verifyToken)} — then re-check after DNS propagates.`)
      return
    }
    const result = await verifyWebsiteMeta(site)
    if (!result.ok) {
      setNote(result.message)
      return
    }
    const next = sites.map((item) =>
      item.id === site.id ? { ...item, verifiedAt: new Date().toISOString() } : item,
    )
    await saveSites(next, 'Website verified.')
  }

  async function queueExternalPinDraft() {
    if (!cleanHandle) {
      setNote('Set a creator handle in your profile first.')
      return
    }
    if (!pinTitle.trim() || !isHttpsUrl(pinImage) || !isHttpsUrl(pinDest)) {
      setNote('External Pin draft needs title plus https image and destination URL.')
      return
    }
    const draft: PinterestPinDraft = {
      id: `pin-${Date.now().toString(36)}`,
      creatorHandle: cleanHandle,
      title: pinTitle.trim(),
      description: pinDescription.trim(),
      destinationUrl: pinDest.trim(),
      imageUrl: pinImage.trim(),
      suggestedKeywords: suggestPinKeywords(pinTitle, pinDescription),
      status: 'draft',
      createdAt: new Date().toISOString(),
    }
    const current = cleanPinterestQueue(readJson(pinterestQueueKey, emptyPinterestQueue))
    writeJson(pinterestQueueKey, [draft, ...current])
    void pushDocument(pinterestQueueKey, [draft, ...current])
    setNote('External Pinterest draft saved (not auto-published).')
    setPinTitle('')
    setPinDescription('')
    setPinImage('')
    setPinDest('')
  }

  const websiteBlock = (
    <>
      <h3 className="subhead">1. Connect your website (required for pin traffic)</h3>
      <p className="lede tight">
        Add your HTTPS site and verify ownership. Approved Home pins send buyers to this URL when they tap the pin.
      </p>
      <label className="field">
        <span>Website name</span>
        <input value={siteName} onChange={(e) => setSiteName(e.target.value)} />
      </label>
      <label className="field">
        <span>HTTPS URL</span>
        <input value={siteUrl} onChange={(e) => setSiteUrl(e.target.value)} placeholder="https://" />
      </label>
      <label className="field">
        <span>Category</span>
        <input value={siteCategory} onChange={(e) => setSiteCategory(e.target.value)} />
      </label>
      <label className="field">
        <span>Description</span>
        <textarea value={siteDescription} onChange={(e) => setSiteDescription(e.target.value)} rows={2} />
      </label>
      <label className="field">
        <span>Verification method</span>
        <select value={method} onChange={(e) => setMethod(e.target.value as 'meta' | 'dns')}>
          <option value="meta">HTML meta tag</option>
          <option value="dns">DNS TXT</option>
        </select>
      </label>
      <button type="button" className="btn" onClick={() => void addWebsite()}>
        Save website
      </button>
      <ul className="desk-list" style={{ marginTop: 12 }}>
        {mineSites.map((site) => (
          <li key={site.id} className="desk-list-row">
            <div>
              <strong>
                {site.name} {site.verifiedAt ? '· verified' : '· unverified'}
              </strong>
              <p className="lede tight">{site.url}</p>
              {!site.verifiedAt ? (
                <p className="lede tight">
                  {site.verifyMethod === 'meta'
                    ? metaVerificationTag(site.verifyToken)
                    : dnsVerificationRecord(site.verifyToken)}
                </p>
              ) : null}
            </div>
            {!site.verifiedAt ? (
              <button type="button" className="text-btn" onClick={() => void runVerify(site)}>
                Check verification
              </button>
            ) : null}
          </li>
        ))}
      </ul>
    </>
  )

  return (
    <div className="creator-growth">
      <h2 className="subhead">Traffic, pins & analytics</h2>
      <p className="lede tight">
        Connect your website → publish Home pins → buyers tap pins and land on your site. Fair Discover rotation. RGM
        design stays original — we do not copy other brands. Traffic is never guaranteed.
      </p>

      {websiteBlock}

      <h3 className="subhead">2. Create Home pin (shows on Home after approval)</h3>
      <p className="lede tight">
        Upload an original pin image. After desk approval it appears on Home Discover. Tap opens{' '}
        <strong>your verified website</strong>.
      </p>
      {verifiedSite ? (
        <p className="lede tight">
          Destination website: <strong>{verifiedSite.url}</strong>
        </p>
      ) : (
        <p className="warn">No verified website yet — complete step 1 before submitting pins.</p>
      )}
      <label className="field">
        <span>Pin title</span>
        <input value={homeTitle} onChange={(e) => setHomeTitle(e.target.value)} placeholder="Weekly planner printable" />
      </label>
      <label className="field">
        <span>Short description</span>
        <textarea value={homeDescription} onChange={(e) => setHomeDescription(e.target.value)} rows={2} />
      </label>
      <label className="field">
        <span>Category</span>
        <select value={homeCategory} onChange={(e) => setHomeCategory(e.target.value)}>
          {DISCOVER_CATEGORIES.filter((item) => item !== 'All').map((item) => (
            <option key={item} value={item}>
              {item}
            </option>
          ))}
        </select>
      </label>
      <label className="field">
        <span>Label</span>
        <select value={homeLabel} onChange={(e) => setHomeLabel(e.target.value as typeof homeLabel)}>
          <option value="inspiration">inspiration</option>
          <option value="free">free</option>
          <option value="premium">premium</option>
        </select>
      </label>
      <label className="field">
        <span>Image URL</span>
        <input value={homeImage} onChange={(e) => setHomeImage(e.target.value)} placeholder="https://… or upload below" />
      </label>
      <label className="btn" style={{ cursor: busy ? 'wait' : 'pointer', marginBottom: 10 }}>
        Upload pin image
        <input
          className="file-input"
          type="file"
          accept="image/*"
          disabled={busy}
          onChange={(e) => {
            const file = e.target.files?.[0]
            e.target.value = ''
            void uploadHomeImage(file)
          }}
        />
      </label>
      <label className="field">
        <span>RGM product id (optional)</span>
        <input value={homeProductId} onChange={(e) => setHomeProductId(e.target.value)} placeholder="listing id" />
      </label>
      <label className="field">
        <span>Destination website (defaults to your verified site)</span>
        <input
          value={homeWebsite || verifiedSite?.url || ''}
          onChange={(e) => setHomeWebsite(e.target.value)}
          placeholder="https://your-site.com"
        />
      </label>
      <button type="button" className="btn" disabled={busy} onClick={() => void submitHomePin()}>
        Submit Home pin for review
      </button>
      {myPosts.length > 0 ? (
        <ul className="desk-list" style={{ marginTop: 12 }}>
          {myPosts.slice(0, 12).map((item) => (
            <li key={item.id} className="desk-list-row">
              <div>
                <strong>
                  {item.title} · {item.status}
                </strong>
                <p className="lede tight">
                  {item.status === 'approved'
                    ? 'Live on Home Discover'
                    : item.status === 'pending'
                      ? 'Waiting for desk approval'
                      : item.status}
                </p>
              </div>
            </li>
          ))}
        </ul>
      ) : null}

      <h3 className="subhead">Your analytics</h3>
      <div className="chips" role="tablist" aria-label="Analytics range">
        {(['today', '7d', '30d', '90d'] as AnalyticsRange[]).map((item) => (
          <button key={item} type="button" className={range === item ? 'on' : ''} onClick={() => setRange(item)}>
            {item === 'today' ? 'Today' : item === '7d' ? 'Last 7 days' : item === '30d' ? 'Last 30 days' : 'Last 90 days'}
          </button>
        ))}
      </div>
      <div className="stat-grid">
        <div>
          <strong>{totals.impressions}</strong>
          <span>Impressions</span>
        </div>
        <div>
          <strong>{totals.views}</strong>
          <span>Views</span>
        </div>
        <div>
          <strong>{totals.saves}</strong>
          <span>Saves</span>
        </div>
        <div>
          <strong>{totals.productClicks}</strong>
          <span>Product visits</span>
        </div>
        <div>
          <strong>{totals.websiteClicks}</strong>
          <span>Website clicks</span>
        </div>
        <div>
          <strong>{totals.videoViews}</strong>
          <span>Video views</span>
        </div>
        <div>
          <strong>{totals.freeDownloads}</strong>
          <span>Free downloads</span>
        </div>
        <div>
          <strong>{totals.marketplaceClicks}</strong>
          <span>Marketplace clicks</span>
        </div>
      </div>
      <p className="lede tight">Numbers update when people see/save your Home pins or click through. Bot spam is filtered.</p>

      <h3 className="subhead">External Pinterest draft (optional)</h3>
      <p className="lede tight">Separate from Home pins. Draft only — not marked published without official API success.</p>
      <label className="field">
        <span>Pin title</span>
        <input value={pinTitle} onChange={(e) => setPinTitle(e.target.value)} />
      </label>
      <label className="field">
        <span>Description</span>
        <textarea value={pinDescription} onChange={(e) => setPinDescription(e.target.value)} rows={2} />
      </label>
      <label className="field">
        <span>Image https (2:3 preferred)</span>
        <input value={pinImage} onChange={(e) => setPinImage(e.target.value)} />
      </label>
      <label className="field">
        <span>Destination URL</span>
        <input value={pinDest} onChange={(e) => setPinDest(e.target.value)} placeholder="https://royalgrandmarket.com/…" />
      </label>
      <button type="button" className="btn" onClick={() => void queueExternalPinDraft()}>
        Save external Pin draft
      </button>
      {myPinDrafts.length > 0 ? (
        <ul className="desk-list" style={{ marginTop: 12 }}>
          {myPinDrafts.slice(0, 6).map((pin) => (
            <li key={pin.id} className="desk-list-row">
              <div>
                <strong>
                  {pin.title} · {pin.status}
                </strong>
                <p className="lede tight">{pin.destinationUrl}</p>
              </div>
            </li>
          ))}
        </ul>
      ) : null}

      {note ? <p className="lede">{note}</p> : null}
    </div>
  )
}

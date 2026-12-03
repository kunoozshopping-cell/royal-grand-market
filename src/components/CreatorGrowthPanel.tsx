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

type GrowthTab = 'overview' | 'website' | 'pins' | 'analytics' | 'drafts'

function pct(num: number, den: number) {
  if (!den) return '—'
  return `${((num / den) * 100).toFixed(1)}%`
}

function hostOf(url: string) {
  try {
    return new URL(url).hostname.replace(/^www\./, '')
  } catch {
    return url
  }
}

async function copyText(text: string) {
  try {
    await navigator.clipboard.writeText(text)
    return true
  } catch {
    return false
  }
}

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
  const myPosts = posts.filter(
    (item) => item.creatorHandle === cleanHandle || item.creatorId === email.trim().toLowerCase(),
  )
  const livePins = myPosts.filter((item) => item.status === 'approved')
  const pendingPins = myPosts.filter((item) => item.status === 'pending')

  const [tab, setTab] = useState<GrowthTab>(() => (verifiedSite ? 'pins' : 'overview'))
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

  const destination =
    (homeWebsite.trim() && isHttpsUrl(homeWebsite) ? homeWebsite.trim() : '') || verifiedSite?.url || ''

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

  const steps = [
    {
      id: 'site',
      label: 'Website connected',
      done: mineSites.length > 0,
      hint: 'Add your HTTPS site',
    },
    {
      id: 'verify',
      label: 'Ownership verified',
      done: Boolean(verifiedSite),
      hint: 'Meta tag or DNS',
    },
    {
      id: 'pin',
      label: 'Home pin submitted',
      done: myPosts.length > 0,
      hint: 'Send for desk review',
    },
    {
      id: 'live',
      label: 'Live on Discover',
      done: livePins.length > 0,
      hint: 'After approval',
    },
  ] as const
  const doneCount = steps.filter((item) => item.done).length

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
      setNote('Connect & verify your website first. Pin taps send buyers to your site.')
      setTab('website')
      return
    }
    const linkedVerified = mineSites.some((site) => isWebsiteVerified(site) && site.url === destination)
    if (!linkedVerified && destination !== verifiedSite?.url) {
      setNote('Use your verified connected website as the pin destination so traffic is trusted.')
      setTab('website')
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
      'Home pin submitted. After approval, taps open your website.',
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
      [
        row,
        ...mineSites.filter((item) => item.id !== row.id),
        ...sites.filter((item) => item.ownerEmail !== email.trim().toLowerCase()),
      ],
      'Website saved — copy the verification code and check ownership next.',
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
    await saveSites(next, 'Website verified — you can create Home pins now.')
    setTab('pins')
  }

  async function queueExternalPinDraft() {
    if (!cleanHandle) {
      setNote('Set a creator handle in your profile first.')
      return
    }
    if (!pinTitle.trim() || !isHttpsUrl(pinImage) || !isHttpsUrl(pinDest)) {
      setNote('External draft needs title plus https image and destination URL.')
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
    setNote('External draft saved (not auto-published).')
    setPinTitle('')
    setPinDescription('')
    setPinImage('')
    setPinDest('')
  }

  const tabs: { id: GrowthTab; label: string }[] = [
    { id: 'overview', label: 'Overview' },
    { id: 'website', label: 'Website' },
    { id: 'pins', label: 'Home pins' },
    { id: 'analytics', label: 'Analytics' },
    { id: 'drafts', label: 'Drafts' },
  ]

  return (
    <div className="creator-growth growth-studio" dir="ltr" lang="en">
      <header className="growth-hero">
        <div>
          <p className="growth-kicker">Creator growth studio</p>
          <h2 className="subhead">Traffic tools</h2>
          <p className="lede tight">
            Connect your site, publish Home pins, and send buyers to your website. Fair Discover rotation — traffic is
            never guaranteed.
          </p>
        </div>
        <div className="growth-progress" aria-label={`Setup ${doneCount} of ${steps.length} complete`}>
          <strong>
            {doneCount}/{steps.length}
          </strong>
          <span>setup</span>
        </div>
      </header>

      <ol className="growth-checklist">
        {steps.map((step, index) => (
          <li key={step.id} className={step.done ? 'done' : ''}>
            <span className="growth-step-num">{step.done ? '✓' : index + 1}</span>
            <div>
              <strong>{step.label}</strong>
              <span>{step.hint}</span>
            </div>
          </li>
        ))}
      </ol>

      <div className="growth-tabs" role="tablist" aria-label="Growth tools">
        {tabs.map((item) => (
          <button
            key={item.id}
            type="button"
            role="tab"
            aria-selected={tab === item.id}
            className={tab === item.id ? 'on' : ''}
            onClick={() => setTab(item.id)}
          >
            {item.label}
          </button>
        ))}
      </div>

      {note ? (
        <p className="growth-note" role="status">
          {note}
        </p>
      ) : null}

      {tab === 'overview' ? (
        <section className="growth-panel">
          <div className="growth-kpi-row">
            <div>
              <strong>{totals.websiteClicks}</strong>
              <span>Website clicks · {range === 'today' ? 'today' : range}</span>
            </div>
            <div>
              <strong>{livePins.length}</strong>
              <span>Live pins</span>
            </div>
            <div>
              <strong>{pendingPins.length}</strong>
              <span>In review</span>
            </div>
            <div>
              <strong>{pct(totals.websiteClicks, totals.impressions)}</strong>
              <span>Click-through</span>
            </div>
          </div>
          <div className="growth-quick">
            {!verifiedSite ? (
              <button type="button" className="btn" onClick={() => setTab('website')}>
                Connect & verify website
              </button>
            ) : (
              <button type="button" className="btn" onClick={() => setTab('pins')}>
                Create Home pin
              </button>
            )}
            <button type="button" className="text-btn" onClick={() => setTab('analytics')}>
              Open analytics
            </button>
          </div>
          {verifiedSite ? (
            <p className="lede tight">
              Verified destination: <strong>{hostOf(verifiedSite.url)}</strong>
            </p>
          ) : (
            <p className="warn">Verify a website first — pin taps only open trusted destinations.</p>
          )}
        </section>
      ) : null}

      {tab === 'website' ? (
        <section className="growth-panel">
          <h3 className="subhead">Connect your website</h3>
          <p className="lede tight">
            Buyers who tap your approved Home pin open this HTTPS URL. Verify ownership with a meta tag or DNS TXT.
          </p>
          <div className="growth-form-grid">
            <label className="field">
              <span>Website name</span>
              <input value={siteName} onChange={(e) => setSiteName(e.target.value)} placeholder="My planner shop" />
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
              <span>Verification</span>
              <select value={method} onChange={(e) => setMethod(e.target.value as 'meta' | 'dns')}>
                <option value="meta">HTML meta tag</option>
                <option value="dns">DNS TXT</option>
              </select>
            </label>
          </div>
          <label className="field">
            <span>Short description</span>
            <textarea value={siteDescription} onChange={(e) => setSiteDescription(e.target.value)} rows={2} />
          </label>
          <button type="button" className="btn" onClick={() => void addWebsite()}>
            Save website
          </button>

          <ul className="growth-site-list">
            {mineSites.map((site) => {
              const verified = Boolean(site.verifiedAt)
              const code =
                site.verifyMethod === 'meta'
                  ? metaVerificationTag(site.verifyToken)
                  : dnsVerificationRecord(site.verifyToken)
              return (
                <li key={site.id} className={`growth-site-card ${verified ? 'is-verified' : ''}`}>
                  <div className="growth-site-top">
                    <div>
                      <strong>{site.name}</strong>
                      <p className="lede tight">{site.url}</p>
                    </div>
                    <span className={`growth-badge ${verified ? 'ok' : 'wait'}`}>
                      {verified ? 'Verified' : 'Needs verify'}
                    </span>
                  </div>
                  {!verified ? (
                    <>
                      <code className="growth-code">{code}</code>
                      <div className="growth-site-actions">
                        <button
                          type="button"
                          className="text-btn"
                          onClick={() =>
                            void copyText(code).then((ok) => setNote(ok ? 'Verification code copied.' : 'Copy failed.'))
                          }
                        >
                          Copy code
                        </button>
                        <button type="button" className="btn" onClick={() => void runVerify(site)}>
                          Check verification
                        </button>
                      </div>
                    </>
                  ) : (
                    <p className="lede tight">Ready for Home pin traffic → {hostOf(site.url)}</p>
                  )}
                </li>
              )
            })}
          </ul>
          {mineSites.length === 0 ? <p className="lede tight">No websites yet — add your first HTTPS site above.</p> : null}
        </section>
      ) : null}

      {tab === 'pins' ? (
        <section className="growth-panel">
          <h3 className="subhead">Create Home pin</h3>
          <p className="lede tight">
            After desk approval the pin appears on Home Discover. Tap opens your verified website.
          </p>
          {verifiedSite ? (
            <p className="growth-dest">
              Destination <strong>{hostOf(verifiedSite.url)}</strong>
            </p>
          ) : (
            <p className="warn">
              No verified website yet.{' '}
              <button type="button" className="text-btn" onClick={() => setTab('website')}>
                Connect website
              </button>
            </p>
          )}

          <div className="growth-pin-compose">
            <div className="growth-pin-preview" aria-hidden={!homeImage}>
              {homeImage ? <img src={homeImage} alt="" /> : <span>2:3 preview</span>}
            </div>
            <div className="growth-pin-fields">
              <label className="field">
                <span>Pin title</span>
                <input
                  value={homeTitle}
                  onChange={(e) => setHomeTitle(e.target.value)}
                  placeholder="Weekly planner printable"
                />
              </label>
              <label className="field">
                <span>Short description</span>
                <textarea value={homeDescription} onChange={(e) => setHomeDescription(e.target.value)} rows={2} />
              </label>
              <div className="growth-form-grid">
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
                    <option value="inspiration">Inspiration</option>
                    <option value="free">Free</option>
                    <option value="premium">Premium</option>
                  </select>
                </label>
              </div>
              <label className="field">
                <span>Image URL</span>
                <input
                  value={homeImage}
                  onChange={(e) => setHomeImage(e.target.value)}
                  placeholder="https://… or upload"
                />
              </label>
              <label className="btn growth-upload" style={{ cursor: busy ? 'wait' : 'pointer' }}>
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
                <input
                  value={homeProductId}
                  onChange={(e) => setHomeProductId(e.target.value)}
                  placeholder="listing id"
                />
              </label>
              <label className="field">
                <span>Destination (defaults to verified site)</span>
                <input
                  value={homeWebsite || verifiedSite?.url || ''}
                  onChange={(e) => setHomeWebsite(e.target.value)}
                  placeholder="https://your-site.com"
                />
              </label>
              <button type="button" className="btn" disabled={busy} onClick={() => void submitHomePin()}>
                Submit Home pin for review
              </button>
            </div>
          </div>

          {myPosts.length > 0 ? (
            <ul className="growth-pin-list">
              {myPosts.slice(0, 12).map((item) => (
                <li key={item.id}>
                  <img src={item.imageUrl} alt="" />
                  <div>
                    <strong>{item.title}</strong>
                    <p className="lede tight">
                      {item.status === 'approved'
                        ? 'Live on Home Discover'
                        : item.status === 'pending'
                          ? 'Waiting for desk approval'
                          : item.status}
                      {item.websiteUrl ? ` · ${hostOf(item.websiteUrl)}` : ''}
                    </p>
                  </div>
                  <span className={`growth-badge ${item.status === 'approved' ? 'ok' : 'wait'}`}>{item.status}</span>
                </li>
              ))}
            </ul>
          ) : null}
        </section>
      ) : null}

      {tab === 'analytics' ? (
        <section className="growth-panel">
          <h3 className="subhead">Performance</h3>
          <div className="chips growth-range" role="tablist" aria-label="Analytics range">
            {(['today', '7d', '30d', '90d'] as AnalyticsRange[]).map((item) => (
              <button
                key={item}
                type="button"
                className={range === item ? 'on' : ''}
                onClick={() => setRange(item)}
              >
                {item === 'today'
                  ? 'Today'
                  : item === '7d'
                    ? '7 days'
                    : item === '30d'
                      ? '30 days'
                      : '90 days'}
              </button>
            ))}
          </div>
          <div className="stat-grid growth-stats">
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
              <strong>{totals.websiteClicks}</strong>
              <span>Website clicks</span>
            </div>
            <div>
              <strong>{totals.productClicks}</strong>
              <span>Product visits</span>
            </div>
            <div>
              <strong>{totals.marketplaceClicks}</strong>
              <span>Marketplace clicks</span>
            </div>
            <div>
              <strong>{totals.videoViews}</strong>
              <span>Video views</span>
            </div>
            <div>
              <strong>{totals.freeDownloads}</strong>
              <span>Free downloads</span>
            </div>
          </div>
          <div className="growth-rate-row">
            <div>
              <strong>{pct(totals.websiteClicks, totals.impressions)}</strong>
              <span>Site CTR</span>
            </div>
            <div>
              <strong>{pct(totals.saves, totals.impressions)}</strong>
              <span>Save rate</span>
            </div>
            <div>
              <strong>{pct(totals.productClicks, totals.views || totals.impressions)}</strong>
              <span>Product CTR</span>
            </div>
          </div>
          <p className="lede tight">Updates when people see, save, or click your pins. Bot spam is filtered.</p>
        </section>
      ) : null}

      {tab === 'drafts' ? (
        <section className="growth-panel">
          <h3 className="subhead">External pin drafts</h3>
          <p className="lede tight">
            Optional drafts for outside publishing tools. Separate from Home pins — never marked published without
            official API success.
          </p>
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
            <input
              value={pinDest}
              onChange={(e) => setPinDest(e.target.value)}
              placeholder="https://royalgrandmarket.com/…"
            />
          </label>
          <button type="button" className="btn" onClick={() => void queueExternalPinDraft()}>
            Save external draft
          </button>
          {myPinDrafts.length > 0 ? (
            <ul className="desk-list" style={{ marginTop: 12 }}>
              {myPinDrafts.slice(0, 8).map((pin) => (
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
        </section>
      ) : null}
    </div>
  )
}

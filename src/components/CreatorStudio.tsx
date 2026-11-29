import { useEffect, useRef, useState } from 'react'
import { defaultRules, readJson, rulesKey } from '../control'
import {
  channelSubscribers,
  channelWatchHours,
  hourGoal,
  money,
  subGoal,
  templateEarnings,
  type StudioFilm,
  type Uploaded,
  type VideoChapter,
} from '../data'
import { saveFilmFile } from '../filmStore'
import { fileCopyright, hashFileBytes } from '../governance'
import { publishSharedVideo, uploadPublicFile } from '../mediaSync'
import { uploadOptimizedThumbnail } from '../imageOptimize'
import { warnCopyrightSeller } from '../sellerMail'
import { countriesFor, duplicateUploadIds, useWatchLog, viewsFor } from '../watchLog'
import { RgmBadge } from './FilmClip'
import { Icon } from './ui'

export type EscrowStatus = 'Pending approval' | 'Funds escrowed' | 'Paid'

export type Sponsorship = {
  id: string
  brand: string
  budget: number
  deliverable: string
  brief: string
  escrow: EscrowStatus
  draft: string
  deposited: boolean
  note: string
}

export const platformFee = 0.1

export function splitPayout(budget: number) {
  const rules = readJson(rulesKey, defaultRules)
  const rate = (rules.commissionPercent ?? platformFee * 100) / 100
  const fee = Math.round(budget * rate)
  return { fee, net: budget - fee }
}

export const dealsKey = 'rgm-brand-deals'

export const starterDeals: Sponsorship[] = []

export const campaignGoals = ['Drive website traffic', 'Promote shop asset', 'Video mention sponsorship'] as const
export const campaignTags = ['Tech', 'Apps', 'Design templates', 'Music'] as const
export const budgetPresets = [10, 25, 50, 100] as const
export const minimumBudget = 10

export type CampaignGoal = (typeof campaignGoals)[number]

export type AdState = 'waiting' | 'approved' | 'live'

export type Campaign = {
  id: string
  name: string
  website: string
  pics: string[]
  budget: number
  goal: CampaignGoal
  tags: string[]
  cta: string
  destination: string
  impressions: number
  clicks: number
  spent: number
  status: AdState
  paid: boolean
}

export const starterAds: Campaign[] = []

export function adRuns(ad: Campaign) {
  return ad.status === 'live' && ad.paid
}

export function adLabel(ad: Campaign) {
  if (adRuns(ad)) return 'Live'
  if (ad.paid) return 'Payment confirmed · waiting for approval'
  if (ad.status === 'approved') return 'Approved · waiting for payment'
  return 'Waiting for approval'
}

export function reviewAd(ad: Campaign, status: 'waiting' | 'approved'): Campaign {
  if (status === 'waiting') return { ...ad, status: 'waiting', impressions: 0, clicks: 0, spent: 0 }
  if (!ad.paid) return { ...ad, status: 'approved', impressions: 0, clicks: 0, spent: 0 }
  return startAd({ ...ad, status: 'approved', paid: true })
}

export function confirmAdPayment(ad: Campaign): Campaign {
  if (ad.status === 'waiting') return { ...ad, paid: true, impressions: 0, clicks: 0, spent: 0 }
  return startAd({ ...ad, paid: true, status: 'approved' })
}

function startAd(ad: Campaign): Campaign {
  return {
    ...ad,
    status: 'live',
    paid: true,
    impressions: 0,
    clicks: 0,
    spent: 0,
  }
}

function pickImage(onUrl: (url: string) => void) {
  const input = document.createElement('input')
  input.type = 'file'
  input.accept = 'image/*'
  input.onchange = () => {
    const file = input.files?.[0]
    if (!file) return
    const reader = new FileReader()
    reader.onload = () => onUrl(String(reader.result))
    reader.readAsDataURL(file)
  }
  input.click()
}

function frameFromVideo(file: File, wide: boolean, onUrl: (url: string) => void) {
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
    canvas.width = wide ? 640 : 360
    canvas.height = wide ? 360 : 640
    const context = canvas.getContext('2d')
    if (context) context.drawImage(video, 0, 0, canvas.width, canvas.height)
    onUrl(canvas.toDataURL('image/jpeg', 0.82))
    URL.revokeObjectURL(url)
  }
}

function tagList(value: string) {
  return value
    .split(/[#,\s]+/)
    .map((tag) => tag.trim())
    .filter(Boolean)
    .slice(0, 8)
}

function PanelHead({ title, onBack }: { title: string; onBack: () => void }) {
  return (
    <header className="topbar pay-top">
      <button type="button" className="icon-btn" aria-label="Back" onClick={onBack}>
        <Icon name="back" size={18} />
      </button>
      <h1 className="page-title">{title}</h1>
    </header>
  )
}

export function filmFromUpload(video: Uploaded): StudioFilm {
  return {
    id: video.id,
    title: video.title,
    kind: video.kind,
    views: video.views ?? 0,
    likes: video.likes ?? 0,
    retention: video.retention ?? 0,
    revenue: video.revenue ?? 0,
    impressions: video.impressions ?? 0,
    watchHours: video.watchHours ?? 0,
    uploadedAt: video.uploadedAt ?? 'Today',
    thumb: video.thumb,
    description: video.description,
    tags: video.tags,
    linkedTitle: video.linkedTitle,
  }
}

export function MonetizationCard({ applied, onApply }: { applied: boolean; onApply: () => void }) {
  const subWidth = Math.min(100, Math.round((channelSubscribers / subGoal) * 100))
  const hourWidth = Math.min(100, Math.round((channelWatchHours / hourGoal) * 100))
  const ready = channelSubscribers >= subGoal && channelWatchHours >= hourGoal
  const badge = Math.min(subWidth, hourWidth)

  return (
    <article className="glass-card monetize-card">
      <p className="step">Monetization</p>
      <div className="meter">
        <div className="meter-top">
          <strong>Subscribers</strong>
          <span>
            {channelSubscribers.toLocaleString()} / {subGoal.toLocaleString()}
          </span>
        </div>
        <span className="bar">
          <i style={{ width: `${subWidth}%` }} />
        </span>
      </div>
      <div className="meter">
        <div className="meter-top">
          <strong>Watch hours</strong>
          <span>
            {channelWatchHours.toLocaleString()} / {hourGoal.toLocaleString()}
          </span>
        </div>
        <span className="bar">
          <i style={{ width: `${hourWidth}%` }} />
        </span>
      </div>
      <button type="button" className="btn-primary btn-block" disabled={!ready || applied} onClick={onApply}>
        {applied ? 'Application sent' : ready ? 'Apply for monetization' : `Apply for monetization · ${badge}%`}
      </button>
      <p className="lede tight">Both targets must be met. The button stays off until then.</p>
    </article>
  )
}

export function VideoCard({
  film,
  duplicate = false,
  onDelete,
}: {
  film: StudioFilm
  duplicate?: boolean
  onDelete?: (id: string) => void
}) {
  return (
    <article className="studio-card">
      <span className="thumb-frame">
        {film.thumb ? <img src={film.thumb} alt="" /> : <span className="ph">{film.kind}</span>}
        <RgmBadge />
      </span>
      <div>
        <strong>{film.title}</strong>
        <span>
          <em className="kind-badge">{film.kind === 'Short' ? 'Short' : 'Long'}</em>
          {film.uploadedAt}
        </span>
        <p className="metric-row">
          <span>{film.views.toLocaleString()} views</span>
          <span>{film.likes.toLocaleString()} likes</span>
          <span>{film.retention}% kept</span>
          <span>{money(film.revenue)}</span>
        </p>
        {film.linkedTitle && <span>Linked · {film.linkedTitle}</span>}
        {onDelete && (
          <button type="button" className="btn-line" onClick={() => onDelete(film.id)}>
            {duplicate ? 'Delete duplicate' : 'Delete video'}
          </button>
        )}
      </div>
    </article>
  )
}

export function StudioShelf({ films, onDelete }: { films: StudioFilm[]; onDelete?: (id: string) => void }) {
  const [kind, setKind] = useState<StudioFilm['kind']>('Long')
  const hits = useWatchLog()
  const rows = films.filter((film) => film.kind === kind)
  const duplicates = duplicateUploadIds(rows)
  const views = rows.reduce((sum, film) => sum + viewsFor(film.id, hits), 0)
  const earned = rows.reduce((sum, film) => sum + film.revenue, 0)
  const countries = countriesFor(
    rows.map((film) => film.id),
    hits,
  )

  return (
    <>
      <div className="seg">
        <button type="button" className={kind === 'Short' ? 'on' : ''} onClick={() => setKind('Short')}>
          Shorts
        </button>
        <button type="button" className={kind === 'Long' ? 'on' : ''} onClick={() => setKind('Long')}>
          Long
        </button>
      </div>
      <div className="stats">
        <div>
          <strong>{rows.length}</strong>
          <span>{kind === 'Short' ? 'Shorts' : 'Long'}</span>
        </div>
        <div>
          <strong>{views.toLocaleString()}</strong>
          <span>Views</span>
        </div>
        <div>
          <strong>{money(earned)}</strong>
          <span>Earnings</span>
        </div>
      </div>
      <h2 className="subhead">Countries</h2>
      {countries.length === 0 ? (
        <p className="lede tight">No country views yet. A view is counted when someone watches the video.</p>
      ) : (
        <div className="people">
          {countries.map((country) => (
            <div key={country.name} className="person">
              <p>
                <strong>{country.name}</strong>
                <span>
                  {country.views.toLocaleString()} {country.views === 1 ? 'view' : 'views'}
                </span>
              </p>
            </div>
          ))}
        </div>
      )}
      {rows.length === 0 ? (
        <div className="notice">No {kind === 'Short' ? 'shorts' : 'long videos'} yet.</div>
      ) : kind === 'Short' ? (
        <div className="view-grid">
          {rows.map((film) => {
            const count = viewsFor(film.id, hits)
            return (
              <article key={film.id} aria-label={`${film.title}, ${count.toLocaleString()} ${count === 1 ? 'view' : 'views'}`}>
                {film.thumb ? <img src={film.thumb} alt="" /> : <span className="ph">Short</span>}
                <em>
                  <Icon name="play" size={12} />
                  {count.toLocaleString()}
                </em>
                {onDelete && (
                  <button type="button" aria-label={`Delete ${film.title}`} onClick={() => onDelete(film.id)}>
                    Delete
                  </button>
                )}
              </article>
            )
          })}
        </div>
      ) : (
        <div className="long-grid">
          {rows.map((film) => {
            const count = viewsFor(film.id, hits)
            return (
              <article key={film.id} className="long-tile" aria-label={`${film.title}, ${count.toLocaleString()} ${count === 1 ? 'view' : 'views'}`}>
                <div className="vthumb">
                  {film.thumb ? <img src={film.thumb} alt="" /> : <span className="ph">Long</span>}
                </div>
                <strong>{film.title}</strong>
                <span>
                  {count.toLocaleString()} {count === 1 ? 'view' : 'views'}
                  {film.uploadedAt ? ` · ${film.uploadedAt}` : ''}
                </span>
                {onDelete && (
                  <button type="button" className="btn-line" onClick={() => onDelete(film.id)}>
                    {duplicates.has(film.id) ? 'Delete duplicate' : 'Delete video'}
                  </button>
                )}
              </article>
            )
          })}
        </div>
      )}
    </>
  )
}

export function VideoLibrary({
  films,
  onBack,
  onDelete,
}: {
  films: StudioFilm[]
  onBack: () => void
  onDelete?: (id: string) => void
}) {
  return (
    <>
      <PanelHead title="Your videos" onBack={onBack} />
      <div className="detail-body">
        <StudioShelf films={films} onDelete={onDelete} />
      </div>
    </>
  )
}

export function ChannelAnalytics({
  films,
  applied,
  onApply,
  onBack,
}: {
  films: StudioFilm[]
  applied: boolean
  onApply: () => void
  onBack: () => void
}) {
  const hits = useWatchLog()
  const impressions = films.reduce((sum, film) => sum + film.impressions, 0)
  const views = films.reduce((sum, film) => sum + film.views, 0)
  const adEarnings = films.reduce((sum, film) => sum + film.revenue, 0)
  const ctr = impressions === 0 ? 0 : Math.round((views / impressions) * 1000) / 10
  const countries = countriesFor(
    films.map((film) => film.id),
    hits,
  )

  return (
    <>
      <PanelHead title="Analytics" onBack={onBack} />
      <div className="detail-body">
        <MonetizationCard applied={applied} onApply={onApply} />
        <div className="stats">
          <div>
            <strong>{impressions.toLocaleString()}</strong>
            <span>Impressions</span>
          </div>
          <div>
            <strong>{ctr}%</strong>
            <span>CTR</span>
          </div>
          <div>
            <strong>{channelWatchHours.toLocaleString()}</strong>
            <span>Watch hours</span>
          </div>
        </div>
        <h2 className="subhead">Impressions this week</h2>
        <p className="lede tight">No weekly impressions yet. A view is counted when someone watches a video.</p>
        <h2 className="subhead">Earnings</h2>
        <div className="stats">
          <div>
            <strong>{money(adEarnings)}</strong>
            <span>Ads</span>
          </div>
          <div>
            <strong>{money(templateEarnings)}</strong>
            <span>Templates</span>
          </div>
          <div>
            <strong>{money(adEarnings + templateEarnings)}</strong>
            <span>Total</span>
          </div>
        </div>
        <h2 className="subhead">Countries</h2>
        {countries.length === 0 ? (
          <p className="lede tight">No country views yet. A view is counted when someone watches the video.</p>
        ) : (
          <div className="people">
            {countries.map((country) => (
              <div key={country.name} className="person">
                <p>
                  <strong>{country.name}</strong>
                  <span>
                    {country.views.toLocaleString()} {country.views === 1 ? 'view' : 'views'}
                  </span>
                </p>
              </div>
            ))}
          </div>
        )}
        <h2 className="subhead">Each video</h2>
        {films.length === 0 ? (
          <div className="notice">Nothing to chart yet.</div>
        ) : (
          films.map((film) => <VideoCard key={film.id} film={film} />)
        )}
      </div>
    </>
  )
}

export function BrandDeals({
  deals,
  wallet,
  onSubmit,
  onApprove,
  onRevise,
  onBack,
}: {
  deals: Sponsorship[]
  wallet: number
  onSubmit: (id: string, draft: string) => void
  onApprove: (id: string) => void
  onRevise: (id: string) => void
  onBack: () => void
}) {
  const [drafts, setDrafts] = useState<Record<string, string>>({})

  return (
    <>
      <PanelHead title="Brand deals" onBack={onBack} />
      <div className="detail-body">
        <article className="pay-card">
          <span>RGM wallet</span>
          <strong>{money(wallet)}</strong>
          <p>A brand deposits the full amount in RGM escrow before a proposal can be sent. Approval keeps 10% and pays you the rest.</p>
        </article>
        {deals.length === 0 ? (
          <div className="notice">No brand proposals yet.</div>
        ) : (
          deals.map((deal) => {
            const draft = drafts[deal.id] ?? deal.draft
            const payout = splitPayout(deal.budget)
            return (
              <article key={deal.id} className="glass-card">
                <p className="step">{deal.brand}</p>
                <strong className="deal-budget">{money(deal.budget)}</strong>
                <p className="escrow" data-state={deal.escrow}>
                  {deal.escrow}
                </p>
                <p className="lede tight">{deal.deliverable}</p>
                <p className="lede tight">{deal.brief}</p>
                {!deal.deposited ? (
                  <p className="lede tight">This proposal is held. The brand has not deposited funds in RGM escrow.</p>
                ) : deal.escrow === 'Paid' ? (
                  <>
                    <p className="lede tight">Draft · {deal.draft}</p>
                    <p className="lede tight">
                      {money(deal.budget)} deal · {money(payout.fee)} RGM fee · {money(payout.net)} paid to your wallet
                    </p>
                  </>
                ) : deal.escrow === 'Pending approval' ? (
                  <>
                    <p className="lede tight">Draft · {deal.draft}</p>
                    <p className="lede tight">Funds are still in escrow while the brand reviews this draft.</p>
                    {deal.note && <p className="lede tight">{deal.note}</p>}
                    <div className="review-row">
                      <button type="button" className="btn-primary" onClick={() => onApprove(deal.id)}>
                        Approve
                      </button>
                      <button type="button" className="btn-line" onClick={() => onRevise(deal.id)}>
                        Request revision
                      </button>
                    </div>
                  </>
                ) : (
                  <form
                    onSubmit={(event) => {
                      event.preventDefault()
                      if (!draft.trim() || !draft.trim().startsWith('https://')) return
                      onSubmit(deal.id, draft.trim())
                    }}
                  >
                    <p className="lede tight">Escrow deposit received. Send the draft link for review.</p>
                    {deal.note && <p className="lede tight">{deal.note}</p>}
                    <label className="field">
                      <span>Draft link</span>
                      <input
                        value={draft}
                        onChange={(event) => setDrafts((current) => ({ ...current, [deal.id]: event.target.value }))}
                        placeholder="https://rgm.app/watch/draft"
                      />
                    </label>
                    <button type="submit" className="btn-line btn-block" disabled={!draft.trim().startsWith('https://')}>
                      Submit for review
                    </button>
                  </form>
                )}
              </article>
            )
          })
        )}
      </div>
    </>
  )
}

function pickCampaignImages(onUrls: (urls: string[]) => void) {
  const input = document.createElement('input')
  input.type = 'file'
  input.accept = 'image/*'
  input.multiple = true
  input.onchange = () => {
    const files = [...(input.files ?? [])].slice(0, 4)
    if (files.length === 0) return
    const urls: string[] = []
    let left = files.length
    files.forEach((file) => {
      const reader = new FileReader()
      reader.onload = () => {
        urls.push(String(reader.result))
        left -= 1
        if (left === 0) onUrls(urls)
      }
      reader.readAsDataURL(file)
    })
  }
  input.click()
}

export function CampaignHub({
  campaigns,
  onLaunch,
  onBack,
}: {
  campaigns: Campaign[]
  onLaunch: (campaign: Campaign) => void
  onBack: () => void
}) {
  const [name, setName] = useState('')
  const [website, setWebsite] = useState('')
  const [pics, setPics] = useState<string[]>([])
  const [preset, setPreset] = useState<number | 'custom'>(25)
  const [custom, setCustom] = useState('')
  const [goal, setGoal] = useState<CampaignGoal>(campaignGoals[0])
  const [tags, setTags] = useState<string[]>(['Design templates'])
  const [cta, setCta] = useState('See the collection')
  const [destination, setDestination] = useState('')
  const [errors, setErrors] = useState<string[]>([])
  const budget = preset === 'custom' ? Number(custom) : preset
  const budgetOk = Number.isFinite(budget) && budget >= minimumBudget

  function toggleTag(tag: string) {
    setTags((current) => (current.includes(tag) ? current.filter((item) => item !== tag) : [...current, tag]))
  }

  return (
    <>
      <PanelHead title="Brand promotion" onBack={onBack} />
      <div className="detail-body">
        <p className="lede">Submit the brand website from $10. The ad stays waiting until an admin approves it and payment is confirmed.</p>
        {campaigns.length === 0 ? (
          <div className="notice">No campaigns yet.</div>
        ) : (
          campaigns.map((campaign) => {
            const running = adRuns(campaign)
            const ctr = campaign.impressions === 0 ? 0 : Math.round((campaign.clicks / campaign.impressions) * 1000) / 10
            const left = Math.max(0, campaign.budget - campaign.spent)
            const used = campaign.budget === 0 ? 0 : Math.min(100, Math.round((campaign.spent / campaign.budget) * 100))
            return (
              <article key={campaign.id} className="glass-card">
                <p className="step">{adLabel(campaign)}</p>
                <p className="lede tight">{campaign.name}</p>
                <p className="lede tight">
                  {campaign.goal} · {campaign.tags.join(', ')}
                </p>
                {running ? (
                  <>
                    <div className="stats">
                      <div>
                        <strong>{campaign.impressions.toLocaleString()}</strong>
                        <span>Impressions</span>
                      </div>
                      <div>
                        <strong>{campaign.clicks.toLocaleString()}</strong>
                        <span>Clicks</span>
                      </div>
                      <div>
                        <strong>{ctr}%</strong>
                        <span>CTR</span>
                      </div>
                    </div>
                    <div className="meter">
                      <div className="meter-top">
                        <strong>Spent {money(campaign.spent)}</strong>
                        <span>{money(left)} left</span>
                      </div>
                      <span className="bar">
                        <i style={{ width: `${used}%` }} />
                      </span>
                    </div>
                  </>
                ) : (
                  <p className="lede tight">This ad is not running yet.</p>
                )}
                <p className="lede tight">
                  {campaign.website}
                </p>
              </article>
            )
          })
        )}

        <form
          onSubmit={(event) => {
            event.preventDefault()
            const next: string[] = []
            if (!name.trim()) next.push('Add a brand name.')
            if (!website.trim()) next.push('Add the brand website.')
            if (!budgetOk) next.push('The minimum budget is $10.')
            if (tags.length === 0) next.push('Choose at least one audience tag.')
            if (!cta.trim()) next.push('Add the button text.')
            if (!destination.trim()) next.push('Add the destination link.')
            setErrors(next)
            if (next.length > 0 || !budgetOk) return
            onLaunch({
              id: `ad-${Date.now()}`,
              name: name.trim(),
              website: website.trim(),
              pics,
              budget,
              goal,
              tags,
              cta: cta.trim(),
              destination: destination.trim(),
              impressions: 0,
              clicks: 0,
              spent: 0,
              status: 'waiting',
              paid: false,
            })
          }}
        >
          {errors.length > 0 && (
            <div className="form-errors" role="alert">
              {errors.map((error) => (
                <p key={error}>{error}</p>
              ))}
            </div>
          )}
          <section className="glass-card">
            <p className="step">Budget</p>
            <div className="choice-row">
              {budgetPresets.map((amount) => (
                <button key={amount} type="button" className={`choice ${preset === amount ? 'on' : ''}`} onClick={() => setPreset(amount)}>
                  {money(amount)}
                </button>
              ))}
              <button type="button" className={`choice ${preset === 'custom' ? 'on' : ''}`} onClick={() => setPreset('custom')}>
                Custom
              </button>
            </div>
            {preset === 'custom' && (
              <label className="field">
                <span>Custom amount in USD</span>
                <input value={custom} inputMode="decimal" onChange={(event) => setCustom(event.target.value)} placeholder="10" />
              </label>
            )}
            {!budgetOk && preset === 'custom' && <p className="lede tight">Minimum budget is $10.</p>}
            {budgetOk && <p className="lede tight">Impressions and clicks stay at zero until someone actually sees the live ad.</p>}
          </section>
          <section className="glass-card">
            <p className="step">Brand</p>
            <label className="field">
              <span>Brand name</span>
              <input value={name} onChange={(event) => setName(event.target.value)} placeholder="Brand name" />
            </label>
            <label className="field">
              <span>Website</span>
              <input value={website} onChange={(event) => setWebsite(event.target.value)} placeholder="https://" />
            </label>
            <button type="button" className="btn-line btn-block" onClick={() => pickCampaignImages((urls) => setPics((current) => [...current, ...urls].slice(0, 4)))}>
              Logo and product pictures ({pics.length})
            </button>
            {pics.length > 0 && (
              <div className="thumb-row">
                {pics.map((src) => (
                  <img key={src.slice(0, 48)} src={src} alt="" />
                ))}
              </div>
            )}
          </section>
          <section className="glass-card">
            <p className="step">Campaign</p>
            <div className="field">
              <span>Goal</span>
              <div className="choice-row">
                {campaignGoals.map((item) => (
                  <button key={item} type="button" className={`choice ${goal === item ? 'on' : ''}`} onClick={() => setGoal(item)}>
                    {item}
                  </button>
                ))}
              </div>
            </div>
            <div className="field">
              <span>Audience</span>
              <div className="choice-row">
                {campaignTags.map((tag) => (
                  <button key={tag} type="button" className={`choice ${tags.includes(tag) ? 'on' : ''}`} onClick={() => toggleTag(tag)}>
                    {tag}
                  </button>
                ))}
              </div>
            </div>
            <label className="field">
              <span>Button text</span>
              <input value={cta} onChange={(event) => setCta(event.target.value)} placeholder="See the collection" />
            </label>
            <label className="field">
              <span>Destination link</span>
              <input value={destination} onChange={(event) => setDestination(event.target.value)} placeholder="https://" />
            </label>
          </section>
          <button type="submit" className="btn-primary btn-block">
            Submit for approval
          </button>
        </form>
      </div>
    </>
  )
}

export function VideoFilePreview({ file, kind }: { file: File; kind: 'Short' | 'Long' }) {
  const [src, setSrc] = useState('')
  useEffect(() => {
    const url = URL.createObjectURL(file)
    setSrc(url)
    return () => URL.revokeObjectURL(url)
  }, [file])
  if (!src) return null
  return <video className={`upload-preview ${kind === 'Short' ? 'short' : 'long'}`} src={src} controls playsInline preload="metadata" />
}

export function StudioUpload({
  products,
  channelName,
  ownerEmail = '',
  onBack,
  onPublish,
}: {
  products: { id: string; title: string }[]
  channelName: string
  ownerEmail?: string
  onBack: () => void
  onPublish: (video: Uploaded) => void
}) {
  const [kind, setKind] = useState<Uploaded['kind']>('Long')
  const [file, setFile] = useState<File | null>(null)
  const [fileName, setFileName] = useState('')
  const [over, setOver] = useState(false)
  const [progress, setProgress] = useState<number | null>(null)
  const [thumb, setThumb] = useState('')
  const [title, setTitle] = useState('')
  const [description, setDescription] = useState('')
  const [tags, setTags] = useState('')
  const [chapters, setChapters] = useState<VideoChapter[]>([{ at: '0:00', label: 'Open' }])
  const [midrollOn, setMidrollOn] = useState(false)
  const [midrollAt, setMidrollAt] = useState('2:00')
  const [midrolls, setMidrolls] = useState<string[]>([])
  const [sponsorOn, setSponsorOn] = useState(false)
  const [sponsorAt, setSponsorAt] = useState('0:30')
  const [linked, setLinked] = useState('')
  const [errors, setErrors] = useState<string[]>([])
  const [customThumb, setCustomThumb] = useState(false)
  const [isUploading, setIsUploading] = useState(false)
  const uploading = useRef(false)

  function takeVideo(next: File | null) {
    if (!next || uploading.current) return
    const ok = /video\/(mp4|quicktime)/.test(next.type) || /\.(mp4|mov)$/i.test(next.name)
    if (!ok) {
      setErrors(['Use an MP4 or MOV file.'])
      return
    }
    setErrors([])
    setCustomThumb(false)
    setFile(next)
    setFileName(next.name)
    frameFromVideo(next, kind === 'Long', setThumb)
  }

  const tagsReady = tagList(tags)

  return (
    <>
      <PanelHead title="Upload a video" onBack={onBack} />
      <form
        className="detail-body asset-form"
        onSubmit={(event) => {
          event.preventDefault()
          if (uploading.current) return
          const next: string[] = []
          if (!title.trim()) next.push('Add a title.')
          if (!file) next.push('Choose an MP4 or MOV.')
          if (kind === 'Long' && !customThumb) next.push('Add a banner for a long video.')
          if (kind === 'Long' && chapters.some((chapter) => !/^\d{1,2}:\d{2}$/.test(chapter.at) || !chapter.label.trim())) {
            next.push('Each chapter needs a time like 1:20 and a label.')
          }
          setErrors(next)
          if (next.length > 0 || !file) return
          uploading.current = true
          setIsUploading(true)
          const chosen = file
          const id = `up-${Date.now()}`
          setProgress(0)
          void saveFilmFile(id, chosen)
            .then(async () => {
              const videoUrl = await uploadPublicFile(`videos/${id}.mp4`, chosen, chosen.type || 'video/mp4', setProgress)
              let thumbUrl = thumb
              if (thumb.startsWith('data:')) {
                const blob = await fetch(thumb).then((response) => response.blob())
                const uploaded = await uploadOptimizedThumbnail(`covers/${id}/poster`, blob)
                if (uploaded) thumbUrl = uploaded
              }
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
                uploading.current = false
                setIsUploading(false)
                setProgress(null)
                setErrors(['System copyright flag. This file matches a removed copyright file, so it was not published.'])
                return
              }
              if (videoUrl) {
                await publishSharedVideo({
                  id,
                  title: title.trim(),
                  kind,
                  channel: channelName,
                  thumb: thumbUrl.startsWith('http') ? thumbUrl : '',
                  videoUrl,
                  description: description.trim(),
                  ownerEmail,
                })
              }
              const product = products.find((item) => item.id === linked)
              onPublish({
                id,
                title: title.trim(),
                kind,
                description: description.trim(),
                tags: tagsReady,
                thumb,
                uploadedAt: new Date().toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' }),
                views: 0,
                likes: 0,
                retention: 0,
                revenue: 0,
                impressions: 0,
                watchHours: 0,
                chapters: kind === 'Long' ? chapters : undefined,
                midrolls: kind === 'Long' && midrollOn ? midrolls : undefined,
                sponsorAt: kind === 'Long' && sponsorOn ? sponsorAt : undefined,
                linkedTitle: product?.title,
                videoKey: id,
                videoUrl,
              })
            })
            .catch(() => {
              uploading.current = false
              setIsUploading(false)
              setErrors(['The video could not be published. Try again.'])
            })
        }}
      >
        {errors.length > 0 && (
          <div className="form-errors" role="alert">
            {errors.map((error) => (
              <p key={error}>{error}</p>
            ))}
          </div>
        )}

        <section className="glass-card">
          <p className="step">1 · Format</p>
          <div className="seg">
            {(['Short', 'Long'] as const).map((item) => (
              <button key={item} type="button" className={kind === item ? 'on' : ''} onClick={() => setKind(item)}>
                {item}
              </button>
            ))}
          </div>
        </section>

        <section className="glass-card">
          <p className="step">2 · File</p>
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
            {file ? <VideoFilePreview file={file} kind={kind} /> : <strong>Drop an MP4 or MOV</strong>}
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
              <p>{kind === 'Long' ? 'A long video needs your own banner.' : 'A frame is taken from the short. A banner is optional.'}</p>
              <button
                type="button"
                className="btn-line"
                onClick={() =>
                  pickImage((url) => {
                    setCustomThumb(true)
                    setThumb(url)
                  })
                }
              >
                {kind === 'Long' ? 'Add banner' : 'Custom thumbnail'}
              </button>
            </div>
          </div>
        </section>

        <section className="glass-card">
          <p className="step">3 · Details</p>
          <label className="field">
            <span>
              Title <em>{title.length}/80</em>
            </span>
            <input value={title} maxLength={80} onChange={(event) => setTitle(event.target.value)} placeholder="The quiet cut" />
          </label>
          <label className="field">
            <span>Description</span>
            <textarea value={description} rows={4} onChange={(event) => setDescription(event.target.value)} placeholder="What this film is for" />
          </label>
          <label className="field">
            <span>Tags</span>
            <input value={tags} onChange={(event) => setTags(event.target.value)} placeholder="print, studio, paper" />
          </label>
          {tagsReady.length > 0 && (
            <div className="tag-row">
              {tagsReady.map((tag) => (
                <span key={tag}>#{tag}</span>
              ))}
            </div>
          )}
          <label className="field">
            <span>Linked shop template</span>
            <select value={linked} onChange={(event) => setLinked(event.target.value)}>
              <option value="">None</option>
              {products.map((item) => (
                <option key={item.id} value={item.id}>
                  {item.title}
                </option>
              ))}
            </select>
          </label>
          {products.length === 0 && <p className="lede tight">List a template in the shop to attach it here.</p>}
        </section>

        {kind === 'Long' && (
          <section className="glass-card">
            <p className="step">4 · Chapters and ads</p>
            {chapters.map((chapter, index) => (
              <div key={`${chapter.at}-${index}`} className="chapter-row">
                <input
                  value={chapter.at}
                  aria-label="Chapter time"
                  onChange={(event) =>
                    setChapters((current) => current.map((item, itemIndex) => (itemIndex === index ? { ...item, at: event.target.value } : item)))
                  }
                />
                <input
                  value={chapter.label}
                  aria-label="Chapter label"
                  onChange={(event) =>
                    setChapters((current) => current.map((item, itemIndex) => (itemIndex === index ? { ...item, label: event.target.value } : item)))
                  }
                />
                <button
                  type="button"
                  className="btn-line"
                  onClick={() => setChapters((current) => current.filter((_, itemIndex) => itemIndex !== index))}
                >
                  Remove
                </button>
              </div>
            ))}
            <button type="button" className="btn-line btn-block" onClick={() => setChapters((current) => [...current, { at: '', label: '' }])}>
              Add chapter
            </button>
            <label className="check-line">
              <input type="checkbox" checked={midrollOn} onChange={(event) => setMidrollOn(event.target.checked)} />
              Mid-roll ad breaks
            </label>
            {midrollOn && (
              <div className="chapter-row">
                <input value={midrollAt} aria-label="Ad break time" onChange={(event) => setMidrollAt(event.target.value)} />
                <button
                  type="button"
                  className="btn-line"
                  onClick={() => {
                    if (!/^\d{1,2}:\d{2}$/.test(midrollAt)) return
                    setMidrolls((current) => (current.includes(midrollAt) ? current : [...current, midrollAt]))
                  }}
                >
                  Add break
                </button>
              </div>
            )}
            {midrolls.length > 0 && <p className="lede tight">Breaks at {midrolls.join(', ')}</p>}
            <label className="check-line">
              <input type="checkbox" checked={sponsorOn} onChange={(event) => setSponsorOn(event.target.checked)} />
              Sponsor placement
            </label>
            {sponsorOn && (
              <label className="field">
                <span>Sponsor time</span>
                <input value={sponsorAt} onChange={(event) => setSponsorAt(event.target.value)} placeholder="0:30" />
              </label>
            )}
          </section>
        )}

        <div className="publish-bar">
          <button type="submit" className="btn-primary btn-block" disabled={isUploading}>
            {isUploading ? 'Uploading…' : kind === 'Long' ? 'Publish long video' : 'Publish short video'}
          </button>
        </div>
      </form>
    </>
  )
}

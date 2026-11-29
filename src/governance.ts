import { marketForListingCategory, normalizeMarket } from './catalogTaxonomy'
import { readJson, useLive, writeJson } from './control'
import { ensureSupabase, pushDocument } from './supabaseClient'
import { banners, listings, scoreReviews, type HomeBanner, type Listing, type LongVideo, type Short, type Template } from './data'

export const shopsKey = 'rgm-shops'
export const channelsKey = 'rgm-channels'
export const videosKey = 'rgm-video-cases'
export const reportsKey = 'rgm-abuse-reports'
export const supportKey = 'rgm-support-threads'
export const officialAssetsKey = 'rgm-official-assets'
export const officialFilmsKey = 'rgm-official-films'
export const badgesKey = 'rgm-blue-ticks'
export const copyrightKey = 'rgm-copyright'
export const adsKey = 'rgm-client-ads'

export type BlueBadge = { id: string; name: string; role: 'user' | 'seller' }

export const emptyBadges: BlueBadge[] = []

export type ShopStatus = 'pending' | 'approved' | 'rejected' | 'blocked' | 'flagged'
export type ChannelStatus = 'pending' | 'approved' | 'suspended' | 'blocked'
export type VideoStatus = 'draft' | 'live' | 'removed'

export type CopyrightSignal = 'upload' | 'match' | 'duplicate' | 'manual'

export type CopyrightMark = {
  id: string
  title: string
  kind: 'video' | 'template'
  owner: string
  status: 'review' | 'clear' | 'copyright'
  at: string
  url?: string
  hash?: string
  signal?: CopyrightSignal
  flagNote?: string
}

export type CopyrightScan = {
  status: CopyrightMark['status']
  blocked: boolean
  flagNote: string
  signal: CopyrightSignal
}

export const emptyCopyright: CopyrightMark[] = []

export function pngFile(file: File) {
  return file.type === 'image/png' || file.name.toLowerCase().endsWith('.png')
}

export async function hashFileBytes(file: Blob) {
  const buffer = await file.arrayBuffer()
  const digest = await crypto.subtle.digest('SHA-256', buffer)
  return [...new Uint8Array(digest)].map((byte) => byte.toString(16).padStart(2, '0')).join('')
}

export function fileCopyright(item: {
  id: string
  title: string
  kind: CopyrightMark['kind']
  owner: string
  url?: string
  hash?: string
}): CopyrightScan {
  const current = readJson<CopyrightMark[]>(copyrightKey, [])
  const rows = Array.isArray(current) ? current : []
  const existing = rows.find((row) => row.id === item.id)
  if (existing) {
    return {
      status: existing.status,
      blocked: existing.status === 'copyright',
      flagNote: existing.flagNote || '',
      signal: existing.signal || 'upload',
    }
  }

  let status: CopyrightMark['status'] = 'review'
  let signal: CopyrightSignal = 'upload'
  let flagNote = 'New upload. Waiting for admin review.'
  const ownerKey = item.owner.trim().toLowerCase()

  if (item.hash) {
    const strike = rows.find((row) => row.hash === item.hash && row.status === 'copyright')
    if (strike) {
      status = 'copyright'
      signal = 'match'
      flagNote = `System flag: same file as copyright strike “${strike.title}” (${strike.owner}). Taken off live automatically.`
    } else {
      const twin = rows.find(
        (row) => row.hash === item.hash && row.owner.trim().toLowerCase() !== ownerKey && row.status !== 'copyright',
      )
      if (twin) {
        signal = 'duplicate'
        flagNote = `System flag: same file fingerprint as “${twin.title}” from ${twin.owner}. Check for copyright.`
      }
    }
  }

  const mark: CopyrightMark = {
    ...item,
    status,
    at: new Date().toISOString(),
    signal,
    flagNote,
  }
  const next: CopyrightMark[] = [mark, ...rows]
  writeJson(copyrightKey, next)
  window.dispatchEvent(new StorageEvent('storage', { key: copyrightKey }))
  void pushDocument(copyrightKey, next)
  return { status, blocked: status === 'copyright', flagNote, signal }
}

export type AuditNote = { at: string; action: string; reason: string }

export type ShopRecord = {
  id: string
  name: string
  owner: string
  country: string
  status: ShopStatus
  reason: string
  verified: boolean
  appliedAt: string
  graceUntil?: string
  email?: string
  channelName?: string
  ipCountry?: string
  /** Public shop look — owned by the seller. */
  photo?: string
  banner?: string
  log: AuditNote[]
}

export type ChannelRecord = {
  id: string
  name: string
  kind: 'seller' | 'creator' | 'buyer'
  status: ChannelStatus
  reason: string
  verified: boolean
  graceUntil?: string
}

export type VideoCase = {
  id: string
  title: string
  kind: 'Short' | 'Long'
  channel: string
  status: VideoStatus
  views: number
  watchHours: number
  comments: number
  reports: number
}

export type AbuseReport = {
  id: string
  targetId: string
  target: string
  kind: 'template' | 'comment' | 'video'
  reason: string
  status: 'open' | 'actioned' | 'dismissed'
  createdAt: string
  fromEmail?: string
  fromName?: string
}

export type SupportMessage = { from: 'admin' | 'user'; text: string; at: string }

export type SupportThread = {
  id: string
  person: string
  role: 'buyer' | 'seller'
  topic: string
  messages: SupportMessage[]
}

export type OfficialAsset = {
  id: string
  title: string
  price: number
  offer: 'free' | 'premium' | 'custom'
  files: string
  blurb: string
  fileName?: string
  fileUrl?: string
  thumbnailUrl?: string
  thumbs?: string[]
  demoUrl?: string
  category?: string
  subcategory?: string
  tags?: string[]
  license?: string
}

export const officialName = 'RGM Official'
/** Public shop contact field — not used for admin authorization. */
export const officialOwnerEmail = ''

export function isOfficialName(name: string) {
  return name.trim().toLowerCase() === officialName.toLowerCase()
}

export function parseListingTags(value: string | string[] | undefined): string[] {
  const raw = Array.isArray(value) ? value.join(' ') : value || ''
  const seen = new Set<string>()
  return raw
    .split(/[#,\s]+/)
    .map((tag) => tag.trim().replace(/^#+/, '').toLowerCase())
    .filter((tag) => {
      if (!tag || seen.has(tag)) return false
      seen.add(tag)
      return true
    })
    .slice(0, 12)
}

function coverOf(asset: OfficialAsset) {
  return asset.thumbnailUrl || asset.thumbs?.[0] || ''
}

function photosOf(asset: OfficialAsset) {
  const cover = coverOf(asset)
  const rest = (asset.thumbs ?? []).filter((src) => src && src !== cover)
  return (cover ? [cover, ...rest] : rest).slice(0, 5)
}

export type OfficialFilm = {
  id: string
  title: string
  kind: 'Short' | 'Long'
  views: number
  status: 'draft' | 'live'
  comments: { name: string; text: string }[]
  poster?: string
  fileName?: string
  duration?: string
  videoUrl?: string
  price?: number
  offer?: 'free' | 'premium' | 'custom'
  blurb?: string
}

export const starterShops: ShopRecord[] = []

export const starterChannels: ChannelRecord[] = []

export const starterVideos: VideoCase[] = []

export const starterReports: AbuseReport[] = []

export const starterThreads: SupportThread[] = []

export const emptyAssets: OfficialAsset[] = []
export const emptyFilms: OfficialFilm[] = []

export function bannerScheduled(banner: { live: boolean; starts?: string; ends?: string }, now = Date.now()) {
  if (!banner.live) return false
  const start = banner.starts ? Date.parse(banner.starts) : NaN
  const end = banner.ends ? Date.parse(banner.ends) : NaN
  if (Number.isFinite(start) && start > now) return false
  if (Number.isFinite(end) && end < now) return false
  return true
}

export function closedSellerNames(shops: ShopRecord[]) {
  return shops
    .filter((item) => !isOfficialName(item.name) && (item.status === 'blocked' || item.status === 'rejected' || item.status === 'flagged'))
    .map((item) => item.name)
}

export function closedChannelNames(channels: ChannelRecord[]) {
  return channels.filter((item) => !isOfficialName(item.name) && item.status !== 'approved').map((item) => item.name.toLowerCase())
}

export function verifiedNameSet(shops: ShopRecord[], channels: ChannelRecord[], badges: BlueBadge[] = []) {
  const names = [
    ...shops.filter((item) => item.verified && item.status === 'approved').flatMap((item) => [item.name, item.owner, item.channelName].filter((name): name is string => Boolean(name))),
    ...channels.filter((item) => item.verified && item.status === 'approved').map((item) => item.name),
    ...badges.map((item) => item.name),
  ].map((name) => name.toLowerCase())
  return new Set(names)
}

export const salesKey = 'rgm-ledger'
export const saleCutPercent = 15

export type SaleLine = { id: string; seller: string; amount: number; refunded: boolean }

export const starterSales: SaleLine[] = []

export function saleBook(orders: { seller: string; amount: number; refunded: boolean }[], sales: SaleLine[]) {
  return [...orders.map((order) => ({ seller: order.seller, amount: order.amount, refunded: order.refunded })), ...sales]
}

export function netSales(name: string, book: { seller: string; amount: number; refunded: boolean }[]) {
  return book
    .filter((line) => line.seller.toLowerCase() === name.toLowerCase() && !line.refunded)
    .reduce((sum, line) => sum + line.amount, 0)
}

export function sellerHealth(name: string, orders: { seller: string; refunded: boolean }[]) {
  const mine = orders.filter((order) => order.seller.toLowerCase() === name.toLowerCase())
  const files = listings.filter((item) => item.seller.toLowerCase() === name.toLowerCase())
  const quality = files.length
    ? files.reduce((sum, item) => sum + scoreReviews(item.reviewList).average, 0) / files.length / 5
    : 0
  const dispute = mine.length ? mine.filter((order) => order.refunded).length / mine.length : 0
  const completion = mine.length ? mine.filter((order) => !order.refunded).length / mine.length : 0
  const score = Math.max(0, Math.min(100, Math.round((1 - dispute) * 40 + completion * 35 + quality * 25)))
  return { score, dispute, completion, quality, orders: mine.length, files: files.length }
}

export function useGovernance() {
  const shops = useLive(shopsKey, starterShops, { idle: true })
  const channels = useLive(channelsKey, starterChannels, { idle: true })
  const videos = useLive(videosKey, starterVideos, { idle: true })
  const assets = useLive(officialAssetsKey, emptyAssets, { idle: true })
  const films = useLive(officialFilmsKey, emptyFilms, { idle: true })
  const badges = useLive(badgesKey, emptyBadges, { idle: true })
  const copyrights = useLive(copyrightKey, emptyCopyright, { idle: true })
  return {
    shops,
    channels,
    videos,
    assets,
    films,
    badges,
    copyrights: new Set((Array.isArray(copyrights) ? copyrights : []).filter((item) => item.status === 'copyright').map((item) => item.id)),
    verified: verifiedNameSet(shops, channels, badges),
    closedChannels: closedChannelNames(channels),
    closedSellers: closedSellerNames(shops),
  }
}

async function remoteRows<T>(key: string): Promise<T[]> {
  const client = await ensureSupabase()
  if (!client) return []
  const { data } = await client.from('desk_documents').select('payload').eq('key', key).maybeSingle()
  return Array.isArray(data?.payload) ? (data.payload as T[]) : []
}

export const countryMismatch = 'Country does not match this connection'

function withCountry(item: ShopRecord, country: string, ipCountry = ''): ShopRecord {
  const real = ipCountry || item.ipCountry || ''
  const mismatch = Boolean(real && country && real !== country)
  return {
    ...item,
    country: country || item.country,
    ipCountry: real,
    email: item.email,
    reason: mismatch ? countryMismatch : item.reason === countryMismatch ? '' : item.reason,
  }
}

export async function rememberShop(name: string, country: string, owner = 'Seller', email = '', ipCountry = ''): Promise<ShopStatus> {
  const local = readJson(shopsKey, starterShops)
  const remote = await remoteRows<ShopRecord>(shopsKey)
  const queue = [...remote, ...(Array.isArray(local) ? local : [])]
    .filter((item) => typeof item?.name === 'string' && item.name.trim().length > 0)
    .filter((item, index, all) => all.findIndex((row) => row.name.toLowerCase() === item.name.toLowerCase()) === index)
  const found = queue.find((item) => item.name.toLowerCase() === name.toLowerCase())
  if (found) {
    const next = queue.map((item) =>
      item.id === found.id
        ? withCountry({ ...item, email: email || item.email, owner: owner || item.owner, channelName: owner || item.channelName }, country, ipCountry)
        : item,
    )
    writeJson(shopsKey, next)
    void pushDocument(shopsKey, next)
    return found.status
  }
  const at = new Date().toISOString()
  const record: ShopRecord = {
    id: `shop-${Date.now()}`,
    name,
    owner,
    country,
    status: 'approved',
    reason: ipCountry && country && ipCountry !== country ? countryMismatch : '',
    ipCountry,
    verified: false,
    appliedAt: at,
    email,
    channelName: owner,
    log: [{ at, action: 'Approved', reason: 'Free seller shop' }],
  }
  const next = [record, ...queue]
  writeJson(shopsKey, next)
  void pushDocument(shopsKey, next)
  return 'approved'
}

/** Seller ownership: update shop photo / banner on the shared shop record. */
export async function updateShopLook(name: string, look: { photo?: string; banner?: string }, email = '') {
  const local = readJson(shopsKey, starterShops)
  const remote = await remoteRows<ShopRecord>(shopsKey)
  const queue = [...remote, ...(Array.isArray(local) ? local : [])]
    .filter((item) => typeof item?.name === 'string' && item.name.trim().length > 0)
    .filter((item, index, all) => all.findIndex((row) => row.name.toLowerCase() === item.name.toLowerCase()) === index)
  const mail = email.trim().toLowerCase()
  const next = queue.map((item) => {
    const sameName = item.name.toLowerCase() === name.toLowerCase()
    const sameMail = mail && (item.email ?? '').trim().toLowerCase() === mail
    if (!sameName && !sameMail) return item
    return {
      ...item,
      photo: look.photo !== undefined ? look.photo : item.photo,
      banner: look.banner !== undefined ? look.banner : item.banner,
    }
  })
  writeJson(shopsKey, next)
  void pushDocument(shopsKey, next)
}

export async function noteCountryClaim(email: string, country: string, ipCountry: string) {
  const mail = email.trim().toLowerCase()
  if (!mail || !country || !ipCountry) return
  const local = readJson(shopsKey, starterShops)
  const remote = await remoteRows<ShopRecord>(shopsKey)
  const queue = [...remote, ...(Array.isArray(local) ? local : [])]
    .filter((item) => typeof item?.name === 'string' && item.name.trim().length > 0)
    .filter((item, index, all) => all.findIndex((row) => row.name.toLowerCase() === item.name.toLowerCase()) === index)
  const next = queue.map((item) => ((item.email ?? '').trim().toLowerCase() === mail ? withCountry(item, country, ipCountry) : item))
  writeJson(shopsKey, next)
  void pushDocument(shopsKey, next)
}

export function liveOfficialShorts(films: OfficialFilm[]): Short[] {
  return films
    .filter((film) => film.kind === 'Short' && film.status === 'live' && (film.price ?? 0) <= 0)
    .map((film) => ({
      id: film.id,
      creator: officialName,
      caption: film.title,
      likes: 0,
      comments: film.comments.length,
      saves: 0,
      reposts: 0,
      image: film.poster || banners.home,
      tone: '#16342c',
      templateId: '',
      audio: officialName,
      videoKey: film.id,
      videoUrl: film.videoUrl,
    }))
}

export function liveOfficialLong(films: OfficialFilm[]): LongVideo[] {
  return films
    .filter((film) => film.kind === 'Long' && film.status === 'live' && (film.price ?? 0) <= 0)
    .map((film) => ({
      id: film.id,
      title: film.title,
      channel: officialName,
      views: `${film.views.toLocaleString()} views`,
      when: 'Official',
      duration: film.duration || '0:00',
      image: film.poster || banners.home,
      tone: '#16342c',
      description: film.blurb || 'Published on the RGM Official channel.',
      topic: 'Digital template',
      videoKey: film.id,
      videoUrl: film.videoUrl,
    }))
}

export async function fileReport(report: Omit<AbuseReport, 'id' | 'status' | 'createdAt'>) {
  const local = readJson<AbuseReport[]>(reportsKey, starterReports)
  const remote = await remoteRows<AbuseReport>(reportsKey)
  const next: AbuseReport = {
    ...report,
    fromEmail: report.fromEmail?.trim().toLowerCase() || '',
    fromName: report.fromName?.trim() || '',
    id: `report-${Date.now()}`,
    status: 'open',
    createdAt: new Date().toISOString(),
  }
  const seen = new Set<string>()
  const rows = [next, ...remote, ...(Array.isArray(local) ? local : [])].filter((row) => {
    if (!row?.id || seen.has(row.id)) return false
    seen.add(row.id)
    return true
  })
  writeJson(reportsKey, rows)
  await pushDocument(reportsKey, rows)
}

export function officialTemplates(assets: OfficialAsset[]): Template[] {
  return assets.filter((asset) => asset.fileUrl).map((asset) => ({
    id: asset.id,
    title: asset.title,
    seller: 'RGM Official',
    price: asset.price,
    rating: 0,
    reviews: 0,
    sold: 0,
    category: 'Brand',
    image: coverOf(asset) || banners.home,
    tone: '#16342c',
    files: asset.files.split(',').map((item) => item.trim()).filter(Boolean),
    blurb: asset.blurb,
    praise: '',
    praiseBy: '',
  }))
}

/** Keep the house shop approved so official files stay visible on Buy. */
export async function ensureOfficialShop() {
  const local = readJson(shopsKey, starterShops)
  const remote = await remoteRows<ShopRecord>(shopsKey)
  const queue = [...remote, ...(Array.isArray(local) ? local : [])]
    .filter((item) => typeof item?.name === 'string' && item.name.trim().length > 0)
    .filter((item, index, all) => all.findIndex((row) => row.name.toLowerCase() === item.name.toLowerCase()) === index)
  const found = queue.find((item) => isOfficialName(item.name))
  const at = new Date().toISOString()
  const record: ShopRecord = {
    id: found?.id || 'shop-rgm-official',
    name: officialName,
    owner: officialName,
    country: found?.country || 'Pakistan',
    status: 'approved',
    reason: '',
    verified: true,
    appliedAt: found?.appliedAt || at,
    email: officialOwnerEmail,
    channelName: officialName,
    log: found?.log?.length ? found.log : [{ at, action: 'Approved', reason: 'RGM Official house shop' }],
  }
  const next = [record, ...queue.filter((item) => !isOfficialName(item.name))]
  writeJson(shopsKey, next)
  await pushDocument(shopsKey, next)
  return record
}

export function officialAssetToSeller(asset: OfficialAsset) {
  const thumbs = photosOf(asset).filter((src) => src.startsWith('http'))
  const cover = thumbs[0] || (asset.thumbnailUrl?.startsWith('http') ? asset.thumbnailUrl : '')
  const gallery = (thumbs.length > 0 ? thumbs : cover ? [cover] : []).slice(0, 5)
  const category = asset.category || (/\b(mp4|mov|video)\b/i.test(asset.files) ? 'Faceless video & B-roll' : 'Graphics & SVGs')
  return {
    id: asset.id,
    title: asset.title,
    seller: officialName,
    description: asset.blurb,
    category,
    subcategory: asset.subcategory,
    tags: (asset.tags ?? []).filter(Boolean).slice(0, 12),
    thumbs: gallery,
    demo: asset.demoUrl?.startsWith('http') ? asset.demoUrl : '',
    fileName: asset.fileName || asset.files || 'Official file',
    fileKey: asset.id,
    fileUrl: asset.fileUrl,
    license: asset.license || 'Personal License (Single use)',
    version: 'v1.0.0',
    formats: [asset.files].filter(Boolean),
    includes: [] as string[],
    price: asset.price,
    months: 0,
    views: 0,
    impressions: 0,
    rating: 0,
    reviews: 0,
    market: normalizeMarket(marketForListingCategory(category, asset.subcategory || '')),
    delivery: 'instant' as const,
  }
}

export function officialListings(assets: OfficialAsset[]): Listing[] {
  return assets.filter((asset) => asset.fileUrl).map((asset) => {
    const gallery = photosOf(asset).length > 0 ? photosOf(asset) : [banners.home]
    const inferred =
      asset.category ||
      (asset.files.toUpperCase().includes('MP4') || asset.files.toUpperCase().includes('MOV')
        ? 'Faceless video & B-roll'
        : 'Graphics & SVGs')
    const market = normalizeMarket(marketForListingCategory(inferred, asset.subcategory || ''))
    return {
      id: asset.id,
      title: asset.title,
      seller: 'RGM Official',
      price: asset.price,
      sold: 0,
      market,
      image: coverOf(asset) || banners.home,
      gallery,
      tone: '#16342c',
      files: asset.fileName ? [asset.fileName] : asset.files.split(',').map((item) => item.trim()).filter(Boolean),
      blurb: asset.blurb,
      tags: (asset.tags ?? []).filter(Boolean).slice(0, 12),
      preview: 'gallery',
      previewVideo: asset.demoUrl || undefined,
      reviewList: [],
      offer: asset.offer === 'free' ? 'free' : asset.offer === 'custom' ? 'custom' : 'premium',
      fileUrl: asset.fileUrl,
      subcategory: asset.subcategory,
      delivery: 'instant' as const,
      license: asset.license || 'Personal License (Single use)',
    }
  })
}

export function parseAssets(text: string): OfficialAsset[] {
  const trimmed = text.trim()
  if (!trimmed) return []
  if (trimmed.startsWith('[')) {
    const parsed: unknown = JSON.parse(trimmed)
    if (!Array.isArray(parsed)) return []
    return parsed.map((row, index) => assetFrom(row, index)).filter((item): item is OfficialAsset => item !== null)
  }
  const lines = trimmed.split(/\r?\n/).filter((line) => line.trim())
  if (lines.length < 2) return []
  const header = splitCsv(lines[0]).map((cell) => cell.toLowerCase())
  return lines
    .slice(1)
    .map((line, index) => {
      const cells = splitCsv(line)
      const row: Record<string, string> = {}
      header.forEach((key, cell) => {
        row[key] = cells[cell] ?? ''
      })
      return assetFrom(row, index)
    })
    .filter((item): item is OfficialAsset => item !== null)
}

export function assetsFromFiles(files: File[], price: number, offer: OfficialAsset['offer']): OfficialAsset[] {
  return files
    .filter((file) => !/\.(csv|json)$/i.test(file.name))
    .map((file, index) => ({
      id: `official-${Date.now()}-${index}-${file.size}`,
      title: file.name.replace(/\.[^.]+$/, ''),
      price,
      offer,
      files: (file.name.split('.').pop() ?? 'file').toUpperCase(),
      blurb: 'Official file from RGM.',
    }))
}

function assetFrom(row: unknown, index: number): OfficialAsset | null {
  if (!row || typeof row !== 'object') return null
  const record = row as Record<string, unknown>
  const title = String(record.title ?? record.name ?? '').trim()
  if (!title) return null
  const price = Number(record.price ?? 0)
  const offerRaw = String(record.offer ?? 'premium').toLowerCase()
  const offer = offerRaw === 'free' || offerRaw === 'custom' ? offerRaw : 'premium'
  const filesRaw = String(record.files ?? 'ZIP').trim()
  const fileLink = /^https:\/\//i.test(filesRaw) ? filesRaw : ''
  const fileName = fileLink ? decodeURIComponent(fileLink.split('?')[0].split('/').pop() || '') : ''
  const thumb = String(record.thumbnail_url ?? record.thumbnail ?? '').trim()
  const tags = parseListingTags(String(record.tags ?? ''))
  const license = String(record.license ?? '').trim()
  return {
    id: String(record.id ?? `official-${Date.now()}-${index}-${title.length}`),
    title,
    price: Number.isFinite(price) ? price : 0,
    offer,
    files: fileLink ? (fileName.split('.').pop() || 'FILE').toUpperCase() : filesRaw || 'ZIP',
    blurb: String(record.blurb ?? record.text ?? 'Official file from RGM.'),
    ...(fileLink ? { fileUrl: fileLink, fileName } : {}),
    ...(/^https:\/\//i.test(thumb) ? { thumbnailUrl: thumb } : {}),
    ...(tags.length > 0 ? { tags } : {}),
    ...(license ? { license } : {}),
  }
}

export function parseBanners(text: string, fallbackImage: string): HomeBanner[] {
  const trimmed = text.trim()
  if (!trimmed) return []
  const rows = trimmed.startsWith('[') ? (JSON.parse(trimmed) as unknown[]) : csvRows(trimmed)
  if (!Array.isArray(rows)) return []
  return rows
    .map((row, index) => bannerFrom(row, index, fallbackImage))
    .filter((item): item is HomeBanner => item !== null)
}

function csvRows(text: string) {
  const lines = text.split(/\r?\n/).filter((line) => line.trim())
  if (lines.length < 2) return []
  const header = splitCsv(lines[0]).map((cell) => cell.toLowerCase())
  return lines.slice(1).map((line) => {
    const cells = splitCsv(line)
    const row: Record<string, string> = {}
    header.forEach((key, cell) => {
      row[key] = cells[cell] ?? ''
    })
    return row
  })
}

function bannerFrom(row: unknown, index: number, fallbackImage: string): HomeBanner | null {
  if (!row || typeof row !== 'object') return null
  const record = row as Record<string, unknown>
  const title = String(record.title ?? record.name ?? '').trim()
  if (!title) return null
  const place = String(record.place ?? 'above').toLowerCase() === 'below' ? 'below' : 'above'
  const image = String(record.image ?? '').trim() || fallbackImage
  return {
    id: `banner-${Date.now()}-${index}-${title.length}`,
    place,
    kicker: String(record.kicker ?? 'RGM'),
    title,
    text: String(record.text ?? record.body ?? ''),
    cta: String(record.cta ?? record.button ?? 'Browse templates'),
    image,
    live: String(record.live ?? 'true').toLowerCase() !== 'false',
  }
}

function splitCsv(line: string) {
  const cells: string[] = []
  let current = ''
  let quoted = false
  for (const char of line) {
    if (char === '"') quoted = !quoted
    else if (char === ',' && !quoted) {
      cells.push(current.trim())
      current = ''
    } else current += char
  }
  cells.push(current.trim())
  return cells
}

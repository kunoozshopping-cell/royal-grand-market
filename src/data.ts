export type Category = 'Wedding' | 'Brand' | 'Social' | 'Print' | 'Resume'

export type Template = {
  id: string
  title: string
  seller: string
  price: number
  rating: number
  reviews: number
  sold: number
  category: Category
  image: string
  tone: string
  files: string[]
  blurb: string
  praise: string
  praiseBy: string
}

export type VideoTopic =
  | 'Student'
  | 'Teacher'
  | 'Lecturer'
  | 'Islamic'
  | 'Song'
  | 'Movies'
  | 'Course'
  | 'Digital template'
  | 'University'
  | 'School'
  | 'Enjoyment'

export const videoTopics: VideoTopic[] = [
  'Student',
  'Teacher',
  'Lecturer',
  'Islamic',
  'Song',
  'Movies',
  'Course',
  'Digital template',
  'University',
  'School',
  'Enjoyment',
]

export type LongVideo = {
  id: string
  title: string
  channel: string
  views: string
  when: string
  duration: string
  image: string
  tone: string
  description: string
  topic: VideoTopic
  videoKey?: string
  videoUrl?: string
}

export type Short = {
  id: string
  creator: string
  caption: string
  likes: number
  comments: number
  saves: number
  reposts: number
  image: string
  tone: string
  templateId: string
  audio: string
  videoKey?: string
  videoUrl?: string
}

export type VideoChapter = { at: string; label: string }

export type Uploaded = {
  id: string
  title: string
  kind: 'Short' | 'Long'
  category?: string
  description?: string
  tags?: string[]
  thumb?: string
  uploadedAt?: string
  views?: number
  likes?: number
  retention?: number
  revenue?: number
  impressions?: number
  watchHours?: number
  chapters?: VideoChapter[]
  midrolls?: string[]
  sponsorAt?: string
  linkedTitle?: string
  videoKey?: string
  videoUrl?: string
}

export type StudioFilm = {
  id: string
  title: string
  kind: 'Short' | 'Long'
  views: number
  likes: number
  retention: number
  revenue: number
  impressions: number
  watchHours: number
  uploadedAt: string
  thumb?: string
  description?: string
  tags?: string[]
  linkedTitle?: string
}

export const channelSubscribers = 0
export const channelWatchHours = 0
export const subGoal = 1000
export const hourGoal = 100000
export const templateEarnings = 0

export const channelFilms: StudioFilm[] = []

export const categories = ['All', 'Wedding', 'Brand', 'Social', 'Print', 'Resume'] as const

const photo = (id: string, w: number, h: number) =>
  `https://images.unsplash.com/${id}?auto=format&fit=crop&w=${w}&h=${h}&q=80`

export const templates: Template[] = []

export type MarketCategory =
  | 'Planners & trackers'
  | 'Social media & templates'
  | 'Faceless video & B-roll'
  | 'Custom web & design'
  | 'Graphics & SVGs'
  | 'Business & branding'
  | 'Educational & MRR/PLR'
  | 'Faceless video'
  | 'Social media'
  | 'Planners'
  | 'Logo & brand'
  | 'Web design'
  | 'Graphics & print'
  | 'Resell bundles'
  | 'Custom services'
  | 'Video packs'
  | 'App templates'
  | 'UI kits'
  | 'Graphics'
  | 'Wall art'
  | 'E-books'
  | 'Source code'
  | 'AI prompts'

export const marketCategories = [
  'All',
  'Planners & trackers',
  'Social media & templates',
  'Faceless video & B-roll',
  'Custom web & design',
  'Graphics & SVGs',
  'Business & branding',
  'Educational & MRR/PLR',
] as const

export type ProductReview = {
  id: string
  author: string
  rating: number
  text: string
  verified: boolean
}

export type Listing = {
  id: string
  title: string
  seller: string
  price: number
  sold: number
  market: MarketCategory
  image: string
  gallery: string[]
  tone: string
  files: string[]
  blurb: string
  tags?: string[]
  preview: 'video' | 'gallery'
  previewVideo?: string
  reviewList: ProductReview[]
  offer?: 'free' | 'premium' | 'custom'
  fileKey?: string
  fileUrl?: string
  subcategory?: string
  delivery?: 'instant' | 'custom'
  deliveryDays?: string
  personalizationPrompt?: string
}

export type RedeemKind = 'free' | 'shop' | 'brand'

export const redeemOffers: {
  kind: RedeemKind
  title: string
  text: string
  code: string
  percent: number
}[] = [
  { kind: 'free', title: 'Free template', text: 'RGM Official free digital file', code: 'RGMFREE', percent: 100 },
  { kind: 'shop', title: 'Seller shop discount', text: '10% off a seller shop', code: 'SHOP10', percent: 10 },
  { kind: 'brand', title: 'Brand promotion discount', text: '15% off RGM Official custom files', code: 'BRAND15', percent: 15 },
]

export type OwnedItem = {
  id: string
  title: string
  price: number
  image: string
  tone: string
}


export function scoreReviews(reviews: { rating: number }[]) {
  if (reviews.length === 0) return { average: 0, count: 0 }
  const average = reviews.reduce((sum, item) => sum + item.rating, 0) / reviews.length
  return { average: Math.round(average * 10) / 10, count: reviews.length }
}

export const listings: Listing[] = []

export const longVideos: LongVideo[] = []

export const shorts: Short[] = []

export const subscribers: { name: string; when: string }[] = []

export const banners = {
  home: photo('photo-1529333166437-7750a6dd5a70', 1400, 900),
  shop: photo('photo-1490481651871-ab68de25d43d', 1400, 800),
  cover: photo('photo-1500530855697-b586d89ba3ee', 1400, 800),
  room: photo('photo-1618221195710-dd6b41faaea6', 1400, 900),
  table: photo('photo-1414235077428-338989a2e8c0', 1400, 900),
}

export type BannerPlace = 'above' | 'below'

export type HomeBanner = {
  id: string
  place: BannerPlace
  kicker: string
  title: string
  text: string
  cta: string
  image: string
  live: boolean
  starts?: string
  ends?: string
}

export const bannerLibrary = [
  { label: 'Evening', image: banners.home },
  { label: 'Room', image: banners.room },
  { label: 'Table', image: banners.table },
  { label: 'Cloth', image: banners.shop },
]

export const freeSellerBanner: HomeBanner = {
  id: 'rgm-free-50',
  place: 'above',
  kicker: 'RGM',
  title: '50 seller accounts are free',
  text: 'Open a seller account on RGM. The first 50 are free.',
  cta: 'Open a shop',
  image: banners.home,
  live: true,
}

export const starterBanners: HomeBanner[] = [freeSellerBanner]

export function money(n: number) {
  return new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: 'USD',
    maximumFractionDigits: 0,
  }).format(n)
}

export function compact(n: number) {
  if (n >= 1000) {
    const value = n / 1000
    return `${value >= 10 ? value.toFixed(0) : value.toFixed(1)}k`
  }
  return String(n)
}

export function initials(name: string) {
  return name
    .split(' ')
    .slice(0, 2)
    .map((part) => part[0] ?? '')
    .join('')
    .toUpperCase()
}

const tones = ['#16342c', '#7a2433', '#6d542e', '#3d3a4a', '#8a4b2f']

export function toneFor(name: string) {
  const sum = [...name].reduce((total, char) => total + char.charCodeAt(0), 0)
  return tones[sum % tones.length]
}

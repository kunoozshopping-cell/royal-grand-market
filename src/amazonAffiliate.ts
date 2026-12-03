/**
 * Amazon Associates shelf — physical products for the Affiliate tab.
 * Desk key: rgm-amazon-affiliate. Public tab + /affiliate SEO stay in sync.
 */

export const amazonAffiliateKey = 'rgm-amazon-affiliate'
export const DEFAULT_AMAZON_ASSOCIATE_TAG = 'royalgrandmar-20'
export const AMAZON_DISCLOSURE = 'As an Amazon Associate I earn from qualifying purchases.'

export const AFFILIATE_FILTERS = ['All', 'Kitchen', 'Home', 'Digital/Seasonal'] as const
export type AffiliateFilter = (typeof AFFILIATE_FILTERS)[number]

export const AFFILIATE_CATEGORIES = ['Kitchen', 'Home', 'Digital/Seasonal', 'Christmas & Digital'] as const

export type AmazonAffiliateProduct = {
  id: string
  title: string
  blurb: string
  highlights: string[]
  image: string
  amazonUrl: string
  category: string
  active: boolean
  featured: boolean
  badge?: string
}

export type AmazonAffiliateShelf = {
  associateTag: string
  live: boolean
  products: AmazonAffiliateProduct[]
}

export const emptyAmazonShelf: AmazonAffiliateShelf = {
  associateTag: DEFAULT_AMAZON_ASSOCIATE_TAG,
  live: true,
  products: [],
}

/** Fallback starter picks until desk publishes a shelf. */
export const amazonAffiliateProducts: AmazonAffiliateProduct[] = [
  {
    id: 'amz-kitchen-board',
    title: 'Acacia Wood Cutting Board',
    blurb: 'Kitchen staple for prep days and recipe content shoots.',
    highlights: ['Durable hardwood surface', 'Easy to clean', 'Looks great on camera'],
    image: 'https://images.unsplash.com/photo-1556910103-1c02745aae4d?auto=format&fit=crop&w=800&h=1000&q=70',
    amazonUrl: 'https://www.amazon.com/s?k=acacia+wood+cutting+board',
    category: 'Kitchen',
    active: true,
    featured: true,
    badge: 'Kitchen pick',
  },
  {
    id: 'amz-kitchen-utensils',
    title: 'Silicone Cooking Utensil Set',
    blurb: 'Heat-safe tools for home cooks and kitchen creators.',
    highlights: ['Non-scratch heads', 'Dishwasher friendly', 'Everyday kitchen kit'],
    image: 'https://images.unsplash.com/photo-1556911220-bff31c8750ea?auto=format&fit=crop&w=800&h=1000&q=70',
    amazonUrl: 'https://www.amazon.com/s?k=silicone+cooking+utensil+set',
    category: 'Kitchen',
    active: true,
    featured: false,
  },
  {
    id: 'amz-home-organizer',
    title: 'Desk & Drawer Organizer',
    blurb: 'Keep home office and craft drawers tidy while you create.',
    highlights: ['Stackable trays', 'Small-space friendly', 'Clean home look'],
    image: 'https://images.unsplash.com/photo-1484480974693-6ca0a78fb36b?auto=format&fit=crop&w=800&h=1000&q=70',
    amazonUrl: 'https://www.amazon.com/s?k=desk+drawer+organizer',
    category: 'Home',
    active: true,
    featured: false,
  },
  {
    id: 'amz-home-light',
    title: 'LED Ring Light',
    blurb: 'Even light for product photos, recipes, and faceless B-roll.',
    highlights: ['Adjustable brightness', 'Creator-ready setup', 'Phone + camera mount'],
    image: 'https://images.unsplash.com/photo-1598488035139-bdbb2231ce04?auto=format&fit=crop&w=800&h=1000&q=70',
    amazonUrl: 'https://www.amazon.com/s?k=led+ring+light+for+creators',
    category: 'Home',
    active: true,
    featured: true,
    badge: 'Creator gear',
  },
  {
    id: 'amz-planner',
    title: 'Undated Daily Planner',
    blurb: 'Pairs with RGM printable planners for goals and weekly planning.',
    highlights: ['Undated pages', 'Habit trackers', 'Print + paper workflow'],
    image: 'https://images.unsplash.com/photo-1611224923853-80b023f02d71?auto=format&fit=crop&w=800&h=1000&q=70',
    amazonUrl: 'https://www.amazon.com/s?k=undated+daily+planner',
    category: 'Digital/Seasonal',
    active: true,
    featured: false,
  },
  {
    id: 'amz-paper',
    title: 'Premium Printer Paper',
    blurb: 'Bright paper for RGM printables, planners, and wall-art PDFs.',
    highlights: ['Crisp print results', 'Letter size ready', 'Home printer friendly'],
    image: 'https://images.unsplash.com/photo-1586281380349-632531db7ed4?auto=format&fit=crop&w=800&h=1000&q=70',
    amazonUrl: 'https://www.amazon.com/s?k=premium+printer+paper+letter',
    category: 'Digital/Seasonal',
    active: true,
    featured: false,
  },
  {
    id: 'amz-washi',
    title: 'Washi Tape Assortment',
    blurb: 'Seasonal and everyday tapes for journals and planner spreads.',
    highlights: ['Mixed patterns', 'Planner friendly', 'Gift-ready pack'],
    image: 'https://images.unsplash.com/photo-1513364776144-60967b0f800f?auto=format&fit=crop&w=800&h=1000&q=70',
    amazonUrl: 'https://www.amazon.com/s?k=washi+tape+set',
    category: 'Christmas & Digital',
    active: true,
    featured: false,
    badge: 'Seasonal',
  },
  {
    id: 'amz-stylus',
    title: 'Tablet Stylus Pen',
    blurb: 'Pressure-sensitive stylus for digital planners and annotation.',
    highlights: ['Tablet ready', 'Fine tip control', 'Digital planner companion'],
    image: 'https://images.unsplash.com/photo-1544244015-0df4b3ffc6b0?auto=format&fit=crop&w=800&h=1000&q=70',
    amazonUrl: 'https://www.amazon.com/s?k=stylus+pen+for+tablet',
    category: 'Digital/Seasonal',
    active: true,
    featured: false,
  },
]

function parseHighlights(raw: unknown, blurb = ''): string[] {
  if (Array.isArray(raw)) {
    return raw.map((part) => String(part || '').trim()).filter(Boolean).slice(0, 5)
  }
  if (typeof raw === 'string' && raw.trim()) {
    return raw
      .split(/\n|•|;|\|/)
      .map((part) => part.replace(/^[-*]\s*/, '').trim())
      .filter(Boolean)
      .slice(0, 5)
  }
  if (blurb.trim()) {
    return blurb
      .split(/[.!?]/)
      .map((part) => part.trim())
      .filter((part) => part.length > 12)
      .slice(0, 3)
  }
  return []
}

export function isValidAffiliateUrl(url: string) {
  const src = String(url || '').trim()
  if (!/^https?:\/\//i.test(src)) return false
  try {
    const next = new URL(src)
    return next.protocol === 'http:' || next.protocol === 'https:'
  } catch {
    return false
  }
}

export function matchesAffiliateFilter(category: string, filter: AffiliateFilter) {
  if (filter === 'All') return true
  const cat = String(category || '').toLowerCase()
  if (filter === 'Kitchen') return cat.includes('kitchen')
  if (filter === 'Home') return cat.includes('home') || cat.includes('desk') || cat.includes('creator')
  // Digital/Seasonal + Christmas & Digital
  return (
    cat.includes('digital') ||
    cat.includes('season') ||
    cat.includes('christmas') ||
    cat.includes('planner') ||
    cat.includes('print') ||
    cat.includes('station')
  )
}

export function parseAmazonShelf(raw: unknown): AmazonAffiliateShelf {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    return { ...emptyAmazonShelf, products: [...amazonAffiliateProducts] }
  }
  const row = raw as Partial<AmazonAffiliateShelf>
  const products = Array.isArray(row.products)
    ? row.products
        .map((item) => normalizeProduct(item))
        .filter((item): item is AmazonAffiliateProduct => Boolean(item))
    : []
  return {
    associateTag: String(row.associateTag || DEFAULT_AMAZON_ASSOCIATE_TAG).trim() || DEFAULT_AMAZON_ASSOCIATE_TAG,
    live: row.live !== false,
    products,
  }
}

export function normalizeProduct(raw: unknown): AmazonAffiliateProduct | null {
  if (!raw || typeof raw !== 'object') return null
  const row = raw as Partial<AmazonAffiliateProduct> & {
    priceNote?: string
    highlights?: unknown
    imageUrl?: string
  }
  const title = String(row.title || '').trim()
  const amazonUrl = String(row.amazonUrl || '').trim()
  if (!title || !amazonUrl) return null
  const blurb = String(row.blurb || '').trim()
  return {
    id: String(row.id || `amz-${Date.now().toString(36)}`).trim(),
    title,
    blurb,
    highlights: parseHighlights(row.highlights, blurb),
    image: String(row.image || row.imageUrl || '').trim(),
    amazonUrl,
    category: String(row.category || 'Kitchen').trim() || 'Kitchen',
    active: row.active !== false,
    featured: Boolean(row.featured),
    badge: String(row.badge || '').trim() || undefined,
  }
}

export function extractAmazonAsin(url: string) {
  const src = String(url || '').trim()
  const match = src.match(/\/(?:dp|gp\/product|product)\/([A-Z0-9]{10})(?:[/?]|$)/i)
  return match?.[1]?.toUpperCase() || ''
}

export function amazonProductUrlFromInput(input: string, tag = '') {
  const raw = String(input || '').trim()
  if (!raw) return ''
  const asin = extractAmazonAsin(raw)
  const base = asin
    ? `https://www.amazon.com/dp/${asin}`
    : /^https?:\/\//i.test(raw)
      ? raw
      : `https://www.amazon.com/s?k=${encodeURIComponent(raw)}`
  return amazonTaggedUrl(base, tag)
}

export function amazonTaggedUrl(url: string, tag = '') {
  const src = String(url || '').trim()
  if (!src) return '#'
  // Short links (amzn.to) already carry tracking — do not rewrite.
  if (/amzn\.to\//i.test(src)) return src
  const useTag = String(tag || DEFAULT_AMAZON_ASSOCIATE_TAG).trim()
  if (!useTag) return src
  try {
    const next = new URL(src)
    if (!/amazon\./i.test(next.hostname)) return src
    next.searchParams.set('tag', useTag)
    return next.toString()
  } catch {
    const join = src.includes('?') ? '&' : '?'
    return `${src}${join}tag=${encodeURIComponent(useTag)}`
  }
}

/** Active products for the public Affiliate tab (featured first). */
export function publicAmazonProducts(shelf: AmazonAffiliateShelf | null | undefined) {
  const parsed = shelf ? parseAmazonShelf(shelf) : parseAmazonShelf(null)
  if (!parsed.live) return []
  const source = parsed.products.length ? parsed.products : amazonAffiliateProducts
  return source
    .filter((item) => item.active !== false)
    .slice()
    .sort((a, b) => Number(b.featured) - Number(a.featured) || a.title.localeCompare(b.title))
}

export function filterAffiliateProducts(
  products: AmazonAffiliateProduct[],
  filter: AffiliateFilter,
  query: string,
) {
  const q = query.trim().toLowerCase()
  return products.filter((item) => {
    if (!matchesAffiliateFilter(item.category, filter)) return false
    if (!q) return true
    const hay = `${item.title} ${item.blurb} ${item.category} ${item.highlights.join(' ')}`.toLowerCase()
    return hay.includes(q)
  })
}

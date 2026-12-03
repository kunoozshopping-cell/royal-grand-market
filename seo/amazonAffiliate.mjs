import { ORIGIN } from './config.mjs'
import { esc, seoText } from './text.mjs'

export const AMAZON_AFFILIATE_KEY = 'rgm-amazon-affiliate'
export const DEFAULT_AMAZON_ASSOCIATE_TAG = 'royalgrandmar-20'
export const AMAZON_DISCLOSURE = 'As an Amazon Associate I earn from qualifying purchases.'

const STARTER = [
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

function parseHighlights(raw, blurb = '') {
  if (Array.isArray(raw)) return raw.map((part) => String(part || '').trim()).filter(Boolean).slice(0, 5)
  if (typeof raw === 'string' && raw.trim()) {
    return raw
      .split(/\n|•|;|\|/)
      .map((part) => part.replace(/^[-*]\s*/, '').trim())
      .filter(Boolean)
      .slice(0, 5)
  }
  if (String(blurb || '').trim()) {
    return String(blurb)
      .split(/[.!?]/)
      .map((part) => part.trim())
      .filter((part) => part.length > 12)
      .slice(0, 3)
  }
  return []
}

function normalizeProduct(raw) {
  if (!raw || typeof raw !== 'object') return null
  const title = String(raw.title || '').trim()
  const amazonUrl = String(raw.amazonUrl || '').trim()
  if (!title || !amazonUrl) return null
  const blurb = String(raw.blurb || '').trim()
  return {
    id: String(raw.id || '').trim() || `amz-${Math.random().toString(36).slice(2, 9)}`,
    title,
    blurb,
    highlights: parseHighlights(raw.highlights, blurb),
    image: String(raw.image || '').trim(),
    amazonUrl,
    category: String(raw.category || 'Kitchen').trim() || 'Kitchen',
    active: raw.active !== false,
    featured: Boolean(raw.featured),
    badge: String(raw.badge || '').trim() || '',
  }
}

export function parseAmazonShelf(raw) {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    return { associateTag: DEFAULT_AMAZON_ASSOCIATE_TAG, live: true, products: STARTER.map((row) => ({ ...row })) }
  }
  const products = Array.isArray(raw.products) ? raw.products.map(normalizeProduct).filter(Boolean) : []
  return {
    associateTag: String(raw.associateTag || DEFAULT_AMAZON_ASSOCIATE_TAG).trim() || DEFAULT_AMAZON_ASSOCIATE_TAG,
    live: raw.live !== false,
    products,
  }
}

export function amazonShelfFromDesk(desk) {
  return parseAmazonShelf(desk?.[AMAZON_AFFILIATE_KEY]?.payload)
}

export function publicAmazonProductsFromDesk(desk) {
  const shelf = amazonShelfFromDesk(desk)
  if (!shelf.live) return { shelf, products: [] }
  const source = shelf.products.length ? shelf.products : STARTER.map((row) => ({ ...row }))
  const products = source
    .filter((item) => item.active !== false)
    .slice()
    .sort((a, b) => Number(b.featured) - Number(a.featured) || a.title.localeCompare(b.title))
  return { shelf, products }
}

export function findAmazonProduct(desk, id) {
  const want = String(id || '').trim()
  if (!want) return null
  const { products, shelf } = publicAmazonProductsFromDesk(desk)
  const product = products.find((row) => row.id === want) || null
  return product ? { product, shelf } : null
}

export function amazonTaggedUrl(url, tag = '') {
  const src = String(url || '').trim()
  if (!src) return '#'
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

export function affiliateHubUrl() {
  return `${ORIGIN}/affiliate`
}

export function affiliateProductUrl(id) {
  return `${ORIGIN}/affiliate/${encodeURIComponent(String(id || '').trim())}`
}

export function affiliateNotifyUrls(ids = []) {
  const urls = [affiliateHubUrl()]
  for (const id of ids) {
    if (id) urls.push(affiliateProductUrl(id))
  }
  return urls
}

export { esc, seoText, STARTER as amazonStarterProducts, AMAZON_DISCLOSURE as disclosure }

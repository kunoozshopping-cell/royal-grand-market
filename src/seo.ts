import { useEffect } from 'react'
import { normalizeMarket } from './catalogTaxonomy'
import type { Listing } from './data'
import { categoryBySlug, marketToSlug, SEO_CATEGORIES } from './seoCategories'
import { PRODUCTION_ORIGIN } from './siteUrl'

export { categoryBySlug, marketToSlug, normalizeMarket }

/** Strip every http(s) URL and collapse whitespace. Keep in sync with seo/text.mjs. */
export function seoText(value: unknown, max = 0) {
  let text = String(value ?? '')
    .replace(/https?:\/\/\S+/gi, ' ')
    .replace(/\s+/g, ' ')
    .trim()
  if (max > 0 && text.length > max) {
    const cut = text.slice(0, max)
    const at = cut.lastIndexOf(' ')
    text = (at > 40 ? cut.slice(0, at) : cut).trim()
    if (!/[.!?]$/.test(text)) text = `${text}…`
  }
  return text
}

export function cleanTitle(title: unknown) {
  return String(title ?? '')
    .replace(/\s*[|\-–—]\s*(Royal Grand Market|RGM)\s*$/i, '')
    .replace(/\s+/g, ' ')
    .trim()
}

function firstSentence(text: string) {
  const clean = seoText(text)
  if (!clean) return ''
  const match = clean.match(/^(.+?[.!?])(\s|$)/)
  return match ? match[1].trim() : clean
}

function trimAtWord(title: string, max: number) {
  if (title.length <= max) return title
  const cut = title.slice(0, max)
  const at = cut.lastIndexOf(' ')
  return (at > 20 ? cut.slice(0, at) : cut).trim()
}

export type SeoListingInput = {
  id: string
  title: string
  price: number
  seller?: string
  category?: string
  market?: string
  blurb?: string
  description?: string
  tags?: string[]
  image?: string
  images?: string[]
  subcategory?: string
  /** Watermarked demo (Listing.previewVideo) — https only is used. */
  previewVideo?: string
}

function trimTrailingSeparators(title: string) {
  let value = String(title || '').trimEnd()
  let prev = ''
  while (value !== prev) {
    prev = value
    value = value
      .replace(/\s+\|\s*$/u, '')
      .replace(/\s+–\s*$/u, '')
      .replace(/\s+-\s*$/u, '')
      .replace(/:\s*$/u, '')
      .replace(/,\s*$/u, '')
      .trimEnd()
  }
  return value.trim()
}

function shortenProductTitle(raw: string, max: number) {
  if (raw.length <= max) return trimTrailingSeparators(raw)
  const seps = [' | ', ' – ', ' - ', ': ']
  let best = ''
  for (const sep of seps) {
    let idx = raw.lastIndexOf(sep)
    while (idx > 0) {
      const candidate = raw.slice(0, idx).trim()
      if (candidate.length > 0 && candidate.length <= max && candidate.length >= best.length) {
        best = candidate
      }
      idx = raw.lastIndexOf(sep, idx - 1)
    }
  }
  if (best) return trimTrailingSeparators(best)
  return trimTrailingSeparators(trimAtWord(raw, max))
}

/** Identical rules to seo/head.mjs productTitleText. */
export function listingTitle(item: SeoListingInput) {
  const raw = cleanTitle(item.title) || 'Product'
  const isFree = Number(item.price) === 0
  const alreadyFree = /\bfree\b/i.test(raw)
  const suffix = isFree && !alreadyFree ? ' — Free download' : ''
  const brand = ' | RGM'
  const max = 60
  const withFree = `${raw}${suffix}${brand}`
  if (withFree.length <= max) return withFree
  const plain = `${raw}${brand}`
  if (plain.length <= max) return plain
  const budget = Math.max(8, max - brand.length - 1)
  const shortened = trimTrailingSeparators(shortenProductTitle(raw, budget) || trimAtWord(raw, budget))
  return `${shortened}…${brand}`
}

/** Identical rules to seo/head.mjs productDescriptionText. */
export function listingDescription(item: SeoListingInput) {
  const category = seoText(String(item.category || item.market || 'digital file').toLowerCase()) || 'digital file'
  const seller = seoText(item.seller || 'RGM') || 'RGM'
  const kind = Number(item.price) === 0 ? 'Free' : 'Digital'
  const tail = `${kind} ${category} by ${seller}. Instant download on RGM.`
  const lead = firstSentence(item.description || item.blurb || '')
  let text = lead ? `${lead} ${tail}` : tail
  if (text.length > 155) text = seoText(text, 155)
  return text
}

function httpsImage(url: string | undefined) {
  const src = String(url || '').trim()
  if (/^https:\/\//i.test(src)) return src
  return `${PRODUCTION_ORIGIN}/og-default.png`
}

export function listingSeo(item: SeoListingInput) {
  const market = normalizeMarket(item.category || item.market || '')
  const title = listingTitle({ ...item, category: market })
  const description = listingDescription({ ...item, category: market })
  const image = httpsImage(item.image || item.images?.[0])
  const url = `${PRODUCTION_ORIGIN}/item/${encodeURIComponent(item.id)}`
  return {
    id: item.id,
    title,
    description,
    image,
    url,
    category: market,
    categorySlug: marketToSlug(market),
  }
}

function setMeta(attr: 'name' | 'property', key: string, content: string) {
  let node = document.head.querySelector(`meta[${attr}="${key}"]`) as HTMLMetaElement | null
  if (!node) {
    node = document.createElement('meta')
    node.setAttribute(attr, key)
    document.head.appendChild(node)
  }
  node.content = content
}

function setCanonical(href: string) {
  let link = document.head.querySelector('link[rel="canonical"]') as HTMLLinkElement | null
  if (!link) {
    link = document.createElement('link')
    link.rel = 'canonical'
    document.head.appendChild(link)
  }
  link.href = href
}

function setJsonLd(data: Record<string, unknown> | null) {
  let node = document.getElementById('rgm-page-jsonld') as HTMLScriptElement | null
  if (!data) {
    // Never strip Product/Collection JSON-LD while still on item/category/shop URLs.
    const path = typeof window !== 'undefined' ? window.location.pathname : ''
    if (/^\/(item|c|shop)(\/|$)/.test(path)) return
    node?.remove()
    return
  }
  if (!node) {
    node = document.createElement('script')
    node.type = 'application/ld+json'
    node.id = 'rgm-page-jsonld'
    document.head.appendChild(node)
  }
  node.textContent = JSON.stringify(data).replace(/</g, '\\u003c')
}

const homeTitle = 'Future-Ready Digital Assets | Royal Grand Market'
const homeDescription =
  'Royal Grand Market — future-ready digital assets for modern creators. Free planners, social kits, and faceless B-roll. Instant download.'

function applyHomeHead() {
  document.title = homeTitle
  setMeta('name', 'description', homeDescription)
  setCanonical(`${PRODUCTION_ORIGIN}/`)
  setMeta('property', 'og:type', 'website')
  setMeta('property', 'og:title', homeTitle)
  setMeta('property', 'og:description', homeDescription)
  setMeta('property', 'og:url', `${PRODUCTION_ORIGIN}/`)
  setMeta('name', 'twitter:title', homeTitle)
  setMeta('name', 'twitter:description', homeDescription)
  setJsonLd(null)
}

function applyProductHead(item: SeoListingInput) {
  const seo = listingSeo(item)
  document.title = seo.title
  setMeta('name', 'description', seo.description)
  setCanonical(seo.url)
  setMeta('property', 'og:type', 'product')
  setMeta('property', 'og:title', seo.title)
  setMeta('property', 'og:description', seo.description)
  setMeta('property', 'og:url', seo.url)
  setMeta('property', 'og:image', seo.image)
  setMeta('name', 'twitter:card', 'summary_large_image')
  setMeta('name', 'twitter:title', seo.title)
  setMeta('name', 'twitter:description', seo.description)
  setMeta('name', 'twitter:image', seo.image)
  // The server already sent the full @graph (Product + BreadcrumbList + VideoObject) for this
  // exact product when the page was opened on its own URL: keep it untouched.
  if (serverGraphIsFor(item.id)) return
  setJsonLd(productGraph(item, seo))
}

/** True when #rgm-page-jsonld already holds a server @graph whose Product sku is this id. */
function serverGraphIsFor(id: string) {
  const node = typeof document !== 'undefined' ? document.getElementById('rgm-page-jsonld') : null
  if (!node?.textContent) return false
  try {
    const data = JSON.parse(node.textContent) as { '@graph'?: Array<Record<string, unknown>> }
    const graph = Array.isArray(data['@graph']) ? data['@graph'] : []
    return graph.some((row) => row['@type'] === 'Product' && row.sku === id)
  } catch {
    return false
  }
}

/** Same rule as seo/text.mjs parseCreatedAt: 13-digit ms timestamp inside the id. */
function createdAtFromId(id: string) {
  const match = String(id || '').match(/(?:^|-)(\d{13})(?:-|$)/)
  if (!match) return ''
  const ms = Number(match[1])
  return Number.isFinite(ms) && ms > 1e12 ? new Date(ms).toISOString() : ''
}

function httpsOnly(value: string | undefined) {
  const src = String(value || '').trim()
  return /^https:\/\//i.test(src) ? src : ''
}

/** Client mirror of seo/head.mjs productHead @graph (used after in-app navigation). */
function productGraph(item: SeoListingInput, seo: ReturnType<typeof listingSeo>) {
  const name = cleanTitle(item.title) || item.title
  const images = (item.images && item.images.length ? item.images : [item.image || ''])
    .map((src) => httpsOnly(src))
    .filter(Boolean)
    .slice(0, 5)
  const imageList = images.length ? images : [seo.image]
  const keywords = (item.tags || []).map((tag) => seoText(tag)).filter(Boolean).join(', ')
  const seller = item.seller || 'RGM'
  const graph: Array<Record<string, unknown>> = [
    {
      '@type': 'Product',
      name,
      description: seo.description,
      image: imageList,
      sku: item.id,
      category: seo.category,
      brand: { '@type': 'Brand', name: seller },
      ...(keywords ? { keywords } : {}),
      offers: {
        '@type': 'Offer',
        url: seo.url,
        price: Number(item.price).toFixed(2),
        priceCurrency: 'USD',
        availability: 'https://schema.org/InStock',
        itemCondition: 'https://schema.org/NewCondition',
        seller: { '@type': 'Organization', name: seller },
      },
    },
    {
      '@type': 'BreadcrumbList',
      itemListElement: [
        { '@type': 'ListItem', position: 1, name: 'Home', item: `${PRODUCTION_ORIGIN}/` },
        { '@type': 'ListItem', position: 2, name: seo.category, item: `${PRODUCTION_ORIGIN}/c/${seo.categorySlug}` },
        { '@type': 'ListItem', position: 3, name, item: seo.url },
      ],
    },
  ]
  const demo = httpsOnly(item.previewVideo)
  const uploadDate = createdAtFromId(item.id)
  if (seo.category === 'Faceless video & B-roll' && demo && uploadDate) {
    const durationRaw = String((item as { duration?: string | number }).duration || '').trim()
    let duration = ''
    if (/^P/i.test(durationRaw)) duration = durationRaw
    else {
      const seconds = Number(durationRaw)
      if (Number.isFinite(seconds) && seconds > 0) duration = `PT${Math.round(seconds)}S`
    }
    graph.push({
      '@type': 'VideoObject',
      name,
      description: seo.description,
      thumbnailUrl: imageList[0],
      uploadDate,
      contentUrl: demo,
      embedUrl: seo.url,
      ...(duration ? { duration } : {}),
    })
  }
  return { '@context': 'https://schema.org', '@graph': graph }
}

function applyCategoryHead(marketOrSlug: string) {
  const fromSlug = categoryBySlug(marketOrSlug)
  const fromMarket = SEO_CATEGORIES.find((row) => row.market === normalizeMarket(marketOrSlug))
  const known = fromSlug || fromMarket
  const market = known?.market || normalizeMarket(marketOrSlug)
  const slug = known?.slug || marketToSlug(market)
  const rawTitle = known?.title || `${market} | Royal Grand Market`
  const title =
    rawTitle.length <= 60
      ? rawTitle
      : `${trimTrailingSeparators(shortenProductTitle(rawTitle, 53) || trimAtWord(rawTitle, 53))}… | RGM`
  const description =
    known?.description ||
    `Browse ${market.toLowerCase()} digital downloads on Royal Grand Market. Instant download from RGM Official and approved sellers.`
  const url = `${PRODUCTION_ORIGIN}/c/${slug}`
  document.title = title
  setMeta('name', 'description', description)
  setCanonical(url)
  setMeta('property', 'og:type', 'website')
  setMeta('property', 'og:title', title)
  setMeta('property', 'og:description', description)
  setMeta('property', 'og:url', url)
  setMeta('name', 'twitter:title', title)
  setMeta('name', 'twitter:description', description)
  setJsonLd({
    '@context': 'https://schema.org',
    '@type': 'CollectionPage',
    name: title,
    description,
    url,
  })
}

function applyShopHead(shopName: string) {
  const name = shopName.trim() || 'Shop'
  const title = `${name} shop | Royal Grand Market`
  const description = seoText(`Digital downloads from ${name} on Royal Grand Market.`, 155)
  const url = `${PRODUCTION_ORIGIN}/shop/${encodeURIComponent(name)}`
  document.title = title
  setMeta('name', 'description', description)
  setCanonical(url)
  setMeta('property', 'og:type', 'website')
  setMeta('property', 'og:title', title)
  setMeta('property', 'og:description', description)
  setMeta('property', 'og:url', url)
  setMeta('name', 'twitter:title', title)
  setMeta('name', 'twitter:description', description)
  setJsonLd({
    '@context': 'https://schema.org',
    '@type': 'CollectionPage',
    name: title,
    description,
    url,
  })
}

export type PageSeoState = {
  pathname?: string
  listing?: SeoListingInput | Listing | null
  categoryMarket?: string | null
  shopName?: string | null
}

/**
 * Single source of truth for document head. Driven by the current URL.
 * Never writes the home head while on /item/, /c/, or /shop/.
 * Until a listing is known on /item/<id>, leaves the server-rendered head untouched.
 */
export function syncDocumentHead(state: PageSeoState = {}) {
  if (typeof document === 'undefined') return
  const pathname = state.pathname ?? (typeof window !== 'undefined' ? window.location.pathname : '/')

  const itemMatch = pathname.match(/^\/item\/([^/]+)\/?$/)
  if (itemMatch) {
    const listing = state.listing
    if (listing?.id && listing.title) {
      applyProductHead({
        id: listing.id,
        title: listing.title,
        price: listing.price,
        seller: listing.seller,
        category: 'category' in listing ? String((listing as SeoListingInput).category || '') : '',
        market: 'market' in listing ? String(listing.market || '') : '',
        blurb: 'blurb' in listing ? String(listing.blurb || '') : '',
        description: 'description' in listing ? String((listing as SeoListingInput).description || '') : '',
        tags: listing.tags,
        image: 'image' in listing ? String(listing.image || '') : '',
        images: 'gallery' in listing && Array.isArray((listing as Listing).gallery) ? (listing as Listing).gallery : undefined,
        subcategory: 'subcategory' in listing ? String(listing.subcategory || '') : '',
        previewVideo: 'previewVideo' in listing ? String((listing as Listing).previewVideo || '') : '',
      })
    }
    return
  }

  const categoryMatch = pathname.match(/^\/c\/([^/]+)\/?$/)
  if (categoryMatch) {
    const slug = decodeURIComponent(categoryMatch[1])
    applyCategoryHead(state.categoryMarket || slug)
    return
  }

  const shopMatch = pathname.match(/^\/shop\/([^/]+)\/?$/)
  if (shopMatch) {
    const slug = decodeURIComponent(shopMatch[1])
    applyShopHead(state.shopName || slug)
    return
  }

  if (pathname === '/' || pathname === '') {
    applyHomeHead()
  }
}

/** One URL-driven head sync for the buyer app. No cleanup that writes home head. */
export function usePageSeo(state: Omit<PageSeoState, 'pathname'> = {}) {
  const listing = state.listing
  const categoryMarket = state.categoryMarket
  const shopName = state.shopName

  useEffect(() => {
    function run() {
      syncDocumentHead({
        pathname: window.location.pathname,
        listing,
        categoryMarket,
        shopName,
      })
    }
    run()
    window.addEventListener('popstate', run)
    return () => {
      window.removeEventListener('popstate', run)
      // Do not apply home head here — parent/child cleanup order was overwriting product SEO.
    }
  }, [listing, categoryMarket, shopName])
}

/** @deprecated Use usePageSeo — kept as a thin alias for product pages. */
export function useListingSeo(item: Listing | SeoListingInput | null | undefined) {
  usePageSeo({ listing: item })
}

/** @deprecated Use usePageSeo — kept as a thin alias for category views. */
export function useCategorySeo(market: string | null | undefined) {
  usePageSeo({ categoryMarket: market })
}

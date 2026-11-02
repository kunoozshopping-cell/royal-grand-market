import { useEffect } from 'react'
import { normalizeMarket } from './catalogTaxonomy'
import type { Listing } from './data'
import { categoryBySlug, marketToSlug } from './seoCategories'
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
  // Only spaced separators — never cut inside ratios like 9:16 or 4:3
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
  const brand = ' | Royal Grand Market'
  let full = `${raw}${suffix}${brand}`
  if (full.length <= 65) return full
  full = `${raw}${suffix}`
  if (full.length <= 65) return full
  const budget = Math.max(20, 65 - suffix.length)
  const shortened = trimTrailingSeparators(shortenProductTitle(raw, Math.min(60, budget)))
  return `${shortened}${suffix}`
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

const homeTitle = 'Royal Grand Market (RGM) — Free Templates, Planners & Faceless B-Roll Videos'
const homeDescription =
  'Download free digital templates, printable planners, social media kits and faceless 4K vertical B-roll video loops. New files added weekly on Royal Grand Market.'

function applyHomeHead() {
  document.title = homeTitle
  setMeta('name', 'description', homeDescription)
  setCanonical(`${PRODUCTION_ORIGIN}/`)
  setMeta('property', 'og:type', 'website')
  setMeta('property', 'og:title', homeTitle)
  setMeta('property', 'og:description', homeDescription)
  setMeta('property', 'og:url', `${PRODUCTION_ORIGIN}/`)
  setJsonLd(null)
}

export function useListingSeo(item: Listing | SeoListingInput | null | undefined) {
  useEffect(() => {
    if (!item?.id || !item.title) {
      applyHomeHead()
      return
    }
    const seo = listingSeo({
      id: item.id,
      title: item.title,
      price: item.price,
      seller: item.seller,
      category: 'category' in item ? String((item as SeoListingInput).category || '') : '',
      market: 'market' in item ? String(item.market || '') : '',
      blurb: 'blurb' in item ? String(item.blurb || '') : '',
      description: 'description' in item ? String((item as SeoListingInput).description || '') : '',
      tags: item.tags,
      image: 'image' in item ? String(item.image || '') : '',
      images: 'gallery' in item && Array.isArray((item as Listing).gallery) ? (item as Listing).gallery : undefined,
      subcategory: 'subcategory' in item ? String(item.subcategory || '') : '',
    })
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
    setJsonLd({
      '@context': 'https://schema.org',
      '@type': 'Product',
      name: cleanTitle(item.title) || item.title,
      description: seo.description,
      sku: item.id,
      offers: {
        '@type': 'Offer',
        price: Number(item.price).toFixed(2),
        priceCurrency: 'USD',
        availability: 'https://schema.org/InStock',
        url: seo.url,
      },
    })
    return () => {
      applyHomeHead()
    }
  }, [item])
}

export function useCategorySeo(market: string | null | undefined) {
  useEffect(() => {
    if (!market || market === 'All') {
      applyHomeHead()
      return
    }
    const normalized = normalizeMarket(market)
    const slug = marketToSlug(normalized)
    const title = `${normalized} | Royal Grand Market`
    const description = `Browse ${normalized.toLowerCase()} digital downloads on Royal Grand Market. Instant download from RGM Official and approved sellers.`
    document.title = title
    setMeta('name', 'description', description)
    setCanonical(`${PRODUCTION_ORIGIN}/c/${slug}`)
    setMeta('property', 'og:title', title)
    setMeta('property', 'og:description', description)
    setMeta('property', 'og:url', `${PRODUCTION_ORIGIN}/c/${slug}`)
    return () => {
      applyHomeHead()
    }
  }, [market])
}

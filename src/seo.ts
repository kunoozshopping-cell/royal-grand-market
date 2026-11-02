import { useEffect } from 'react'
import type { Listing } from './data'
import { PRODUCTION_ORIGIN } from './siteUrl'

const OG_DEFAULT = `${PRODUCTION_ORIGIN}/og-default.png`

/** Strip every http(s) URL and collapse whitespace. Keep in sync with scripts/seoShared.mjs. */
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

function firstSentence(text: string) {
  const clean = seoText(text)
  if (!clean) return ''
  const match = clean.match(/^(.+?[.!?])(\s|$)/)
  return match ? match[1].trim() : clean
}

function trimTitleAtWord(title: string, max: number) {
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
}

/** Title-first <title>. Identical rules to scripts/seoShared.mjs listingTitle(). */
export function listingTitle(item: SeoListingInput) {
  const raw = seoText(item.title || 'Product') || 'Product'
  const free = Number(item.price) === 0
  const suffix = free ? ' — Free download' : ''
  const brand = ' | Royal Grand Market'
  let full = `${raw}${suffix}${brand}`
  if (full.length <= 65) return full
  full = `${raw}${suffix}`
  if (full.length <= 65) return full
  const budget = Math.max(20, 65 - suffix.length)
  return `${trimTitleAtWord(raw, budget)}${suffix}`
}

/** Meta description. Identical rules to scripts/seoShared.mjs listingDescription(). */
export function listingDescription(item: SeoListingInput) {
  const category = seoText(item.category || item.market || 'digital file') || 'digital file'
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
  return OG_DEFAULT
}

export function listingSeo(item: SeoListingInput) {
  const id = String(item.id || '').trim()
  const title = listingTitle(item)
  const description = listingDescription(item)
  const image = httpsImage(item.image || item.images?.[0])
  const url = `${PRODUCTION_ORIGIN}/item/${encodeURIComponent(id)}`
  const price = Number(item.price)
  const amount = Number.isFinite(price) && price >= 0 ? price.toFixed(2) : '0.00'
  const keywords = (item.tags || []).map((tag) => seoText(tag)).filter(Boolean).join(', ')
  const schema: Record<string, unknown> = {
    '@context': 'https://schema.org',
    '@type': 'Product',
    name: seoText(item.title) || 'Product',
    description,
    image: [image],
    sku: id,
    category: seoText(item.category || item.market || 'Digital file'),
    brand: { '@type': 'Brand', name: seoText(item.seller) || 'RGM' },
    offers: {
      '@type': 'Offer',
      url,
      price: amount,
      priceCurrency: 'USD',
      availability: 'https://schema.org/InStock',
    },
  }
  if (keywords) schema.keywords = keywords
  return { id, title, description, image, url, schema }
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
  const marker = 'rgm-product-jsonld'
  let node = document.getElementById(marker) as HTMLScriptElement | null
  if (!data) {
    node?.remove()
    return
  }
  if (!node) {
    node = document.createElement('script')
    node.type = 'application/ld+json'
    node.id = marker
    document.head.appendChild(node)
  }
  node.textContent = JSON.stringify(data)
}

/** Client-side tags for deep links / SPA navigation. Mirrors server headFor(). */
export function useListingSeo(item: Listing | SeoListingInput | null | undefined) {
  useEffect(() => {
    if (!item?.id || !item.title) {
      setJsonLd(null)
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
    })
    const previous = document.title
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
    setJsonLd(seo.schema)
    return () => {
      document.title = previous
      setJsonLd(null)
    }
  }, [item])
}

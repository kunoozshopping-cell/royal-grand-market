import { CATEGORIES, categoryBySlug } from './categories.mjs'
import { BRAND_SHORT, DEFAULT_IMAGE, ORIGIN, SITE } from './config.mjs'
import { cleanTitle, esc, firstSentence, jsonLd, seoText, trimAtWord } from './text.mjs'

function trimTrailingSeparators(title) {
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

function shortenProductTitle(raw, max) {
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

export function productTitleText(item) {
  const raw = cleanTitle(item?.title) || 'Product'
  const isFree = item?.free || Number(item?.price) === 0
  const alreadyFree = /\bfree\b/i.test(raw)
  const suffix = isFree && !alreadyFree ? ' — Free download' : ''
  const brand = ` | ${SITE}`
  let full = `${raw}${suffix}${brand}`
  if (full.length <= 65) return full
  full = `${raw}${suffix}`
  if (full.length <= 65) return full
  const budget = Math.max(20, 65 - suffix.length)
  const shortened = trimTrailingSeparators(shortenProductTitle(raw, Math.min(60, budget)))
  return `${shortened}${suffix}`
}

export function productDescriptionText(item) {
  const category = seoText(String(item?.category || 'digital file').toLowerCase()) || 'digital file'
  const seller = seoText(item?.seller || BRAND_SHORT) || BRAND_SHORT
  const kind = item?.free || Number(item?.price) === 0 ? 'Free' : 'Digital'
  const tail = `${kind} ${category} by ${seller}. Instant download on RGM.`
  const lead = firstSentence(item?.description || '')
  let text = lead ? `${lead} ${tail}` : tail
  if (text.length > 155) text = seoText(text, 155)
  return text
}

function imageFor(item) {
  const src = item?.images?.[0]
  return src && /^https:\/\//i.test(src) ? src : DEFAULT_IMAGE
}

function money(price) {
  const n = Number(price)
  return Number.isFinite(n) && n >= 0 ? n.toFixed(2) : '0.00'
}

function metaRobots() {
  return '    <meta name="robots" content="index,follow,max-image-preview:large,max-video-preview:-1" />'
}

function twitterBlock(title, description, image) {
  return `    <meta name="twitter:card" content="summary_large_image" />
    <meta name="twitter:title" content="${esc(title)}" />
    <meta name="twitter:description" content="${esc(description)}" />
    <meta name="twitter:image" content="${esc(image)}" />`
}

export function productHead(item) {
  const title = productTitleText(item)
  const description = productDescriptionText(item)
  const url = `${ORIGIN}/item/${encodeURIComponent(item.id)}`
  const image = imageFor(item)
  const amount = money(item.price)
  const keywords = (item.tags || []).map((tag) => seoText(tag)).filter(Boolean).join(', ')
  const catUrl = `${ORIGIN}/c/${item.categorySlug}`

  const graph = [
    {
      '@type': 'Product',
      name: item.title,
      description,
      image: (item.images || []).length ? item.images : [image],
      sku: item.id,
      category: item.category,
      brand: { '@type': 'Brand', name: item.seller },
      ...(keywords ? { keywords } : {}),
      offers: {
        '@type': 'Offer',
        url,
        price: amount,
        priceCurrency: 'USD',
        availability: 'https://schema.org/InStock',
        itemCondition: 'https://schema.org/NewCondition',
        seller: { '@type': 'Organization', name: item.seller },
      },
    },
    {
      '@type': 'BreadcrumbList',
      itemListElement: [
        { '@type': 'ListItem', position: 1, name: 'Home', item: `${ORIGIN}/` },
        { '@type': 'ListItem', position: 2, name: item.category, item: catUrl },
        { '@type': 'ListItem', position: 3, name: item.title, item: url },
      ],
    },
  ]

  if (item.isVideo && item.demoUrl) {
    graph.push({
      '@type': 'VideoObject',
      name: item.title,
      description,
      thumbnailUrl: image,
      uploadDate: item.createdAt,
      contentUrl: item.demoUrl,
      embedUrl: url,
    })
  }

  return `    <title>${esc(title)}</title>
    <meta name="description" content="${esc(description)}" />
    <link rel="canonical" href="${esc(url)}" />
${metaRobots()}
    <meta property="og:type" content="product" />
    <meta property="og:site_name" content="${esc(SITE)}" />
    <meta property="og:title" content="${esc(title)}" />
    <meta property="og:description" content="${esc(description)}" />
    <meta property="og:url" content="${esc(url)}" />
    <meta property="og:image" content="${esc(image)}" />
    <meta property="og:image:alt" content="${esc(item.title)}" />
    <meta property="product:price:amount" content="${esc(amount)}" />
    <meta property="product:price:currency" content="USD" />
${twitterBlock(title, description, image)}
    <script type="application/ld+json" id="rgm-page-jsonld">${jsonLd({
      '@context': 'https://schema.org',
      '@graph': graph,
    })}</script>`
}

export function categoryHead(cat, items) {
  const title = cat.title
  const description = cat.description
  const url = `${ORIGIN}/c/${cat.slug}`
  const image = items[0]?.images?.[0] || DEFAULT_IMAGE
  const list = items.slice(0, 24).map((item, index) => ({
    '@type': 'ListItem',
    position: index + 1,
    url: `${ORIGIN}/item/${encodeURIComponent(item.id)}`,
    name: item.title,
  }))

  return `    <title>${esc(title)}</title>
    <meta name="description" content="${esc(description)}" />
    <link rel="canonical" href="${esc(url)}" />
${metaRobots()}
    <meta property="og:type" content="website" />
    <meta property="og:site_name" content="${esc(SITE)}" />
    <meta property="og:title" content="${esc(title)}" />
    <meta property="og:description" content="${esc(description)}" />
    <meta property="og:url" content="${esc(url)}" />
    <meta property="og:image" content="${esc(image)}" />
${twitterBlock(title, description, image)}
    <script type="application/ld+json" id="rgm-page-jsonld">${jsonLd({
      '@context': 'https://schema.org',
      '@graph': [
        {
          '@type': 'CollectionPage',
          name: title,
          description,
          url,
        },
        {
          '@type': 'ItemList',
          itemListElement: list,
        },
      ],
    })}</script>`
}

export function shopHead(shop, items) {
  const title = `${shop.name} shop | ${SITE}`
  const description = seoText(
    `Digital downloads from ${shop.name} on Royal Grand Market. ${items.length} public file${items.length === 1 ? '' : 's'}.`,
    155,
  )
  const url = `${ORIGIN}/shop/${encodeURIComponent(shop.slug || shop.name)}`
  const image = items[0]?.images?.[0] || DEFAULT_IMAGE
  const list = items.slice(0, 24).map((item, index) => ({
    '@type': 'ListItem',
    position: index + 1,
    url: `${ORIGIN}/item/${encodeURIComponent(item.id)}`,
    name: item.title,
  }))

  return `    <title>${esc(title)}</title>
    <meta name="description" content="${esc(description)}" />
    <link rel="canonical" href="${esc(url)}" />
${metaRobots()}
    <meta property="og:type" content="website" />
    <meta property="og:site_name" content="${esc(SITE)}" />
    <meta property="og:title" content="${esc(title)}" />
    <meta property="og:description" content="${esc(description)}" />
    <meta property="og:url" content="${esc(url)}" />
    <meta property="og:image" content="${esc(image)}" />
${twitterBlock(title, description, image)}
    <script type="application/ld+json" id="rgm-page-jsonld">${jsonLd({
      '@context': 'https://schema.org',
      '@graph': [
        { '@type': 'CollectionPage', name: title, description, url },
        { '@type': 'ItemList', itemListElement: list },
      ],
    })}</script>`
}

export function homeHead() {
  const title = 'Royal Grand Market (RGM) — Free Templates, Planners & Faceless B-Roll Videos'
  const description =
    'Download free digital templates, printable planners, social media kits and faceless 4K vertical B-roll video loops. New files added weekly on Royal Grand Market.'
  const url = `${ORIGIN}/`
  return `    <title>${esc(title)}</title>
    <meta name="description" content="${esc(description)}" />
    <link rel="canonical" href="${esc(url)}" />
${metaRobots()}
    <meta property="og:type" content="website" />
    <meta property="og:site_name" content="${esc(SITE)}" />
    <meta property="og:title" content="${esc(title)}" />
    <meta property="og:description" content="${esc(description)}" />
    <meta property="og:url" content="${esc(url)}" />
    <meta property="og:image" content="${esc(DEFAULT_IMAGE)}" />
${twitterBlock(title, description, DEFAULT_IMAGE)}`
}

export function noIndexHead(extra = '') {
  return `    <meta name="robots" content="noindex" />
${extra}`
}

export { categoryBySlug, CATEGORIES, productTitleText as listingTitle, productDescriptionText as listingDescription }

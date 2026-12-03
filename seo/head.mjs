import { CATEGORIES, categoryBySlug } from './categories.mjs'
import { categoryFaqs } from './categoryText.mjs'
import { BRAND_SHORT, DEFAULT_IMAGE, ORIGIN, SITE } from './config.mjs'
import { isIndexableListing } from './listingQuality.mjs'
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

export function productDescriptionText(item) {
  const category = seoText(String(item?.category || 'digital file').toLowerCase()) || 'digital file'
  const seller = seoText(item?.seller || BRAND_SHORT) || BRAND_SHORT
  const kind = item?.free || Number(item?.price) === 0 ? 'Free' : 'Digital'
  const tail = `${kind} ${category} by ${seller}. Instant download on RGM.`
  const lead = firstSentence(item?.longDescription || item?.description || '')
  let text = lead ? `${lead} ${tail}` : tail
  // Keep meta descriptions 150–155 chars, cut at a word boundary (never mid-word).
  if (text.length > 155) text = seoText(text, 155)
  if (text.length > 155) text = seoText(text, 150)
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

function metaRobots(indexable = true) {
  if (!indexable) return '    <meta name="robots" content="noindex,follow" />'
  return '    <meta name="robots" content="index,follow,max-image-preview:large,max-video-preview:-1" />'
}

function videoDurationIso(value) {
  const raw = String(value || '').trim()
  if (!raw) return ''
  if (/^P/i.test(raw)) return raw
  const seconds = Number(raw)
  if (Number.isFinite(seconds) && seconds > 0) {
    const whole = Math.round(seconds)
    return `PT${whole}S`
  }
  return ''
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
  const indexable = isIndexableListing(item)
  const duration = videoDurationIso(item.duration)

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
      ...(duration ? { duration } : {}),
    })
  }

  return `    <title>${esc(title)}</title>
    <meta name="description" content="${esc(description)}" />
    <link rel="canonical" href="${esc(url)}" />
${metaRobots(indexable)}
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

export function categoryTitleText(cat) {
  const brand = ' | RGM'
  const raw = String(cat?.title || cat?.h1 || 'Category').trim() || 'Category'
  if (raw.length <= 60) return raw
  const withBrand = `${raw}${brand}`
  if (withBrand.length <= 60) return withBrand
  const budget = Math.max(8, 60 - brand.length - 1)
  const shortened = trimTrailingSeparators(shortenProductTitle(raw, budget) || trimAtWord(raw, budget))
  return `${shortened}…${brand}`
}

export function categoryHead(cat, items) {
  const title = categoryTitleText(cat)
  const description = cat.description
  const url = `${ORIGIN}/c/${cat.slug}`
  const image = items[0]?.images?.[0] || DEFAULT_IMAGE
  const list = items.slice(0, 24).map((item, index) => ({
    '@type': 'ListItem',
    position: index + 1,
    url: `${ORIGIN}/item/${encodeURIComponent(item.id)}`,
    name: item.title,
  }))
  const faqs = categoryFaqs(cat.slug)
  const graph = [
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
  ]
  if (faqs.length) {
    graph.push({
      '@type': 'FAQPage',
      mainEntity: faqs.map((row) => ({
        '@type': 'Question',
        name: row.q,
        acceptedAnswer: { '@type': 'Answer', text: row.a },
      })),
    })
  }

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
      '@graph': graph,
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
  const title = 'Future-Ready Digital Assets | Royal Grand Market'
  const description =
    'Royal Grand Market — future-ready digital assets for modern creators. Free planners, social kits, and faceless B-roll. Instant download.'
  const url = `${ORIGIN}/`
  // LCP hero (Unsplash WebP ≤1200px). Same URL as banners.home / HERO_HOME.
  const hero =
    'https://images.unsplash.com/photo-1529333166437-7750a6dd5a70?auto=format&fit=crop&w=1200&h=750&q=70&fm=webp'
  return `    <title>${esc(title)}</title>
    <meta name="description" content="${esc(description)}" />
    <meta name="p:domain_verify" content="f30bca7bd6d72ceb64027d5cf4ea43f4" />
    <link rel="canonical" href="${esc(url)}" />
${metaRobots()}
    <link rel="preload" as="image" href="${esc(hero)}" fetchpriority="high" type="image/webp" />
    <meta property="og:type" content="website" />
    <meta property="og:site_name" content="${esc(SITE)}" />
    <meta property="og:title" content="${esc(title)}" />
    <meta property="og:description" content="${esc(description)}" />
    <meta property="og:url" content="${esc(url)}" />
    <meta property="og:image" content="${esc(DEFAULT_IMAGE)}" />
${twitterBlock(title, description, DEFAULT_IMAGE)}`
}

export function noIndexHead(extra = '') {
  return `    <title>Page not found | Royal Grand Market</title>
    <meta name="robots" content="noindex" />
    <meta name="description" content="This page is not available on Royal Grand Market." />
${extra}`
}

export function trustPageHead(page) {
  const title = page.title
  const description = seoText(page.description || page.h1, 155)
  const url = `${ORIGIN}/${page.slug}`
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

export function freeLibraryHubHead() {
  const title = 'Free Digital Library | Royal Grand Market'
  const description = seoText(
    'Original free planners, printables, and templates from Royal Grand Market. Genuine free downloads with clear licenses.',
    155,
  )
  const url = `${ORIGIN}/free`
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

export function freeLibraryCategoryHead(categoryName, categorySlug, count) {
  const title = `${categoryName} free downloads | Royal Grand Market`
  const description = seoText(
    `Browse ${count} free ${categoryName.toLowerCase()} on Royal Grand Market. Original files with clear usage licenses.`,
    155,
  )
  const url = `${ORIGIN}/free/${encodeURIComponent(categorySlug)}`
  const indexable = Number(count) > 0
  return `    <title>${esc(title)}</title>
    <meta name="description" content="${esc(description)}" />
    <link rel="canonical" href="${esc(url)}" />
${metaRobots(indexable)}
    <meta property="og:type" content="website" />
    <meta property="og:site_name" content="${esc(SITE)}" />
    <meta property="og:title" content="${esc(title)}" />
    <meta property="og:description" content="${esc(description)}" />
    <meta property="og:url" content="${esc(url)}" />
    <meta property="og:image" content="${esc(DEFAULT_IMAGE)}" />
${twitterBlock(title, description, DEFAULT_IMAGE)}`
}

export function freeResourceHead(resource) {
  const title = resource.seoTitle || `${resource.title} (Free) | Royal Grand Market`
  const description = seoText(
    resource.seoDescription ||
      `${resource.description || resource.title} Free ${resource.format || 'digital'} download. ${resource.license || ''}`.trim(),
    155,
  )
  const url = `${ORIGIN}/free/${encodeURIComponent(resource.slug || resource.id)}`
  const image = resource.image || DEFAULT_IMAGE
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
    <meta property="og:image:width" content="1000" />
    <meta property="og:image:height" content="1500" />
${twitterBlock(title, description, image)}
    <script type="application/ld+json">${JSON.stringify({
      '@context': 'https://schema.org',
      '@type': 'Product',
      name: resource.title,
      description,
      image: resource.image || undefined,
      category: resource.category,
      offers: {
        '@type': 'Offer',
        price: '0',
        priceCurrency: 'USD',
        availability: 'https://schema.org/InStock',
        url,
      },
    })}</script>`
}

export function creatorProfileHead(profile) {
  const handle = String(profile.handle || '').replace(/^@/, '')
  const title = `${profile.name || handle} (@${handle}) | Royal Grand Market`
  const description = seoText(
    profile.bio || `Creator profile for @${handle} on Royal Grand Market — digital products, posts, and videos.`,
    155,
  )
  const url = `${ORIGIN}/@${encodeURIComponent(handle)}`
  const indexable = Boolean(profile.indexable)
  const image = profile.image || DEFAULT_IMAGE
  return `    <title>${esc(title)}</title>
    <meta name="description" content="${esc(description)}" />
    <link rel="canonical" href="${esc(url)}" />
${metaRobots(indexable)}
    <meta property="og:type" content="profile" />
    <meta property="og:site_name" content="${esc(SITE)}" />
    <meta property="og:title" content="${esc(title)}" />
    <meta property="og:description" content="${esc(description)}" />
    <meta property="og:url" content="${esc(url)}" />
    <meta property="og:image" content="${esc(image)}" />
${twitterBlock(title, description, image)}
    <script type="application/ld+json">${JSON.stringify({
      '@context': 'https://schema.org',
      '@type': 'ProfilePage',
      mainEntity: {
        '@type': 'Person',
        name: profile.name || handle,
        alternateName: `@${handle}`,
        description: profile.bio || undefined,
        image: profile.image || undefined,
        url,
      },
    })}</script>`
}

export function affiliateHubHead() {
  const title = 'Affiliate picks | Royal Grand Market'
  const description = seoText(
    'Curated Amazon physical products for kitchen, home, and digital creators. As an Amazon Associate I earn from qualifying purchases.',
    155,
  )
  const url = `${ORIGIN}/affiliate`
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

export function affiliateProductHead(product) {
  const title = `${product.title} | Amazon pick | Royal Grand Market`
  const description = seoText(
    `${product.blurb || product.title} Physical product on Amazon. RGM digital downloads stay on the Buy tab.`,
    155,
  )
  const url = `${ORIGIN}/affiliate/${encodeURIComponent(product.id)}`
  const image = product.image || DEFAULT_IMAGE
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
${twitterBlock(title, description, image)}
    <script type="application/ld+json">${JSON.stringify({
      '@context': 'https://schema.org',
      '@type': 'Product',
      name: product.title,
      description,
      image: product.image || undefined,
      brand: { '@type': 'Brand', name: 'Amazon' },
      category: product.category || 'Amazon',
      offers: {
        '@type': 'Offer',
        url: product.amazonUrl,
        availability: 'https://schema.org/InStock',
        seller: { '@type': 'Organization', name: 'Amazon' },
      },
    })}</script>`
}

export { categoryBySlug, CATEGORIES, productTitleText as listingTitle, productDescriptionText as listingDescription }

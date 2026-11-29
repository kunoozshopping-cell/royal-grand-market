/**
 * Buyer markets with SEO copy. normalizeMarket mirrors src/catalogTaxonomy.ts.
 * Long page intros live in seo/categoryText.mjs so they can be edited in one place.
 */
import { CATEGORY_INTRO } from './categoryText.mjs'

export const CATEGORIES = [
  {
    slug: 'planners-trackers',
    market: 'Planners & trackers',
    h1: 'Planners & trackers',
    title: 'Free Planners & Trackers (Printable PDF)',
    description:
      'Download free and paid digital planners, habit trackers, and printable sheets. Instant download on Royal Grand Market.',
    intro:
      'Find printable and digital planners, habit trackers, and sheet templates for daily work and goals. Every file is a direct download from RGM Official or an approved seller.',
  },
  {
    slug: 'social-media-templates',
    market: 'Social media & templates',
    h1: 'Social media & templates',
    title: 'Social Media Templates & Post Packs',
    description:
      'Editable social post packs, presentation slides, and design templates for creators. Instant download on RGM.',
    intro:
      'Browse social post packs, editable design templates, e-books, and presentation slides. Pick a free or priced file and download it on your device.',
  },
  {
    slug: 'faceless-video-b-roll',
    market: 'Faceless video & B-roll',
    h1: 'Faceless video & B-roll',
    title: 'Free Faceless Video & B-Roll Clips (4K, Vertical)',
    description:
      'Faceless AI video packs and vertical B-roll loops for Shorts and Reels. Preview the watermarked demo, then download on RGM.',
    intro:
      'Vertical faceless clips and motion backgrounds for Shorts, Reels, and YouTube. Watch the watermarked demo on the product page, then unlock the full MP4.',
  },
  {
    slug: 'custom-web-design',
    market: 'Custom web & design',
    h1: 'Custom web & design',
    title: 'Custom Web & Design Services on RGM',
    description:
      'Landing pages, logo kits, and custom web design services from approved RGM sellers. Request personalization when listed.',
    intro:
      'Custom website work, landing pages, logo kits, and personalized branding. Some listings are instant files; others are custom services with a delivery window.',
  },
  {
    slug: 'graphics-svgs',
    market: 'Graphics & SVGs',
    h1: 'Graphics & SVGs',
    title: 'Free SVG Cut Files, Clipart & Wall Art',
    description:
      'SVG cut files, PNG clipart, mockups, and printable wall art. Instant digital downloads on Royal Grand Market.',
    intro:
      'SVG cut files, clipart, product mockups, and printable wall art for makers and small shops. Download the file the moment it is unlocked.',
  },
  {
    slug: 'business-branding',
    market: 'Business & branding',
    h1: 'Business & branding',
    title: 'Business Cards, Invoices & Brand Kits',
    description:
      'Business cards, invoices, and brand style kits for small businesses. Instant download on RGM.',
    intro:
      'Business cards, invoices, and brand style kits ready for print or screen. Built for freelancers and small shops that need a clean starting pack.',
  },
  {
    slug: 'educational-mrr-plr',
    market: 'Educational & MRR/PLR',
    h1: 'Educational & MRR/PLR',
    title: 'Educational MRR/PLR Bundles & Worksheets',
    description:
      'Educational worksheets, craft patterns, and MRR/PLR bundles. Check each listing license before resale.',
    intro:
      'Worksheets, craft patterns, and MRR/PLR-style educational packs. Always read the listing license before you resell or redistribute a file.',
  },
]

const bySlug = new Map(CATEGORIES.map((row) => [row.slug, row]))
const byMarket = new Map(CATEGORIES.map((row) => [row.market, row]))

export function categoryBySlug(slug) {
  return bySlug.get(String(slug || '').trim()) || null
}

export function categoryByMarket(market) {
  return byMarket.get(market) || null
}

for (const row of CATEGORIES) {
  const intro = CATEGORY_INTRO[row.slug]
  if (intro) row.intro = intro
}

export function marketToSlug(market) {
  return categoryByMarket(market)?.slug || 'graphics-svgs'
}

/** Identical behaviour to src/catalogTaxonomy.ts normalizeMarket. */
export function normalizeMarket(market) {
  const key = String(market || '')
    .trim()
    .toLowerCase()
  const exact = CATEGORIES.find((row) => row.market === market)
  if (exact) return exact.market

  if (key.includes('planner') || key.includes('tracker') || key.includes('habit') || key.includes('notion') || key.includes('sheet')) {
    return 'Planners & trackers'
  }
  if (
    key.includes('social') ||
    key.includes('carousel') ||
    key.includes('story') ||
    key.includes('reel cover') ||
    key.includes('canva') ||
    key.includes('presentation') ||
    key.includes('ebook') ||
    key.includes('e-book')
  ) {
    return 'Social media & templates'
  }
  if (key.includes('faceless') || key.includes('video') || key.includes('b-roll') || key.includes('b roll') || key.includes('motion')) {
    return 'Faceless video & B-roll'
  }
  if (
    key.includes('custom web') ||
    key.includes('custom service') ||
    key.includes('website') ||
    key.includes('landing') ||
    key.includes('logo design') ||
    key.includes('web design') ||
    key.includes('personalization')
  ) {
    return 'Custom web & design'
  }
  if (key.includes('svg') || key.includes('clipart') || key.includes('mockup') || key.includes('wall') || key.includes('graphic') || key.includes('print')) {
    return 'Graphics & SVGs'
  }
  if (key.includes('business card') || key.includes('invoice') || key.includes('brand style') || key.includes('branding') || key.includes('logo & brand')) {
    return 'Business & branding'
  }
  if (key.includes('mrr') || key.includes('plr') || key.includes('worksheet') || key.includes('craft') || key.includes('educational') || key.includes('resell')) {
    return 'Educational & MRR/PLR'
  }

  if (key === 'planners' || key === 'planners & trackers') return 'Planners & trackers'
  if (key === 'social media' || key === 'social media & templates') return 'Social media & templates'
  if (key === 'faceless video' || key === 'video packs' || key === 'faceless video & b-roll') return 'Faceless video & B-roll'
  if (key === 'custom services' || key === 'web design' || key === 'custom web & design') return 'Custom web & design'
  if (key === 'graphics & print' || key === 'graphics' || key === 'wall art' || key === 'graphics & svgs') return 'Graphics & SVGs'
  if (key === 'logo & brand' || key === 'business & branding') return 'Business & branding'
  if (key === 'resell bundles' || key === 'e-books' || key === 'ai prompts' || key === 'educational & mrr/plr') return 'Educational & MRR/PLR'
  if (key === 'app templates' || key === 'ui kits' || key === 'source code') return 'Custom web & design'

  return 'Graphics & SVGs'
}

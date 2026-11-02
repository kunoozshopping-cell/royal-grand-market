import type { MarketCategory } from './data'

/**
 * Buy filters + listing forms.
 * Labels stay free of third-party brand names on RGM.
 */
export const catalogGroups = [
  {
    market: 'Planners & trackers' as const,
    label: 'Planners & trackers',
    subs: ['Digital planners', 'Notes templates', 'Sheet trackers', 'Printable planners'],
  },
  {
    market: 'Social media & templates' as const,
    label: 'Social media & templates',
    subs: ['Social post packs', 'Editable design templates', 'E-books', 'Presentation slides'],
  },
  {
    market: 'Faceless video & B-roll' as const,
    label: 'Faceless AI Video / B-Roll Asset',
    subs: ['Luxury', 'Tech / Coding', 'Cozy / Minimalist', 'Gym', 'Motion graphics', 'AI faceless packs'],
  },
  {
    market: 'Custom web & design' as const,
    label: 'Custom web & design services',
    subs: ['Custom website development', 'Landing pages', 'Logo design kits', 'Personalized branding'],
  },
  {
    market: 'Graphics & SVGs' as const,
    label: 'Graphics & SVGs',
    subs: ['SVG cut files', 'PNG clipart', 'Product mockups', 'Printable wall art'],
  },
  {
    market: 'Business & branding' as const,
    label: 'Business & branding',
    subs: ['Business cards', 'Invoices', 'Brand style kits'],
  },
  {
    market: 'Educational & MRR/PLR' as const,
    label: 'Educational & MRR / PLR',
    subs: ['MRR / PLR bundles', 'Craft patterns', 'Worksheets'],
  },
] as const

export type CatalogMarket = (typeof catalogGroups)[number]['market']

export const catalogMarkets: CatalogMarket[] = catalogGroups.map((group) => group.market)

export type DeliveryKind = 'instant' | 'custom'

export const deliveryLabels: Record<DeliveryKind, string> = {
  instant: 'Instant file download',
  custom: 'Custom service delivery',
}

export function subsForMarket(market: string) {
  return catalogGroups.find((group) => group.market === market)?.subs.slice() ?? []
}

export function marketLabel(market: string) {
  return catalogGroups.find((group) => group.market === market)?.label ?? market
}

/** Map legacy shop markets onto the current catalog. */
export function normalizeMarket(market: string): MarketCategory {
  const key = market.trim().toLowerCase()
  if (catalogMarkets.includes(market as CatalogMarket)) return market as MarketCategory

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

export function marketForListingCategory(category: string, subcategory = ''): MarketCategory {
  return normalizeMarket(`${category} ${subcategory}`.trim() || category)
}

export function isExternalFileLink(value: string) {
  return /^https:\/\//i.test(value.trim())
}

/** Product type helpers for Faceless AI Video / B-Roll Asset listings. */
export function isFacelessProductType(marketOrCategory: string) {
  const key = marketOrCategory.trim().toLowerCase()
  return key.includes('faceless') || key.includes('b-roll') || key.includes('b roll')
}

export const catalogTaxonomyKey = 'rgm-catalog-taxonomy'

export function taxonomyPayload() {
  return catalogGroups.map((group) => ({
    market: group.market,
    label: group.label,
    subs: [...group.subs],
  }))
}

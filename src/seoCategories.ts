/** Client mirror of seo/categories.mjs slugs (keep in sync). */
export const SEO_CATEGORIES = [
  { slug: 'planners-trackers', market: 'Planners & trackers' },
  { slug: 'social-media-templates', market: 'Social media & templates' },
  { slug: 'faceless-video-b-roll', market: 'Faceless video & B-roll' },
  { slug: 'custom-web-design', market: 'Custom web & design' },
  { slug: 'graphics-svgs', market: 'Graphics & SVGs' },
  { slug: 'business-branding', market: 'Business & branding' },
  { slug: 'educational-mrr-plr', market: 'Educational & MRR/PLR' },
] as const

export function categoryBySlug(slug: string) {
  return SEO_CATEGORIES.find((row) => row.slug === String(slug || '').trim()) || null
}

export function marketToSlug(market: string) {
  return SEO_CATEGORIES.find((row) => row.market === market)?.slug || 'graphics-svgs'
}

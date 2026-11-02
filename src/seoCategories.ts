/** Client mirror of seo/categories.mjs (keep in sync). */
export const SEO_CATEGORIES = [
  {
    slug: 'planners-trackers',
    market: 'Planners & trackers',
    title: 'Free Planners & Trackers (Printable PDF)',
    description:
      'Download free and paid digital planners, habit trackers, and printable sheets. Instant download on Royal Grand Market.',
  },
  {
    slug: 'social-media-templates',
    market: 'Social media & templates',
    title: 'Social Media Templates & Post Packs',
    description: 'Editable social post packs, presentation slides, and design templates for creators. Instant download on RGM.',
  },
  {
    slug: 'faceless-video-b-roll',
    market: 'Faceless video & B-roll',
    title: 'Free Faceless Video & B-Roll Clips (4K, Vertical)',
    description:
      'Faceless AI video packs and vertical B-roll loops for Shorts and Reels. Preview the watermarked demo, then download on RGM.',
  },
  {
    slug: 'custom-web-design',
    market: 'Custom web & design',
    title: 'Custom Web & Design Services on RGM',
    description:
      'Landing pages, logo kits, and custom web design services from approved RGM sellers. Request personalization when listed.',
  },
  {
    slug: 'graphics-svgs',
    market: 'Graphics & SVGs',
    title: 'Free SVG Cut Files, Clipart & Wall Art',
    description: 'SVG cut files, PNG clipart, mockups, and printable wall art. Instant digital downloads on Royal Grand Market.',
  },
  {
    slug: 'business-branding',
    market: 'Business & branding',
    title: 'Business Cards, Invoices & Brand Kits',
    description: 'Business cards, invoices, and brand style kits for small businesses. Instant download on RGM.',
  },
  {
    slug: 'educational-mrr-plr',
    market: 'Educational & MRR/PLR',
    title: 'Educational MRR/PLR Bundles & Worksheets',
    description: 'Educational worksheets, craft patterns, and MRR/PLR bundles. Check each listing license before resale.',
  },
] as const

export function categoryBySlug(slug: string) {
  return SEO_CATEGORIES.find((row) => row.slug === String(slug || '').trim()) || null
}

export function marketToSlug(market: string) {
  return SEO_CATEGORIES.find((row) => row.market === market)?.slug || 'graphics-svgs'
}

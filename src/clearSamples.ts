const sampleIds = new Set([
  'house-long',
  'house-short',
  'wedding-suite',
  'logo-system',
  'story-frames',
  'supper-menu',
  'atelier-resume',
  'evening-cards',
  'perfume-labels',
  'market-posts',
  'faceless-broll',
  'flutter-storefront',
  'next-market',
  'mobile-ui-kit',
  'quiet-prints',
  'pricing-notes',
  'checkout-source',
  'prompt-desk',
  'official-card',
  'official-prompt',
  'official-brand',
  'official-app',
  'menu-brand',
  'logo-hour',
  'wedding-table',
  'story-light',
  'label-press',
  'resume-cut',
  'class-hour',
  'lecture-hall',
  'mosque-court',
  'evening-song',
  'night-film',
  'campus-walk',
  'school-bell',
  's1',
  's2',
  's3',
  's4',
  'grand-edit',
  'new-files',
  'maison',
  'vale',
  'noor',
  'press',
  'gold',
  'rgm',
  'cedar',
  'window',
  'ch-press',
  'ch-vale',
  'ch-noor',
  'ch-gold',
  'ch-elli',
  'ch-rgm',
  'ch-amina',
  'ch-lina',
  'ch-hana',
  'report-1',
  'report-2',
  'report-3',
  'thread-lina',
  'thread-omar',
  'deal-elli',
  'deal-cedar',
  'deal-north',
  'ad-elli-site',
  'ad-vale-drop',
  'sale-elli-1',
  'sale-elli-2',
  'sale-vale-1',
  'sale-noor-1',
  'sale-press-1',
  'sale-gold-1',
  'sale-gold-2',
  'sale-rgm-1',
  'sale-window-ok',
  'sale-hana-ok',
])

const sampleKeys = [
  'rgm-shops',
  'rgm-channels',
  'rgm-video-cases',
  'rgm-abuse-reports',
  'rgm-support-threads',
  'rgm-ledger',
  'rgm-client-ads',
  'rgm-brand-deals',
  'rgm-home-banners',
  'rgm-official-films',
  'rgm-official-assets',
  'rgm-public-videos',
  'rgm-uploads',
  'rgm-seller-listings',
]

function sampleSale(id: string) {
  return sampleIds.has(id) || id.startsWith('sale-window-') || id.startsWith('sale-hana-')
}

export function cleanDocument<T>(key: string, value: T): T {
  const stripped = stripSamples(value)
  if (key !== 'rgm-client-ads' || !Array.isArray(stripped)) return stripped
  return stripped.map((item) =>
    item && typeof item === 'object' ? { ...item, impressions: 0, clicks: 0, spent: 0 } : item,
  ) as T
}

export function stripSamples<T>(value: T): T {
  if (!Array.isArray(value)) return value
  return value.filter((item) => {
    const id = item && typeof item === 'object' && 'id' in item ? String((item as { id: unknown }).id) : ''
    return id.length === 0 || !sampleSale(id)
  }) as T
}

export function clearSamples() {
  if (typeof localStorage === 'undefined') return
  for (const key of sampleKeys) {
    const raw = localStorage.getItem(key)
    if (!raw) continue
    try {
      const parsed: unknown = JSON.parse(raw)
      if (!Array.isArray(parsed)) continue
      const next = parsed.filter((item) => {
        const id = item && typeof item === 'object' && 'id' in item ? String((item as { id: unknown }).id) : ''
        return id.length === 0 || !sampleSale(id)
      })
      if (next.length !== parsed.length) localStorage.setItem(key, JSON.stringify(next))
    } catch {
      /* leave a value this browser cannot parse */
    }
  }
  zeroAdCounts()
  dropStarterNote()
}

function zeroAdCounts() {
  const key = 'rgm-client-ads'
  const raw = localStorage.getItem(key)
  if (!raw) return
  try {
    const parsed: unknown = JSON.parse(raw)
    if (!Array.isArray(parsed)) return
    const next = parsed.map((item) =>
      item && typeof item === 'object' ? { ...item, impressions: 0, clicks: 0, spent: 0 } : item,
    )
    localStorage.setItem(key, JSON.stringify(next))
  } catch {
    /* leave a value this browser cannot parse */
  }
}

function dropStarterNote() {
  const key = 'rgm-owner-chat'
  const raw = localStorage.getItem(key)
  if (!raw) return
  try {
    const parsed: unknown = JSON.parse(raw)
    if (!Array.isArray(parsed)) return
    const next = parsed.filter(
      (item) =>
        !(
          item &&
          typeof item === 'object' &&
          'text' in item &&
          (item as { text: unknown }).text === 'This is the RGM owner. Write your question here.'
        ),
    )
    if (next.length !== parsed.length) localStorage.setItem(key, JSON.stringify(next))
  } catch {
    /* leave a value this browser cannot parse */
  }
}

clearSamples()

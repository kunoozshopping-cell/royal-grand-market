/**
 * Free Digital Library — genuine free downloads (admin-published only).
 * Desk key: rgm-free-resources. No seed/fake catalog.
 */

export const freeLibraryKey = 'rgm-free-resources'

export const FREE_LIBRARY_CATEGORIES = [
  'Budget Planners',
  'Daily Planners',
  'Weekly Planners',
  'Monthly Planners',
  'Business Planners',
  'Student Planners',
  'Christmas Templates',
  'Printable Wall Art',
  'Social Media Templates',
  'Invitation Templates',
  'Resume Templates',
  'Graphic Design Resources',
  'UI Kits',
  'Digital Design Files',
] as const

export type FreeLibraryCategory = (typeof FREE_LIBRARY_CATEGORIES)[number]

export type FreeResource = {
  id: string
  slug: string
  title: string
  description: string
  category: string
  license: string
  format: string
  sizeLabel: string
  image: string
  fileUrl: string
  fileName: string
  seoTitle: string
  seoDescription: string
  active: boolean
  createdAt: string
}

export type FreeLibraryShelf = {
  live: boolean
  resources: FreeResource[]
}

export const emptyFreeLibrary: FreeLibraryShelf = {
  live: true,
  resources: [],
}

export function categoryToSlug(category: string) {
  return String(category || '')
    .trim()
    .toLowerCase()
    .replace(/&/g, ' and ')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
}

export function slugifyTitle(title: string) {
  return categoryToSlug(title)
}

function normalizeResource(raw: unknown): FreeResource | null {
  if (!raw || typeof raw !== 'object') return null
  const row = raw as Partial<FreeResource>
  const title = String(row.title || '').trim()
  const id = String(row.id || '').trim()
  if (!title || !id) return null
  const slug = String(row.slug || slugifyTitle(title)).trim() || slugifyTitle(title)
  return {
    id,
    slug,
    title,
    description: String(row.description || '').trim(),
    category: String(row.category || FREE_LIBRARY_CATEGORIES[0]).trim() || FREE_LIBRARY_CATEGORIES[0],
    license: String(row.license || 'Personal use only. Do not resell the file.').trim(),
    format: String(row.format || '').trim(),
    sizeLabel: String(row.sizeLabel || '').trim(),
    image: String(row.image || '').trim(),
    fileUrl: String(row.fileUrl || '').trim(),
    fileName: String(row.fileName || '').trim(),
    seoTitle: String(row.seoTitle || '').trim(),
    seoDescription: String(row.seoDescription || '').trim(),
    active: row.active !== false,
    createdAt: String(row.createdAt || new Date().toISOString()),
  }
}

export function parseFreeLibrary(raw: unknown): FreeLibraryShelf {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return { ...emptyFreeLibrary }
  const row = raw as Partial<FreeLibraryShelf>
  const resources = Array.isArray(row.resources)
    ? row.resources.map(normalizeResource).filter((item): item is FreeResource => Boolean(item))
    : []
  return { live: row.live !== false, resources }
}

export function publicFreeResources(shelf: FreeLibraryShelf | null | undefined) {
  const parsed = parseFreeLibrary(shelf || emptyFreeLibrary)
  if (!parsed.live) return []
  return parsed.resources
    .filter((item) => item.active && item.title && item.fileUrl)
    .slice()
    .sort((a, b) => a.title.localeCompare(b.title))
}

export function findFreeResource(
  shelf: FreeLibraryShelf | null | undefined,
  idOrSlug: string,
): FreeResource | null {
  const needle = String(idOrSlug || '').trim().toLowerCase()
  if (!needle) return null
  return (
    publicFreeResources(shelf).find(
      (item) => item.id.toLowerCase() === needle || item.slug.toLowerCase() === needle,
    ) || null
  )
}

export function filterFreeResources(
  resources: FreeResource[],
  category: string,
  query: string,
) {
  const cat = category.trim().toLowerCase()
  const q = query.trim().toLowerCase()
  return resources.filter((item) => {
    if (cat && cat !== 'all' && !item.category.toLowerCase().includes(cat) && categoryToSlug(item.category) !== cat) {
      return false
    }
    if (!q) return true
    const hay = `${item.title} ${item.description} ${item.category} ${item.format}`.toLowerCase()
    return hay.includes(q)
  })
}

export function relatedFreeResources(resources: FreeResource[], current: FreeResource, limit = 4) {
  return resources
    .filter((item) => item.id !== current.id && item.category === current.category)
    .slice(0, limit)
}

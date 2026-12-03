/** SSR helpers for Free Digital Library (desk key rgm-free-resources). */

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
]

export function categoryToSlug(category) {
  return String(category || '')
    .trim()
    .toLowerCase()
    .replace(/&/g, ' and ')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
}

function normalizeResource(raw) {
  if (!raw || typeof raw !== 'object') return null
  const title = String(raw.title || '').trim()
  const id = String(raw.id || '').trim()
  if (!title || !id) return null
  const slug = String(raw.slug || categoryToSlug(title)).trim() || categoryToSlug(title)
  return {
    id,
    slug,
    title,
    description: String(raw.description || '').trim(),
    category: String(raw.category || FREE_LIBRARY_CATEGORIES[0]).trim() || FREE_LIBRARY_CATEGORIES[0],
    license: String(raw.license || 'Personal use only. Do not resell the file.').trim(),
    format: String(raw.format || '').trim(),
    sizeLabel: String(raw.sizeLabel || '').trim(),
    image: String(raw.image || '').trim(),
    fileUrl: String(raw.fileUrl || '').trim(),
    fileName: String(raw.fileName || '').trim(),
    seoTitle: String(raw.seoTitle || '').trim(),
    seoDescription: String(raw.seoDescription || '').trim(),
    active: raw.active !== false,
    createdAt: String(raw.createdAt || ''),
  }
}

export function parseFreeLibrary(raw) {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return { live: true, resources: [] }
  const resources = Array.isArray(raw.resources)
    ? raw.resources.map(normalizeResource).filter(Boolean)
    : []
  return { live: raw.live !== false, resources }
}

export function publicFreeResourcesFromDesk(desk) {
  const shelf = parseFreeLibrary(desk?.[freeLibraryKey]?.payload ?? desk?.[freeLibraryKey] ?? null)
  if (!shelf.live) return []
  return shelf.resources.filter((item) => item.active && item.title && item.fileUrl)
}

export function findFreeResourceInDesk(desk, idOrSlug) {
  const needle = String(idOrSlug || '').trim().toLowerCase()
  if (!needle) return null
  return (
    publicFreeResourcesFromDesk(desk).find(
      (item) => item.id.toLowerCase() === needle || item.slug.toLowerCase() === needle,
    ) || null
  )
}

export function resourcesInCategory(resources, categorySlug) {
  const slug = String(categorySlug || '').trim().toLowerCase()
  if (!slug) return resources
  return resources.filter((item) => categoryToSlug(item.category) === slug)
}

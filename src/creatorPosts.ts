/**
 * Discover / creator posts — moderated visual posts for Home masonry.
 * Desk key: rgm-creator-posts (public read + owner/admin write via edge later; desk admin for now).
 */

export const creatorPostsKey = 'rgm-creator-posts'
export const postSavesKey = 'rgm-post-saves'

export const DISCOVER_CATEGORIES = [
  'All',
  'Planners',
  'Printables',
  'Templates',
  'Graphics',
  'Video',
  'Portfolio',
  'Websites',
] as const

export type DiscoverCategory = (typeof DISCOVER_CATEGORIES)[number]

export type CreatorPost = {
  id: string
  title: string
  description: string
  category: string
  tags: string[]
  imageUrl: string
  videoUrl?: string
  creatorId: string
  creatorName: string
  creatorHandle: string
  productId?: string
  websiteUrl?: string
  label: 'free' | 'premium' | 'inspiration'
  status: 'draft' | 'pending' | 'approved' | 'rejected'
  createdAt: string
}

export type PostSave = {
  id: string
  postId: string
  email: string
  savedAt: string
}

export const emptyCreatorPosts: CreatorPost[] = []
export const emptyPostSaves: PostSave[] = []

function cleanTags(raw: unknown): string[] {
  if (Array.isArray(raw)) return raw.map((part) => String(part || '').trim().toLowerCase()).filter(Boolean).slice(0, 12)
  if (typeof raw === 'string' && raw.trim()) {
    return raw
      .split(/[,#]/)
      .map((part) => part.trim().toLowerCase())
      .filter(Boolean)
      .slice(0, 12)
  }
  return []
}

export function normalizeCreatorPost(raw: unknown): CreatorPost | null {
  if (!raw || typeof raw !== 'object') return null
  const row = raw as Partial<CreatorPost>
  const id = String(row.id || '').trim()
  const title = String(row.title || '').trim()
  const imageUrl = String(row.imageUrl || '').trim()
  if (!id || !title || !imageUrl) return null
  const label = row.label === 'premium' || row.label === 'free' || row.label === 'inspiration' ? row.label : 'inspiration'
  const status =
    row.status === 'draft' || row.status === 'pending' || row.status === 'approved' || row.status === 'rejected'
      ? row.status
      : 'pending'
  return {
    id,
    title,
    description: String(row.description || '').trim().slice(0, 2000),
    category: String(row.category || 'Templates').trim() || 'Templates',
    tags: cleanTags(row.tags),
    imageUrl,
    videoUrl: String(row.videoUrl || '').trim() || undefined,
    creatorId: String(row.creatorId || '').trim(),
    creatorName: String(row.creatorName || 'Creator').trim() || 'Creator',
    creatorHandle: String(row.creatorHandle || '')
      .trim()
      .replace(/^@/, '')
      .toLowerCase(),
    productId: String(row.productId || '').trim() || undefined,
    websiteUrl: /^https:\/\//i.test(String(row.websiteUrl || '').trim())
      ? String(row.websiteUrl).trim()
      : undefined,
    label,
    status,
    createdAt: String(row.createdAt || new Date().toISOString()),
  }
}

export function cleanCreatorPosts(value: unknown): CreatorPost[] {
  if (!Array.isArray(value)) return []
  return value.map(normalizeCreatorPost).filter((item): item is CreatorPost => Boolean(item))
}

export function publicDiscoverPosts(posts: CreatorPost[]) {
  return posts
    .filter((item) => item.status === 'approved' && item.imageUrl)
    .slice()
    .sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt) || b.id.localeCompare(a.id))
}

export function filterDiscoverPosts(posts: CreatorPost[], category: string, query: string) {
  const cat = category.trim().toLowerCase()
  const q = query.trim().toLowerCase()
  return posts.filter((item) => {
    if (cat && cat !== 'all' && !item.category.toLowerCase().includes(cat)) return false
    if (!q) return true
    const hay = `${item.title} ${item.description} ${item.category} ${item.tags.join(' ')} ${item.creatorName}`.toLowerCase()
    return hay.includes(q)
  })
}

export function cleanPostSaves(value: unknown): PostSave[] {
  if (!Array.isArray(value)) return []
  return value.flatMap((item) => {
    if (!item || typeof item !== 'object') return []
    const row = item as PostSave
    const postId = String(row.postId || '').trim()
    const email = String(row.email || '').trim().toLowerCase()
    if (!postId || !email) return []
    return [
      {
        id: String(row.id || `${postId}|${email}`).trim(),
        postId,
        email,
        savedAt: String(row.savedAt || new Date().toISOString()),
      },
    ]
  })
}

/** Fair rotation: interleave newer creators so a few handles cannot dominate. */
export function rotateDiscoverFeed(posts: CreatorPost[], limit = 48) {
  const byCreator = new Map<string, CreatorPost[]>()
  for (const post of posts) {
    const key = post.creatorHandle || post.creatorId || post.creatorName || 'unknown'
    const list = byCreator.get(key) || []
    list.push(post)
    byCreator.set(key, list)
  }
  const queues = [...byCreator.values()].map((list) => list.slice())
  const out: CreatorPost[] = []
  let guard = 0
  while (out.length < limit && queues.some((q) => q.length) && guard < limit * 4) {
    guard += 1
    for (const q of queues) {
      if (!q.length || out.length >= limit) continue
      const next = q.shift()
      if (next) out.push(next)
    }
  }
  return out
}

import { readJson, writeJson } from './control'
import { pullDocument, pushDocument } from './supabaseClient'

export const housePostsKey = 'rgm-house-posts'
export const housePostLikesKey = 'rgm-house-post-likes'
export const housePostCommentsKey = 'rgm-house-post-comments'

export type HousePost = {
  id: string
  caption: string
  imageUrl: string
  videoUrl?: string
  live: boolean
  createdAt: string
}

export type HousePostLike = { id: string; postId: string; email: string }

export type HousePostComment = {
  id: string
  postId: string
  email: string
  name: string
  text: string
  at: string
}

export const emptyHousePosts: HousePost[] = []
export const emptyHousePostLikes: HousePostLike[] = []
export const emptyHousePostComments: HousePostComment[] = []

export function cleanHousePosts(value: unknown): HousePost[] {
  if (!Array.isArray(value)) return []
  return value.flatMap((item) => {
    if (!item || typeof item !== 'object') return []
    const row = item as HousePost
    const id = typeof row.id === 'string' ? row.id.trim() : ''
    const caption = typeof row.caption === 'string' ? row.caption.trim().slice(0, 2200) : ''
    const imageUrl = typeof row.imageUrl === 'string' ? row.imageUrl.trim() : ''
    const videoUrl = typeof row.videoUrl === 'string' ? row.videoUrl.trim() : ''
    const createdAt = typeof row.createdAt === 'string' ? row.createdAt : ''
    if (!id || !imageUrl) return []
    return [
      {
        id,
        caption,
        imageUrl,
        ...(videoUrl ? { videoUrl } : {}),
        live: row.live !== false,
        createdAt: createdAt || new Date().toISOString(),
      },
    ]
  })
}

function cleanLikes(value: unknown): HousePostLike[] {
  if (!Array.isArray(value)) return []
  return value.flatMap((item) => {
    if (!item || typeof item !== 'object') return []
    const row = item as HousePostLike
    const postId = typeof row.postId === 'string' ? row.postId.trim() : ''
    const email = typeof row.email === 'string' ? row.email.trim().toLowerCase() : ''
    const id = typeof row.id === 'string' && row.id.trim() ? row.id.trim() : `${postId}|${email}`
    return postId && email ? [{ id, postId, email }] : []
  })
}

function cleanComments(value: unknown): HousePostComment[] {
  if (!Array.isArray(value)) return []
  return value.flatMap((item) => {
    if (!item || typeof item !== 'object') return []
    const row = item as HousePostComment
    const id = typeof row.id === 'string' ? row.id.trim() : ''
    const postId = typeof row.postId === 'string' ? row.postId.trim() : ''
    const email = typeof row.email === 'string' ? row.email.trim().toLowerCase() : ''
    const name = typeof row.name === 'string' ? row.name.trim().slice(0, 80) : ''
    const text = typeof row.text === 'string' ? row.text.trim().slice(0, 500) : ''
    const at = typeof row.at === 'string' ? row.at : ''
    if (!id || !postId || !email || !name || text.length < 1) return []
    return [{ id, postId, email, name, text, at: at || new Date().toISOString() }]
  })
}

async function mergedComments(email: string) {
  const who = email.trim().toLowerCase()
  const local = cleanComments(readJson(housePostCommentsKey, []))
  const remote = cleanComments(await pullDocument<unknown>(housePostCommentsKey))
  const seen = new Set<string>()
  return [...local.filter((item) => item.email === who), ...remote.filter((item) => item.email !== who)].filter((item) => {
    if (seen.has(item.id)) return false
    seen.add(item.id)
    return true
  })
}

export async function toggleHousePostLike(postId: string, email: string) {
  const who = email.trim().toLowerCase()
  const id = postId.trim()
  if (!who || !id) return false
  const like = { id: `${id}|${who}`, postId: id, email: who }
  const local = cleanLikes(readJson(housePostLikesKey, []))
  const hasLocal = local.some((item) => item.postId === id && item.email === who)
  const optimistic = hasLocal ? local.filter((item) => !(item.postId === id && item.email === who)) : [like, ...local]
  writeJson(housePostLikesKey, optimistic)
  const remote = cleanLikes(await pullDocument<unknown>(housePostLikesKey))
  const seen = new Set<string>()
  const next = [...optimistic.filter((item) => item.email === who), ...remote.filter((item) => item.email !== who)].filter((item) => {
    const key = `${item.postId}|${item.email}`
    if (seen.has(key)) return false
    seen.add(key)
    return true
  })
  writeJson(housePostLikesKey, next)
  await pushDocument(housePostLikesKey, next)
  return !hasLocal
}

export async function addHousePostComment(input: { postId: string; email: string; name: string; text: string }) {
  const who = input.email.trim().toLowerCase()
  const postId = input.postId.trim()
  const name = input.name.trim().slice(0, 80)
  const text = input.text.trim().slice(0, 500)
  if (!who || !postId || !name || text.length < 1) return false
  const row: HousePostComment = {
    id: `pc-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    postId,
    email: who,
    name,
    text,
    at: new Date().toISOString(),
  }
  const local = [row, ...cleanComments(readJson(housePostCommentsKey, []))]
  writeJson(housePostCommentsKey, local)
  const next = [row, ...(await mergedComments(who)).filter((item) => item.id !== row.id)]
  writeJson(housePostCommentsKey, next)
  await pushDocument(housePostCommentsKey, next)
  return true
}

export function postTimeLabel(at: string) {
  const stamp = Date.parse(at)
  if (!Number.isFinite(stamp)) return ''
  const mins = Math.max(0, Math.round((Date.now() - stamp) / 60000))
  if (mins < 1) return 'Just now'
  if (mins < 60) return `${mins}m`
  const hours = Math.round(mins / 60)
  if (hours < 24) return `${hours}h`
  return new Date(stamp).toLocaleDateString()
}

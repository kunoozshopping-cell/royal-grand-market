import { readJson, writeJson } from './control'
import { pullDocument, pushDocument } from './supabaseClient'

export const videoLikesKey = 'rgm-video-likes'
export const videoCommentsKey = 'rgm-video-comments'
export const accountRequiredMessage = 'Create an account before you like or comment.'

export type VideoLike = { filmId: string; email: string }
export type VideoComment = { filmId: string; email: string; name: string; text: string }

export const emptyVideoLikes: VideoLike[] = []
export const emptyVideoComments: VideoComment[] = []

function cleanLikes(value: unknown): VideoLike[] {
  if (!Array.isArray(value)) return []
  return value.flatMap((item) => {
    if (!item || typeof item !== 'object') return []
    const row = item as VideoLike
    const filmId = typeof row.filmId === 'string' ? row.filmId.trim() : ''
    const email = typeof row.email === 'string' ? row.email.trim().toLowerCase() : ''
    return filmId && email ? [{ filmId, email }] : []
  })
}

function cleanComments(value: unknown): VideoComment[] {
  if (!Array.isArray(value)) return []
  return value.flatMap((item) => {
    if (!item || typeof item !== 'object') return []
    const row = item as VideoComment
    const filmId = typeof row.filmId === 'string' ? row.filmId.trim() : ''
    const email = typeof row.email === 'string' ? row.email.trim().toLowerCase() : ''
    const name = typeof row.name === 'string' ? row.name.trim().slice(0, 80) : ''
    const text = typeof row.text === 'string' ? row.text.trim().slice(0, 500) : ''
    return filmId && email && name && text ? [{ filmId, email, name, text }] : []
  })
}

async function mergedLikes(email: string) {
  const who = email.trim().toLowerCase()
  const local = cleanLikes(readJson(videoLikesKey, []))
  const remote = cleanLikes(await pullDocument<unknown>(videoLikesKey))
  const seen = new Set<string>()
  return [...local.filter((item) => item.email === who), ...remote.filter((item) => item.email !== who)].filter((item) => {
    const key = `${item.filmId}|${item.email}`
    if (seen.has(key)) return false
    seen.add(key)
    return true
  })
}

async function mergedComments(email: string) {
  const who = email.trim().toLowerCase()
  const local = cleanComments(readJson(videoCommentsKey, []))
  const remote = cleanComments(await pullDocument<unknown>(videoCommentsKey))
  const mine = local.filter((item) => item.email === who)
  const others = remote.filter((item) => item.email !== who)
  return [...mine, ...others]
}

export async function toggleVideoLike(filmId: string, email: string) {
  const who = email.trim().toLowerCase()
  const id = filmId.trim()
  if (!who || !id) return null
  const base = await mergedLikes(who)
  const has = base.some((item) => item.filmId === id && item.email === who)
  const next = has ? base.filter((item) => !(item.filmId === id && item.email === who)) : [{ filmId: id, email: who }, ...base]
  writeJson(videoLikesKey, next)
  await pushDocument(videoLikesKey, next)
  return !has
}

export async function addVideoComment(filmId: string, email: string, name: string, text: string) {
  const who = email.trim().toLowerCase()
  const id = filmId.trim()
  const author = name.trim().slice(0, 80)
  const note = text.trim().slice(0, 500)
  if (!who || !id || !author || !note) return false
  const next = [{ filmId: id, email: who, name: author, text: note }, ...(await mergedComments(who))]
  writeJson(videoCommentsKey, next)
  await pushDocument(videoCommentsKey, next)
  return true
}

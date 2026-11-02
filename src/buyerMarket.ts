import { readJson, writeJson } from './control'
import { pullDocument, pushDocument } from './supabaseClient'

export const listingLikesKey = 'rgm-listing-likes'
export const listingReviewsKey = 'rgm-listing-reviews'

export type ListingLike = { listingId: string; email: string }
export type ListingReview = {
  id: string
  listingId: string
  email: string
  name: string
  rating: number
  text: string
}

export const emptyListingLikes: ListingLike[] = []
export const emptyListingReviews: ListingReview[] = []

function cleanLikes(value: unknown): ListingLike[] {
  if (!Array.isArray(value)) return []
  return value.flatMap((item) => {
    if (!item || typeof item !== 'object') return []
    const row = item as ListingLike
    const listingId = typeof row.listingId === 'string' ? row.listingId.trim() : ''
    const email = typeof row.email === 'string' ? row.email.trim().toLowerCase() : ''
    return listingId && email ? [{ listingId, email }] : []
  })
}

function cleanReviews(value: unknown): ListingReview[] {
  if (!Array.isArray(value)) return []
  return value.flatMap((item) => {
    if (!item || typeof item !== 'object') return []
    const row = item as ListingReview
    const listingId = typeof row.listingId === 'string' ? row.listingId.trim() : ''
    const email = typeof row.email === 'string' ? row.email.trim().toLowerCase() : ''
    const name = typeof row.name === 'string' ? row.name.trim().slice(0, 80) : ''
    const text = typeof row.text === 'string' ? row.text.trim().slice(0, 500) : ''
    const rating = Math.round(Number(row.rating))
    const id = typeof row.id === 'string' && row.id.trim() ? row.id.trim() : `${listingId}-${email}`
    if (!listingId || !email || !name || !text || rating < 1 || rating > 5) return []
    return [{ id, listingId, email, name, rating, text }]
  })
}

async function mergedLikes(email: string) {
  const who = email.trim().toLowerCase()
  const local = cleanLikes(readJson(listingLikesKey, []))
  const remote = cleanLikes(await pullDocument<unknown>(listingLikesKey))
  const seen = new Set<string>()
  return [...local.filter((item) => item.email === who), ...remote.filter((item) => item.email !== who)].filter((item) => {
    const key = `${item.listingId}|${item.email}`
    if (seen.has(key)) return false
    seen.add(key)
    return true
  })
}

async function mergedReviews(email: string) {
  const who = email.trim().toLowerCase()
  const local = cleanReviews(readJson(listingReviewsKey, []))
  const remote = cleanReviews(await pullDocument<unknown>(listingReviewsKey))
  const seen = new Set<string>()
  return [...local.filter((item) => item.email === who), ...remote.filter((item) => item.email !== who)].filter((item) => {
    const key = `${item.listingId}|${item.email}`
    if (seen.has(key)) return false
    seen.add(key)
    return true
  })
}

export async function setListingLike(listingId: string, email: string, want: boolean) {
  const who = email.trim().toLowerCase()
  const id = listingId.trim()
  if (!who || !id) return
  const base = await mergedLikes(who)
  const has = base.some((item) => item.listingId === id && item.email === who)
  if (want === has) return
  const next = want ? [{ listingId: id, email: who }, ...base] : base.filter((item) => !(item.listingId === id && item.email === who))
  writeJson(listingLikesKey, next)
  await pushDocument(listingLikesKey, next)
}

export async function saveListingReview(review: ListingReview) {
  const who = review.email.trim().toLowerCase()
  const listingId = review.listingId.trim()
  const name = review.name.trim().slice(0, 80)
  const text = review.text.trim().slice(0, 500)
  const rating = Math.round(Number(review.rating))
  if (!who || !listingId || !name || text.length < 2 || rating < 1 || rating > 5) return false
  const next = [
    { id: review.id || `${listingId}-${who}`, listingId, email: who, name, rating, text },
    ...(await mergedReviews(who)).filter((item) => !(item.listingId === listingId && item.email === who)),
  ]
  writeJson(listingReviewsKey, next)
  await pushDocument(listingReviewsKey, next)
  return true
}

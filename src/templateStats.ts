import { useEffect, useState } from 'react'
import { supabase } from './supabaseClient'

export type StatField = 'views' | 'impressions' | 'downloads' | 'favorites'

export type StatTotals = { views: number; impressions: number; downloads: number; favorites: number }

export type ListingStat = StatTotals & { id: string }

const emptyTotals: StatTotals = { views: 0, impressions: 0, downloads: 0, favorites: 0 }

const ATTR = 'data-listing-id'
const seenKey = (field: StatField) => `rgm-stat-${field}`
let watching = false
let visitor = ''

function todayStamp() {
  return new Date().toISOString().slice(0, 10)
}

function visitorKey() {
  if (visitor) return visitor
  try {
    const stored = localStorage.getItem('rgm-visitor')
    visitor = stored && stored.length >= 8 ? stored : crypto.randomUUID()
    if (visitor !== stored) localStorage.setItem('rgm-visitor', visitor)
  } catch {
    visitor = 'anon-browser'
  }
  if (supabase) {
    void supabase.auth.getSession().then((result) => {
      const id = result.data.session?.user.id
      if (id) visitor = id
    })
  }
  return visitor
}

function seen(field: StatField) {
  try {
    const raw = (field === 'impressions' ? localStorage : sessionStorage).getItem(seenKey(field))
    const parsed: unknown = raw ? JSON.parse(raw) : null
    if (field === 'impressions' && parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
      const row = parsed as { day?: string; ids?: unknown }
      if (row.day !== todayStamp()) return new Set<string>()
      return new Set(Array.isArray(row.ids) ? row.ids.filter((id): id is string => typeof id === 'string') : [])
    }
    return new Set(Array.isArray(parsed) ? parsed.filter((id): id is string => typeof id === 'string') : [])
  } catch {
    return new Set<string>()
  }
}

function remember(field: StatField, ids: string[]) {
  const next = seen(field)
  ids.forEach((id) => next.add(id))
  try {
    const store = field === 'impressions' ? localStorage : sessionStorage
    const value = field === 'impressions' ? { day: todayStamp(), ids: [...next].slice(-4000) } : [...next].slice(-2000)
    store.setItem(seenKey(field), JSON.stringify(value))
  } catch {
    /* counting still works without the local list */
  }
}

function send(ids: string[], field: StatField, delta = 1) {
  if (!supabase || ids.length === 0 || delta === 0) return
  for (let at = 0; at < ids.length; at += 100) {
    void supabase.rpc('rgm_bump_stats', { ids: ids.slice(at, at + 100), field, delta }).then(() => undefined)
  }
}

function recordImpressions(ids: string[]) {
  if (!supabase || ids.length === 0) return
  const who = visitorKey()
  for (let at = 0; at < ids.length; at += 100) {
    const batch = ids.slice(at, at + 100)
    void supabase.rpc('rgm_record_impressions', { ids: batch, visitor: who }).then(({ error }) => {
      if (error) send(batch, 'impressions')
    })
  }
}

export function countStat(ids: string[], field: StatField, delta = 1) {
  const clean = ids.map((id) => id.trim()).filter(Boolean)
  if (clean.length === 0) return
  if (field === 'downloads' || field === 'favorites') {
    send(clean, field, delta)
    return
  }
  const fresh = clean.filter((id) => !seen(field).has(id))
  if (fresh.length === 0) return
  remember(field, fresh)
  if (field === 'impressions') recordImpressions(fresh)
  else send(fresh, field, 1)
}

export function startImpressionWatch() {
  if (watching || typeof window === 'undefined' || typeof IntersectionObserver === 'undefined') return
  watching = true
  visitorKey()
  const pending = new Map<Element, number>()
  const io = new IntersectionObserver(
    (entries) => {
      for (const entry of entries) {
        const id = entry.target.getAttribute(ATTR)?.trim()
        if (!id) continue
        if (entry.isIntersecting && entry.intersectionRatio >= 0.5) {
          if (pending.has(entry.target) || seen('impressions').has(id)) continue
          pending.set(
            entry.target,
            window.setTimeout(() => {
              pending.delete(entry.target)
              if (entry.target.getAttribute(ATTR)?.trim() === id) countStat([id], 'impressions')
            }, 1000),
          )
        } else {
          const wait = pending.get(entry.target)
          if (wait) window.clearTimeout(wait)
          pending.delete(entry.target)
        }
      }
    },
    { threshold: [0.5] },
  )
  const scan = () => {
    document.querySelectorAll(`[${ATTR}]`).forEach((node) => io.observe(node))
  }
  scan()
  new MutationObserver(scan).observe(document.documentElement, { childList: true, subtree: true })
}

export function useImpressions(_ids: string[], active: boolean) {
  useEffect(() => {
    if (active) startImpressionWatch()
  }, [active])
}

function asRow(row: {
  listing_id?: string
  views_count?: number
  impressions_count?: number
  downloads_count?: number
  favorites_count?: number
}): ListingStat | null {
  const id = String(row.listing_id || '').trim()
  if (!id) return null
  return {
    id,
    views: Number(row.views_count || 0),
    impressions: Number(row.impressions_count || 0),
    downloads: Number(row.downloads_count || 0),
    favorites: Number(row.favorites_count || 0),
  }
}

function addTotals(sum: StatTotals, row: StatTotals): StatTotals {
  return {
    views: sum.views + row.views,
    impressions: sum.impressions + row.impressions,
    downloads: sum.downloads + row.downloads,
    favorites: sum.favorites + row.favorites,
  }
}

export function mergeFavoriteCounts(byId: Record<string, ListingStat>, likes: { listingId: string }[]): Record<string, ListingStat> {
  const fav: Record<string, number> = {}
  for (const row of likes) {
    const id = row.listingId?.trim()
    if (!id) continue
    fav[id] = (fav[id] || 0) + 1
  }
  const next = { ...byId }
  for (const [id, count] of Object.entries(fav)) {
    const current = next[id] || { id, ...emptyTotals }
    next[id] = { ...current, favorites: Math.max(current.favorites, count) }
  }
  return next
}

export async function readListingStats(ids?: string[]): Promise<{ totals: StatTotals | null; byId: Record<string, ListingStat>; note: string }> {
  if (!supabase) return { totals: null, byId: {}, note: 'Supabase is not connected.' }
  const { data, error } = await supabase
    .from('template_stats')
    .select('listing_id, views_count, impressions_count, downloads_count, favorites_count')
  if (error) {
    const missing = /template_stats|does not exist|schema cache|favorites_count/i.test(error.message)
    return {
      totals: null,
      byId: {},
      note: missing ? 'Run supabase/migrations/20261023_real_listing_activity.sql once in the Supabase SQL editor.' : error.message,
    }
  }
  const wanted = ids ? new Set(ids.filter(Boolean)) : null
  const byId: Record<string, ListingStat> = {}
  for (const raw of data ?? []) {
    const row = asRow(raw as never)
    if (!row) continue
    if (wanted && !wanted.has(row.id)) continue
    byId[row.id] = row
  }
  if (wanted) {
    for (const id of wanted) {
      if (!byId[id]) byId[id] = { id, ...emptyTotals }
    }
  }
  try {
    const { data: imps } = await supabase.rpc('rgm_impression_totals')
    if (Array.isArray(imps)) {
      for (const raw of imps) {
        const id = String((raw as { listing_id?: string }).listing_id || '').trim()
        const count = Number((raw as { impressions_count?: number }).impressions_count || 0)
        if (!id || (wanted && !wanted.has(id))) continue
        const current = byId[id] || { id, ...emptyTotals }
        byId[id] = { ...current, impressions: Math.max(current.impressions, count) }
      }
    }
  } catch {
    /* listing_impressions is optional until the SQL is applied */
  }
  try {
    const { data: claims } = await supabase.from('user_downloads').select('listing_id')
    const claimed: Record<string, number> = {}
    for (const claim of claims ?? []) {
      const id = String((claim as { listing_id?: string }).listing_id || '').trim()
      if (!id || (wanted && !wanted.has(id))) continue
      claimed[id] = (claimed[id] || 0) + 1
    }
    for (const [id, count] of Object.entries(claimed)) {
      const current = byId[id] || { id, ...emptyTotals }
      byId[id] = { ...current, downloads: Math.max(current.downloads, count) }
    }
  } catch {
    /* user_downloads is optional */
  }
  const totals = Object.values(byId).reduce(addTotals, { ...emptyTotals })
  return { totals, byId, note: '' }
}

export async function officialTotals(ids?: string[]): Promise<{ totals: StatTotals | null; note: string }> {
  const result = await readListingStats(ids)
  return { totals: result.totals, note: result.note }
}

export function useListingStats(ids: string[] | undefined, active: boolean) {
  const key = ids ? ids.join('|') : '*'
  const [totals, setTotals] = useState<StatTotals | null>(null)
  const [byId, setById] = useState<Record<string, ListingStat>>({})
  const [note, setNote] = useState('')
  useEffect(() => {
    if (!active) return
    let alive = true
    const load = () =>
      void readListingStats(ids).then((result) => {
        if (!alive) return
        setTotals(result.totals)
        setById(result.byId)
        setNote(result.note)
      })
    load()
    const timerId = window.setInterval(load, 15000)
    return () => {
      alive = false
      window.clearInterval(timerId)
    }
  }, [active, key])
  return { totals, byId, note }
}

export function formatListingStat(stat?: ListingStat | null) {
  const row = stat || emptyTotals
  return `${row.views.toLocaleString()} views · ${row.impressions.toLocaleString()} impressions · ${row.favorites.toLocaleString()} favorites · ${row.downloads.toLocaleString()} downloads`
}

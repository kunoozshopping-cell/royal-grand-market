import { useEffect, useState } from 'react'
import { supabase } from './supabaseClient'

export type DownloadLogRow = {
  listingId: string
  title: string
  seller: string
  buyerEmail: string
  downloadCount: number
  at: string
}

function mapRow(row: Record<string, unknown>): DownloadLogRow | null {
  const listingId = String(row.listing_id || '').trim()
  const buyerEmail = String(row.buyer_email || '').trim().toLowerCase()
  if (!listingId) return null
  return {
    listingId,
    title: String(row.title || 'RGM file'),
    seller: String(row.seller || 'RGM Official'),
    buyerEmail,
    downloadCount: Number(row.download_count) || 1,
    at: String(row.last_download_at || row.claimed_at || ''),
  }
}

export async function readDownloadLog(): Promise<{ rows: DownloadLogRow[]; note: string }> {
  if (!supabase) return { rows: [], note: 'Supabase is not connected.' }
  const { data, error } = await supabase.rpc('rgm_download_log')
  if (!error && Array.isArray(data)) {
    return {
      rows: data.map((row) => mapRow(row as Record<string, unknown>)).filter((row): row is DownloadLogRow => Boolean(row)),
      note: '',
    }
  }
  const denied = /not allowed|permission|rls/i.test(error?.message || '')
  const missing = /rgm_download_log|does not exist|schema cache/i.test(error?.message || '')
  const fallback = await supabase
    .from('user_downloads')
    .select('listing_id,title,seller,buyer_email,download_count,last_download_at,claimed_at')
    .order('last_download_at', { ascending: false })
    .limit(2000)
  if (!fallback.error && Array.isArray(fallback.data) && fallback.data.length > 0) {
    return {
      rows: fallback.data.map((row) => mapRow(row as Record<string, unknown>)).filter((row): row is DownloadLogRow => Boolean(row)),
      note: missing ? 'Run supabase/migrations/20261023_real_listing_activity.sql once in the Supabase SQL editor so every buyer email shows.' : '',
    }
  }
  return {
    rows: [],
    note: missing
      ? 'Run supabase/migrations/20261023_real_listing_activity.sql once in the Supabase SQL editor, then sign in on this desk.'
      : denied
        ? 'Sign in on this desk with the owner email to see every buyer who downloaded a file.'
        : error?.message || fallback.error?.message || 'Download emails could not load.',
  }
}

export function useDownloadLog(active: boolean) {
  const [rows, setRows] = useState<DownloadLogRow[]>([])
  const [note, setNote] = useState('')
  useEffect(() => {
    if (!active) return
    let alive = true
    const load = () =>
      void readDownloadLog().then((result) => {
        if (!alive) return
        setRows(result.rows)
        setNote(result.note)
      })
    load()
    const timerId = window.setInterval(load, 15000)
    return () => {
      alive = false
      window.clearInterval(timerId)
    }
  }, [active])
  return { rows, note }
}

export function formatDownloadTime(raw: string) {
  if (!raw) return ''
  const date = new Date(raw)
  if (Number.isNaN(date.getTime())) return raw
  return date.toLocaleString()
}

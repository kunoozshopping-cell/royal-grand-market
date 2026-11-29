import { useEffect, useState } from 'react'
import { attachmentName, downloadDeliverable, downloadFromStream, isVideoDeliverable, saveToDevice, savedOnPhone, shouldOpenDeliverableInBrowser } from './fileDownload'
import { supabase } from './supabaseClient'

export type LibraryRow = {
  listingId: string
  title: string
  seller: string
  fileUrl?: string
  fileName: string
  mimeType?: string
  coverUrl?: string
  price: number
  kind: 'file' | 'video'
  claimedAt: string
  downloadCount: number
}

export type LibraryClaim = {
  listingId: string
  title: string
  seller?: string
  fileUrl?: string
  fileName?: string
  image?: string
  price?: number
  kind?: 'file' | 'video'
}

export type LibraryResult = {
  ok: boolean
  needAuth: boolean
  message: string
}

function endpoint() {
  const url = import.meta.env.VITE_SUPABASE_URL?.trim() ?? ''
  return url ? `${url}/functions/v1/claim-download` : ''
}

async function authHeaders() {
  const anon = import.meta.env.VITE_SUPABASE_ANON_KEY?.trim() ?? ''
  const session = supabase ? (await supabase.auth.getSession()).data.session : null
  const token = session?.access_token || ''
  return {
    token,
    headers: {
      'Content-Type': 'application/json',
      apikey: anon,
      Authorization: `Bearer ${token || anon}`,
    } as Record<string, string>,
  }
}

function mapRow(row: Record<string, unknown>): LibraryRow {
  return {
    listingId: String(row.listing_id || ''),
    title: String(row.title || 'RGM file'),
    seller: String(row.seller || 'RGM Official'),
    fileUrl: typeof row.file_url === 'string' ? row.file_url : undefined,
    fileName: String(row.file_name || 'RGM_File'),
    mimeType: typeof row.mime_type === 'string' ? row.mime_type : undefined,
    coverUrl: typeof row.cover_url === 'string' ? row.cover_url : undefined,
    price: Number(row.price) || 0,
    kind: row.kind === 'video' ? 'video' : 'file',
    claimedAt: String(row.claimed_at || ''),
    downloadCount: Number(row.download_count) || 0,
  }
}

export async function readUserLibrary(): Promise<LibraryRow[]> {
  if (!supabase) return []
  const { data, error } = await supabase
    .from('user_downloads')
    .select('listing_id,title,seller,file_url,file_name,mime_type,cover_url,price,kind,claimed_at,download_count')
    .order('claimed_at', { ascending: false })
  if (error || !Array.isArray(data)) return []
  return data.map((row) => mapRow(row as Record<string, unknown>)).filter((row) => row.listingId)
}

export function useUserLibrary(email: string) {
  const [rows, setRows] = useState<LibraryRow[]>([])
  useEffect(() => {
    if (!email) {
      setRows([])
      return
    }
    let stop = false
    const load = () => {
      void readUserLibrary().then((next) => {
        if (!stop) setRows(next)
      })
    }
    load()
    const timer = window.setInterval(load, 20_000)
    window.addEventListener('focus', load)
    return () => {
      stop = true
      window.clearInterval(timer)
      window.removeEventListener('focus', load)
    }
  }, [email])
  return rows
}

async function insertLocalClaim(claim: LibraryClaim, filename: string, mime: string, kind: 'file' | 'video') {
  if (!supabase) return false
  const session = (await supabase.auth.getSession()).data.session
  const userId = session?.user.id
  if (!userId) return false
  const email = session.user.email?.trim().toLowerCase() || ''
  const payload: Record<string, unknown> = {
    user_id: userId,
    listing_id: claim.listingId,
    title: claim.title,
    seller: claim.seller || 'RGM Official',
    file_url: claim.fileUrl || null,
    file_name: filename,
    mime_type: mime,
    cover_url: claim.image || null,
    price: claim.price || 0,
    kind,
    last_download_at: new Date().toISOString(),
    buyer_email: email || null,
  }
  const first = await supabase.from('user_downloads').upsert(payload, { onConflict: 'user_id,listing_id' })
  if (!first.error) return true
  if (!/buyer_email/i.test(first.error.message || '')) return false
  delete payload.buyer_email
  const retry = await supabase.from('user_downloads').upsert(payload, { onConflict: 'user_id,listing_id' })
  return !retry.error
}

async function claimOnServer(claim: LibraryClaim) {
  const url = endpoint()
  const { token, headers } = await authHeaders()
  if (!token) return { ok: false, needAuth: true, message: 'Sign in to download this file.', stream: '', filename: '', mime: '' }
  if (!url) return { ok: false, needAuth: false, message: '', stream: '', filename: '', mime: '' }
  const response = await fetch(url, {
    method: 'POST',
    headers,
    body: JSON.stringify(claim),
  }).catch(() => null)
  if (!response) return { ok: false, needAuth: false, message: '', stream: '', filename: '', mime: '' }
  const payload = (await response.json().catch(() => ({}))) as {
    ok?: boolean
    needAuth?: boolean
    message?: string
    stream?: string
    filename?: string
    mime?: string
  }
  if (response.status === 401 || payload.needAuth) {
    return { ok: false, needAuth: true, message: payload.message || 'Sign in to download this file.', stream: '', filename: '', mime: '' }
  }
  return {
    ok: payload.ok === true,
    needAuth: false,
    message: payload.message || '',
    stream: payload.stream || '',
    filename: payload.filename || '',
    mime: payload.mime || '',
  }
}

export async function recordLibraryClaim(claim: LibraryClaim): Promise<LibraryResult> {
  const kind: 'file' | 'video' = claim.kind === 'video' || isVideoDeliverable(claim.fileName || '', claim.fileUrl || '', claim.kind) ? 'video' : 'file'
  const filename = attachmentName(claim.fileName || claim.title, claim.title, kind === 'video')
  const mime = kind === 'video' ? 'video/mp4' : 'application/octet-stream'
  const remote = await claimOnServer(claim)
  if (remote.needAuth) return { ok: false, needAuth: true, message: remote.message }
  if (remote.ok) return { ok: true, needAuth: false, message: 'Saved to your library.' }
  const local = await insertLocalClaim(claim, filename, mime, kind)
  if (local) return { ok: true, needAuth: false, message: 'Saved to your library.' }
  const { token } = await authHeaders()
  if (!token) return { ok: false, needAuth: true, message: 'Sign in to download this file.' }
  return { ok: false, needAuth: false, message: remote.message || 'The library could not save this file yet.' }
}

async function downloadClaimFile(claim: LibraryClaim, filename: string, mime: string) {
  if (!claim.fileUrl) return false
  return downloadDeliverable(claim.fileUrl, filename, mime)
}

export async function claimAndDownload(claim: LibraryClaim): Promise<LibraryResult> {
  const kind: 'file' | 'video' = claim.kind === 'video' || isVideoDeliverable(claim.fileName || '', claim.fileUrl || '', claim.kind) ? 'video' : 'file'
  const filename = attachmentName(claim.fileName || claim.title, claim.title, kind === 'video')
  const mime = kind === 'video' ? 'video/mp4' : 'application/octet-stream'
  const { token } = await authHeaders()
  const free = (claim.price || 0) <= 0

  const openMessage = shouldOpenDeliverableInBrowser(claim.fileUrl || '')
    ? 'Link opened. Use the Canva / Drive / Mega page to copy or download your file.'
    : savedOnPhone

  if (!token) {
    if (!free) return { ok: false, needAuth: true, message: 'Sign in to download this file.' }
    const ok = await downloadClaimFile(claim, filename, mime)
    if (ok) return { ok: true, needAuth: false, message: openMessage }
    return { ok: false, needAuth: false, message: 'The file could not be downloaded. Try again.' }
  }

  const remote = await claimOnServer(claim)
  if (remote.needAuth && !free) return { ok: false, needAuth: true, message: remote.message }
  if (remote.ok && remote.stream) {
    const ok = await downloadFromStream(remote.stream, remote.filename || filename, remote.mime || mime)
    if (ok) return { ok: true, needAuth: false, message: savedOnPhone }
  }

  if (!free && !remote.ok) {
    return { ok: false, needAuth: false, message: remote.message || 'Buy this file to unlock the download.' }
  }

  await insertLocalClaim(claim, filename, mime, kind)
  const ok = await downloadClaimFile(claim, filename, mime)
  if (ok) return { ok: true, needAuth: false, message: openMessage }
  return { ok: false, needAuth: false, message: remote.message || 'The file could not be downloaded. Try again.' }
}

export async function downloadLibraryRow(row: LibraryRow) {
  return claimAndDownload({
    listingId: row.listingId,
    title: row.title,
    seller: row.seller,
    fileUrl: row.fileUrl,
    fileName: row.fileName,
    image: row.coverUrl,
    price: row.price,
    kind: row.kind,
  })
}

export async function saveLocalFile(blob: Blob, filename: string, mime?: string) {
  await saveToDevice(blob, filename, mime)
}

import { deletedVideosKey, readJson, writeJson } from './control'
import { supabase } from './supabaseClient'

export const publicVideosKey = 'rgm-public-videos'

export type SharedVideo = {
  id: string
  title: string
  kind: 'Short' | 'Long'
  channel: string
  thumb: string
  videoUrl: string
  description: string
  ownerEmail?: string
}

export function uploadPublicFile(path: string, file: Blob, contentType: string, onProgress?: (percent: number) => void) {
  const url = import.meta.env.VITE_SUPABASE_URL?.trim() ?? ''
  const anon = import.meta.env.VITE_SUPABASE_ANON_KEY?.trim() ?? ''
  const clean = path.replace(/[^a-zA-Z0-9._/-]/g, '-')
  if (!url || !anon) {
    onProgress?.(100)
    return Promise.resolve('')
  }
  const objectPath = clean.split('/').map((part) => encodeURIComponent(part)).join('/')
  return new Promise<string>((resolve) => {
    const xhr = new XMLHttpRequest()
    xhr.open('POST', `${url.replace(/\/$/, '')}/storage/v1/object/rgm-media/${objectPath}`)
    xhr.setRequestHeader('apikey', anon)
    xhr.setRequestHeader('Authorization', `Bearer ${anon}`)
    xhr.setRequestHeader('Content-Type', contentType || 'application/octet-stream')
    xhr.setRequestHeader('x-upsert', 'true')
    xhr.upload.onprogress = (event) => {
      if (!event.lengthComputable || !onProgress) return
      onProgress(Math.min(99, Math.round((event.loaded / event.total) * 100)))
    }
    xhr.onload = () => {
      if (xhr.status < 200 || xhr.status >= 300) {
        resolve('')
        return
      }
      onProgress?.(100)
      resolve(`${url.replace(/\/$/, '')}/storage/v1/object/public/rgm-media/${objectPath}`)
    }
    xhr.onerror = () => resolve('')
    xhr.send(file)
  })
}

export function deletePublicFile(path: string) {
  const url = import.meta.env.VITE_SUPABASE_URL?.trim() ?? ''
  const anon = import.meta.env.VITE_SUPABASE_ANON_KEY?.trim() ?? ''
  const clean = path.replace(/^\/+/, '')
  if (!url || !anon || !clean) return Promise.resolve(false)
  const objectPath = clean.split('/').map((part) => encodeURIComponent(part)).join('/')
  return fetch(`${url.replace(/\/$/, '')}/storage/v1/object/rgm-media/${objectPath}`, {
    method: 'DELETE',
    headers: {
      apikey: anon,
      Authorization: `Bearer ${anon}`,
    },
  }).then((response) => response.ok)
}

function storagePath(videoUrl: string) {
  const mark = '/object/public/rgm-media/'
  const at = videoUrl.indexOf(mark)
  if (at < 0) return ''
  return decodeURIComponent(videoUrl.slice(at + mark.length).split('?')[0])
}

export function stopFilmAudio(id: string) {
  const slides = document.querySelectorAll(`[data-film="${CSS.escape(id)}"] video`)
  const nodes = new Set<HTMLVideoElement>([...slides].filter((node): node is HTMLVideoElement => node instanceof HTMLVideoElement))
  document.querySelectorAll('video').forEach((node) => {
    if (node.currentSrc.includes(id) || node.src.includes(id)) nodes.add(node)
  })
  nodes.forEach((node) => {
    node.pause()
    node.muted = true
    node.removeAttribute('src')
    node.load()
  })
}

function rememberDeleted(id: string) {
  const saved = readJson<string[]>(deletedVideosKey, [])
  const next = Array.isArray(saved) ? [...new Set([...saved, id])] : [id]
  writeJson(deletedVideosKey, next)
}

export async function publishSharedVideo(video: SharedVideo) {
  const gone = new Set(readJson<string[]>(deletedVideosKey, []))
  if (gone.has(video.id)) return false
  const saved = readJson<SharedVideo[]>(publicVideosKey, [])
  const local = Array.isArray(saved) ? saved : []
  let remote: SharedVideo[] = []
  if (supabase) {
    const { data } = await supabase.from('desk_documents').select('payload').eq('key', publicVideosKey).maybeSingle()
    if (Array.isArray(data?.payload)) remote = data.payload as SharedVideo[]
  }
  const seen = new Set<string>()
  const next = [video, ...local, ...remote].filter((item) => {
    if (!item?.id || gone.has(item.id) || seen.has(item.id)) return false
    seen.add(item.id)
    return true
  })
  writeJson(publicVideosKey, next)
  window.dispatchEvent(new StorageEvent('storage', { key: publicVideosKey }))
  if (!supabase || !video.videoUrl) return false
  const { error } = await supabase.from('desk_documents').upsert({
    key: publicVideosKey,
    payload: next,
    updated_at: new Date().toISOString(),
  })
  return !error
}

export async function removeSharedVideo(id: string) {
  rememberDeleted(id)
  stopFilmAudio(id)
  const saved = readJson<SharedVideo[]>(publicVideosKey, [])
  const local = Array.isArray(saved) ? saved : []
  let remote: SharedVideo[] = []
  if (supabase) {
    const { data } = await supabase.from('desk_documents').select('payload').eq('key', publicVideosKey).maybeSingle()
    if (Array.isArray(data?.payload)) remote = data.payload as SharedVideo[]
  }
  const gone = new Set(readJson<string[]>(deletedVideosKey, []))
  const removed = [...local, ...remote].filter((item) => item?.id === id || (item?.id && gone.has(item.id)))
  const seen = new Set<string>()
  const next = [...local, ...remote].filter((item) => {
    if (!item?.id || item.id === id || gone.has(item.id) || seen.has(item.id)) return false
    seen.add(item.id)
    return true
  })
  writeJson(publicVideosKey, next)
  window.dispatchEvent(new StorageEvent('storage', { key: publicVideosKey }))
  const paths = new Set<string>([`videos/${id}.mp4`, `covers/${id}.jpg`])
  removed.forEach((item) => {
    const path = storagePath(item.videoUrl || '')
    if (path) paths.add(path)
    if (item.thumb) {
      const cover = storagePath(item.thumb)
      if (cover) paths.add(cover)
    }
  })
  await Promise.all([...paths].map((path) => deletePublicFile(path)))
  if (supabase) {
    await supabase.from('desk_documents').upsert({
      key: publicVideosKey,
      payload: next,
      updated_at: new Date().toISOString(),
    })
  }
  stopFilmAudio(id)
}

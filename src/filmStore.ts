const dbName = 'rgm-films'
const storeName = 'files'

function openStore() {
  return new Promise<IDBDatabase>((resolve, reject) => {
    const request = indexedDB.open(dbName, 1)
    request.onupgradeneeded = () => {
      const db = request.result
      if (!db.objectStoreNames.contains(storeName)) db.createObjectStore(storeName)
    }
    request.onsuccess = () => resolve(request.result)
    request.onerror = () => reject(request.error)
  })
}

export function saveFilmFile(id: string, file: Blob) {
  return openStore().then(
    (db) =>
      new Promise<void>((resolve, reject) => {
        const tx = db.transaction(storeName, 'readwrite')
        tx.objectStore(storeName).put(file, id)
        tx.oncomplete = () => resolve()
        tx.onerror = () => reject(tx.error)
      }),
  )
}

export function loadFilmFile(id: string) {
  return openStore().then(
    (db) =>
      new Promise<Blob | null>((resolve, reject) => {
        const tx = db.transaction(storeName, 'readonly')
        const request = tx.objectStore(storeName).get(id)
        request.onsuccess = () => resolve((request.result as Blob | undefined) ?? null)
        request.onerror = () => reject(request.error)
      }),
  )
}

export async function downloadFilm(title: string, videoUrl?: string, filmId?: string) {
  let blob: Blob | null = null
  if (videoUrl) {
    const response = await fetch(videoUrl)
    if (response.ok) blob = await response.blob()
  }
  if (!blob && filmId) blob = await loadFilmFile(filmId)
  if (!blob) return false
  const href = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = href
  const safe = title.replace(/[^a-z0-9]+/gi, '-').replace(/^-|-$/g, '').slice(0, 48) || 'video'
  link.download = `${safe}.mp4`
  document.body.appendChild(link)
  link.click()
  link.remove()
  window.setTimeout(() => URL.revokeObjectURL(href), 1500)
  return true
}

export function dropFilmFile(id: string) {
  return openStore().then(
    (db) =>
      new Promise<void>((resolve, reject) => {
        const tx = db.transaction(storeName, 'readwrite')
        tx.objectStore(storeName).delete(id)
        tx.oncomplete = () => resolve()
        tx.onerror = () => reject(tx.error)
      }),
  )
}

export function frameFromVideo(file: File) {
  return new Promise<{ poster: string; duration: string }>((resolve, reject) => {
    const url = URL.createObjectURL(file)
    const video = document.createElement('video')
    video.preload = 'auto'
    video.muted = true
    video.src = url
    const draw = () => {
      const width = video.videoWidth || 720
      const height = video.videoHeight || 1280
      const scale = Math.min(1, 720 / width)
      const canvas = document.createElement('canvas')
      canvas.width = Math.max(1, Math.round(width * scale))
      canvas.height = Math.max(1, Math.round(height * scale))
      canvas.getContext('2d')?.drawImage(video, 0, 0, canvas.width, canvas.height)
      const seconds = Number.isFinite(video.duration) ? Math.round(video.duration) : 0
      const duration = `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`
      URL.revokeObjectURL(url)
      resolve({ poster: canvas.toDataURL('image/jpeg', 0.72), duration })
    }
    video.onloadeddata = () => draw()
    video.onerror = () => {
      URL.revokeObjectURL(url)
      reject(new Error('This video could not be read.'))
    }
  })
}

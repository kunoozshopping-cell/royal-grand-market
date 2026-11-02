import { useEffect, useRef, useState } from 'react'

const LOCAL_HELPER = 'http://127.0.0.1:8788/__rgm/youtube-download'
const LOCAL_CUT = 'http://127.0.0.1:8788/__rgm/youtube-cut'
const SAME_ORIGIN = '/__rgm/youtube-download'
const SAME_CUT = '/__rgm/youtube-cut'
const HELPER_PAGE = 'http://127.0.0.1:8788/'

function isYouTubeUrl(raw: string) {
  try {
    const parsed = new URL(raw.trim())
    const host = parsed.hostname.replace(/^www\./, '').toLowerCase()
    return (
      host === 'youtube.com' ||
      host === 'youtu.be' ||
      host === 'm.youtube.com' ||
      host === 'music.youtube.com' ||
      host.endsWith('.youtube.com')
    )
  } catch {
    return false
  }
}

function isLocalPage() {
  return typeof window !== 'undefined' && (window.location.hostname === '127.0.0.1' || window.location.hostname === 'localhost')
}

function downloadEndpoints() {
  return isLocalPage() ? [LOCAL_HELPER, SAME_ORIGIN] : [LOCAL_HELPER]
}

function cutEndpoints() {
  return isLocalPage() ? [LOCAL_CUT, SAME_CUT] : [LOCAL_CUT]
}

async function probe(url: string) {
  try {
    const response = await fetch(url, { method: 'GET' })
    return response.ok
  } catch {
    return false
  }
}

function firstVideo(files: FileList | File[] | null | undefined) {
  return Array.from(files || []).find((file) => file.type.startsWith('video/') || /\.(mp4|mov|mkv|webm|m4v)$/i.test(file.name)) || null
}

export function YouTubeDesk() {
  const [url, setUrl] = useState('')
  const [start, setStart] = useState('')
  const [end, setEnd] = useState('')
  const [status, setStatus] = useState('')
  const [busy, setBusy] = useState(false)
  const [ok, setOk] = useState('')
  const [error, setError] = useState('')
  const [over, setOver] = useState(false)
  const [helper, setHelper] = useState<'ready' | 'missing' | 'checking'>('checking')
  const inputRef = useRef<HTMLInputElement>(null)
  const fileRef = useRef<HTMLInputElement>(null)

  useEffect(() => {
    let alive = true
    async function check() {
      const local = (await probe(LOCAL_HELPER)) || (isLocalPage() && (await probe(SAME_ORIGIN)))
      if (alive) setHelper(local ? 'ready' : 'missing')
    }
    void check()
    const timer = window.setInterval(() => void check(), 4000)
    return () => {
      alive = false
      window.clearInterval(timer)
    }
  }, [])

  async function postJson(body: { url: string; start: string; end: string }) {
    let lastError = 'The laptop helper is off. Double-click “RGM video helper” on the Desktop, leave that window open, then try again.'
    let networkFail = true
    for (const endpoint of downloadEndpoints()) {
      try {
        const response = await fetch(endpoint, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(body),
        })
        networkFail = false
        const data = await response.json().catch(() => null)
        if (response.ok && data?.ok) return data as { filename?: string; folder?: string }
        lastError = data?.error || `Download failed (${response.status}).`
      } catch {
        lastError = 'The laptop helper is off. Double-click “RGM video helper” on the Desktop, leave that window open, then try again.'
      }
    }
    if (networkFail) {
      const query = new URLSearchParams({ url: body.url, start: body.start, end: body.end, go: '1' })
      window.open(`${HELPER_PAGE}?${query}`, '_blank', 'noopener')
    }
    throw new Error(lastError)
  }

  async function pasteAndDownload() {
    setError('')
    setOk('')
    let next = url.trim()
    if (!next) {
      try {
        next = (await navigator.clipboard.readText()).trim()
        if (next) setUrl(next)
      } catch {
        setError('Allow clipboard, or paste the YouTube link in the box.')
        inputRef.current?.focus()
        return
      }
    }
    if (!next) {
      setError('Paste a YouTube link first.')
      inputRef.current?.focus()
      return
    }
    if (!isYouTubeUrl(next)) {
      setError('That is not a YouTube video link.')
      return
    }
    setBusy(true)
    setStatus(start.trim() || end.trim() ? 'Cutting video...' : 'Processing video...')
    try {
      const data = await postJson({ url: next, start: start.trim(), end: end.trim() })
      setOk(`Success: Video Downloaded Successfully! Saved on Desktop in RGM videos as ${data.filename || 'MP4'}.`)
      setUrl('')
      setStatus('')
      setHelper('ready')
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : 'Download failed.')
      setStatus('')
    } finally {
      setBusy(false)
    }
  }

  async function cutPickedFile(file: File) {
    setError('')
    setOk('')
    if (!start.trim() && !end.trim()) {
      setError('Add Cut from and/or Cut to, such as 0:05 and 0:20.')
      return
    }
    setBusy(true)
    setStatus('Cutting video...')
    try {
      const query = new URLSearchParams({
        start: start.trim(),
        end: end.trim(),
        name: file.name,
      })
      let lastError = 'Cut failed. Double-click “RGM video helper” on the Desktop first.'
      let done: { filename?: string } | null = null
      for (const endpoint of cutEndpoints()) {
        try {
          const response = await fetch(`${endpoint}?${query}`, {
            method: 'POST',
            headers: { 'Content-Type': file.type || 'video/mp4' },
            body: file,
          })
          const data = await response.json().catch(() => null)
          if (response.ok && data?.ok) {
            done = data
            break
          }
          lastError = data?.error || 'Cut failed.'
        } catch {
          lastError = 'Cut failed. Double-click “RGM video helper” on the Desktop first.'
        }
      }
      if (!done) throw new Error(lastError)
      setOk(`Success: Video Downloaded Successfully! Saved on Desktop in RGM videos as ${done.filename || 'MP4'}.`)
      setStatus('')
      setHelper('ready')
      if (fileRef.current) fileRef.current.value = ''
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : 'Cut failed.')
      setStatus('')
    } finally {
      setBusy(false)
    }
  }

  return (
    <>
      <header className="head">
        <h2>YouTube Video Downloader</h2>
        <p>Paste a YouTube link you own or have the right to save. The MP4 saves to Desktop in RGM videos. Add cut times to keep only that part.</p>
      </header>
      <article
        className={`card plain yt-card ${over ? 'is-over' : ''}`}
        onDragOver={(event) => {
          event.preventDefault()
          if (!busy) setOver(true)
        }}
        onDragLeave={() => setOver(false)}
        onDrop={(event) => {
          event.preventDefault()
          setOver(false)
          const file = firstVideo(event.dataTransfer.files)
          if (file) void cutPickedFile(file)
        }}
        onPaste={(event) => {
          const file = firstVideo(event.clipboardData?.files)
          if (file) {
            event.preventDefault()
            void cutPickedFile(file)
          }
        }}
      >
        <p className={`lede ${helper === 'ready' ? 'yt-helper-on' : ''}`}>
          {helper === 'ready' ? 'Laptop helper is on. Videos save to Desktop → RGM videos.' : helper === 'checking' ? 'Checking the laptop helper…' : 'Laptop helper is off. Double-click “RGM video helper” on the Desktop and leave that window open.'}
        </p>
        <label className="field">
          <span>YouTube URL</span>
          <input
            ref={inputRef}
            value={url}
            onChange={(event) => {
              setUrl(event.target.value)
              setError('')
              setOk('')
            }}
            onKeyDown={(event) => {
              if (event.key === 'Enter') void pasteAndDownload()
            }}
            placeholder="https://www.youtube.com/watch?v=…"
            autoComplete="off"
            spellCheck={false}
            disabled={busy}
          />
        </label>
        <div className="rules yt-cut">
          <label className="field">
            <span>Cut from</span>
            <input value={start} onChange={(event) => setStart(event.target.value)} placeholder="0:00" disabled={busy} />
          </label>
          <label className="field">
            <span>Cut to</span>
            <input value={end} onChange={(event) => setEnd(event.target.value)} placeholder="0:15" disabled={busy} />
          </label>
        </div>
        <p className="lede">Leave cut times empty for the full YouTube video. For a local file, add cut times then use Cut a file, drop the file here, or paste it.</p>
        <div className="banner-actions">
          <button type="button" className="btn" disabled={busy} onClick={() => void pasteAndDownload()}>
            {busy ? 'Working…' : 'Paste & Download'}
          </button>
          <label className={`btn ghost ${busy ? 'is-off' : ''}`}>
            Cut a file
            <input
              ref={fileRef}
              className="file-input"
              type="file"
              accept="video/*"
              disabled={busy}
              onChange={(event) => {
                const file = event.target.files?.[0]
                if (file) void cutPickedFile(file)
              }}
            />
          </label>
        </div>
        {busy && (
          <div className="yt-progress" role="status">
            <div className="yt-progress-track">
              <i className="indeterminate" />
            </div>
            <p>{status || 'Downloading...'}</p>
          </div>
        )}
        {ok && (
          <div className="yt-success" role="status">
            {ok}
          </div>
        )}
        {error && <p className="warn yt-error">{error}</p>}
        {helper === 'missing' && !busy && (
          <p className="lede">
            Keep the helper window open, or open{' '}
            <a href={HELPER_PAGE} target="_blank" rel="noreferrer">
              {HELPER_PAGE}
            </a>
          </p>
        )}
      </article>
    </>
  )
}

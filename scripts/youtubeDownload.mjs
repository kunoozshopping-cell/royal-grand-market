import { spawn } from 'node:child_process'
import { createWriteStream, existsSync, mkdirSync, copyFileSync, readdirSync, statSync, writeFileSync } from 'node:fs'
import { chmod, rm } from 'node:fs/promises'
import { createServer } from 'node:http'
import { homedir, tmpdir } from 'node:os'
import { basename, dirname, join } from 'node:path'
import { pathToFileURL, fileURLToPath } from 'node:url'
import { Readable } from 'node:stream'
import { pipeline } from 'node:stream/promises'

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..')
const PORT = 8788
const DOWNLOAD_PATH = '/__rgm/youtube-download'
const CUT_PATH = '/__rgm/youtube-cut'

function videoFolder() {
  const dir = join(homedir(), 'Desktop', 'RGM videos')
  mkdirSync(dir, { recursive: true })
  return dir
}

function downloadsDir() {
  const dir = join(homedir(), 'Downloads')
  mkdirSync(dir, { recursive: true })
  return dir
}

function isYouTubeUrl(raw) {
  try {
    const parsed = new URL(String(raw || '').trim())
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

function safeName(title) {
  const clean = String(title || '')
    .replace(/[<>:"/\\|?*\u0000-\u001f]+/g, '')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 80)
  return clean || 'youtube-video'
}

function parseClock(raw) {
  const text = String(raw || '').trim()
  if (!text) return ''
  if (/^\d+(\.\d+)?$/.test(text)) {
    const total = Number(text)
    if (!Number.isFinite(total) || total < 0) return ''
    const h = Math.floor(total / 3600)
    const m = Math.floor((total % 3600) / 60)
    const s = total % 60
    const sec = s.toFixed(2).padStart(5, '0')
    return h > 0 ? `${h}:${String(m).padStart(2, '0')}:${sec}` : `${m}:${sec}`
  }
  if (/^\d{1,2}:\d{1,2}(:\d{1,2}(\.\d+)?)?$/.test(text)) return text
  return ''
}

function allowedOrigin(origin) {
  if (!origin) return true
  try {
    const host = new URL(origin).hostname.toLowerCase()
    return (
      host === 'localhost' ||
      host === '127.0.0.1' ||
      host === 'royalgrandmarket.com' ||
      host.endsWith('.royalgrandmarket.com') ||
      host.endsWith('.vercel.app')
    )
  } catch {
    return false
  }
}

function setCors(req, res) {
  const origin = String(req.headers.origin || '')
  if (origin && allowedOrigin(origin)) {
    res.setHeader('Access-Control-Allow-Origin', origin)
    res.setHeader('Vary', 'Origin')
    res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS')
    res.setHeader('Access-Control-Allow-Headers', 'Content-Type')
    res.setHeader('Access-Control-Allow-Private-Network', 'true')
  }
}

function sendJson(res, status, body) {
  res.statusCode = status
  res.setHeader('Content-Type', 'application/json; charset=utf-8')
  res.setHeader('Cache-Control', 'no-store')
  res.end(JSON.stringify(body))
}

function readBody(req) {
  return new Promise((resolve, reject) => {
    const chunks = []
    req.on('data', (chunk) => chunks.push(chunk))
    req.on('end', () => resolve(Buffer.concat(chunks).toString('utf8')))
    req.on('error', reject)
  })
}

function ffmpegPath() {
  const names = process.platform === 'win32' ? ['ffmpeg.exe'] : ['ffmpeg']
  const guesses = [
    join(ROOT, 'node_modules', 'ffmpeg-static', names[0]),
    join(ROOT, 'node_modules', 'ffmpeg-static', 'ffmpeg'),
  ]
  return guesses.find((item) => existsSync(item)) || ''
}

function writeDesktopHelper() {
  const dest = join(homedir(), 'Desktop', 'RGM video helper.cmd')
  const body = [
    '@echo off',
    'title RGM video helper',
    `cd /d "${ROOT}"`,
    'echo Keep this window open while you download from the admin desk.',
    'node scripts\\youtubeDownload.mjs',
    'pause',
    '',
  ].join('\r\n')
  writeFileSync(dest, body)
}

let ytDlpJob = null

async function ensureYtDlp() {
  if (ytDlpJob) return ytDlpJob
  ytDlpJob = (async () => {
    const dir = join(ROOT, 'scripts', '.bin')
    mkdirSync(dir, { recursive: true })
    const bin = join(dir, process.platform === 'win32' ? 'yt-dlp.exe' : 'yt-dlp')
    const stale = existsSync(bin) && Date.now() - statSync(bin).mtimeMs > 1000 * 60 * 60 * 24 * 7
    if (existsSync(bin) && statSync(bin).size > 1_000_000 && !stale) return bin
    const url =
      process.platform === 'win32'
        ? 'https://github.com/yt-dlp/yt-dlp/releases/latest/download/yt-dlp.exe'
        : 'https://github.com/yt-dlp/yt-dlp/releases/latest/download/yt-dlp'
    const response = await fetch(url, { redirect: 'follow', headers: { 'User-Agent': 'rgm-yt-helper' } })
    if (!response.ok || !response.body) throw new Error('Could not install the video helper on this laptop.')
    const tmp = `${bin}.part`
    const file = createWriteStream(tmp)
    await pipeline(Readable.fromWeb(response.body), file)
    copyFileSync(tmp, bin)
    await rm(tmp, { force: true }).catch(() => undefined)
    if (process.platform !== 'win32') await chmod(bin, 0o755)
    if (!existsSync(bin) || statSync(bin).size < 1_000_000) throw new Error('Could not install the video helper on this laptop.')
    return bin
  })()
  try {
    return await ytDlpJob
  } catch (error) {
    ytDlpJob = null
    throw error
  }
}

function run(bin, args) {
  return new Promise((resolve, reject) => {
    const child = spawn(bin, args, { windowsHide: true, stdio: ['ignore', 'pipe', 'pipe'] })
    let out = ''
    let err = ''
    child.stdout.on('data', (chunk) => {
      out += chunk.toString()
    })
    child.stderr.on('data', (chunk) => {
      err += chunk.toString()
    })
    child.on('error', reject)
    child.on('close', (code) => {
      if (code === 0) resolve({ out, err })
      else reject(new Error((err || out || 'Download failed.').trim().split('\n').filter(Boolean).slice(-8).join(' ')))
    })
  })
}

function uniqueTarget(folder, filename) {
  const base = filename.replace(/\.mp4$/i, '') || 'video'
  let next = join(folder, `${base}.mp4`)
  let n = 2
  while (existsSync(next)) {
    next = join(folder, `${base}-${n}.mp4`)
    n += 1
  }
  return next
}

function saveCopies(file, filename) {
  const folder = videoFolder()
  const dest = uniqueTarget(folder, filename)
  copyFileSync(file, dest)
  const extra = uniqueTarget(downloadsDir(), basename(dest))
  copyFileSync(dest, extra)
  return { dest, folder, filename: basename(dest) }
}

async function ffmpegCut(input, start, end, output) {
  const ffmpeg = ffmpegPath()
  if (!ffmpeg) throw new Error('FFmpeg is missing, so this laptop cannot cut the video.')
  const args = ['-y', '-hide_banner', '-loglevel', 'error']
  if (start) args.push('-ss', start)
  if (end) args.push('-to', end)
  args.push('-i', input, '-c', 'copy', '-avoid_negative_ts', 'make_zero', '-movflags', '+faststart', output)
  try {
    await run(ffmpeg, args)
  } catch {
    const retry = ['-y', '-hide_banner', '-loglevel', 'error']
    if (start) retry.push('-ss', start)
    if (end) retry.push('-to', end)
    retry.push('-i', input, '-c:v', 'libx264', '-c:a', 'aac', '-movflags', '+faststart', output)
    await run(ffmpeg, retry)
  }
  if (!existsSync(output) || statSync(output).size < 1024) throw new Error('The cut file was empty.')
}

function newestVideo(folder) {
  const files = readdirSync(folder)
    .map((name) => join(folder, name))
    .filter((file) => {
      try {
        return statSync(file).isFile() && statSync(file).size > 1024
      } catch {
        return false
      }
    })
    .sort((a, b) => statSync(b).mtimeMs - statSync(a).mtimeMs)
  return files.find((item) => /\.(mp4|mkv|webm|m4a)$/i.test(item)) || ''
}

export async function downloadYouTube(url, start = '', end = '') {
  if (!isYouTubeUrl(url)) throw new Error('Paste a valid YouTube video link.')
  const from = parseClock(start)
  const to = parseClock(end)
  if (start && !from) throw new Error('Cut from must look like 0:05 or 12.')
  if (end && !to) throw new Error('Cut to must look like 0:20 or 40.')
  const bin = await ensureYtDlp()
  const ffmpeg = ffmpegPath()
  const work = join(tmpdir(), `rgm-yt-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`)
  mkdirSync(work, { recursive: true })
  const target = join(work, '%(title).80s.%(ext)s')
  const jsRuntime = ['--js-runtimes', `node:${process.execPath}`]
  const base = [
    '--no-playlist',
    '--no-warnings',
    '--newline',
    '--windows-filenames',
    '--retries',
    '8',
    '--fragment-retries',
    '8',
    '--socket-timeout',
    '30',
    '-o',
    target,
    '--merge-output-format',
    'mp4',
    ...jsRuntime,
  ]
  if (ffmpeg) base.push('--ffmpeg-location', ffmpeg)
  const attempts = [
    [...base, '--extractor-args', 'youtube:player_client=tv,web_embedded', '-f', ffmpeg ? '18/22/bv*+ba/b' : '18/best', url.trim()],
    [...base, '--extractor-args', 'youtube:player_client=android,web_embedded', '-f', '18/best', url.trim()],
    [...base.filter((item, index, all) => item !== '--js-runtimes' && all[index - 1] !== '--js-runtimes'), '-f', '18/best', url.trim()],
  ]
  try {
    let lastError = new Error('Download failed.')
    let downloaded = false
    for (const attempt of attempts) {
      try {
        await run(bin, attempt)
        downloaded = true
        break
      } catch (error) {
        lastError = error instanceof Error ? error : lastError
        if (newestVideo(work)) {
          downloaded = true
          break
        }
      }
    }
    if (!downloaded) throw lastError
    const file = newestVideo(work)
    if (!file) throw new Error('The video file was not created.')
    const title = basename(file).replace(/\.[^.]+$/, '') || 'youtube-video'
    const cutName = `${safeName(title)}${from || to ? '-cut' : ''}.mp4`
    if (from || to) {
      const cut = join(work, 'cut.mp4')
      await ffmpegCut(file, from, to, cut)
      const saved = saveCopies(cut, cutName)
      return { file: saved.dest, work, title, filename: saved.filename, folder: saved.folder }
    }
    const saved = saveCopies(file, cutName)
    return { file: saved.dest, work, title, filename: saved.filename, folder: saved.folder }
  } catch (error) {
    await rm(work, { recursive: true, force: true })
    throw error
  }
}

export async function cutLocalVideo(input, start, end, name = 'cut-video.mp4') {
  const from = parseClock(start)
  const to = parseClock(end)
  if (!from && !to) throw new Error('Add Cut from and/or Cut to, such as 0:05 and 0:20.')
  const folder = videoFolder()
  const dest = uniqueTarget(folder, `${safeName(name.replace(/\.[^.]+$/, ''))}-cut.mp4`)
  await ffmpegCut(input, from, to, dest)
  const extra = uniqueTarget(downloadsDir(), basename(dest))
  copyFileSync(dest, extra)
  return { filename: basename(dest), folder }
}

function deskPage() {
  return `<!doctype html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <title>RGM video helper</title>
  <style>
    body { font-family: Segoe UI, sans-serif; background: #f6f1e7; color: #1c1917; max-width: 640px; margin: 40px auto; padding: 0 16px; }
    h1 { font-family: Georgia, serif; }
    label { display: block; margin: 12px 0 6px; }
    input { width: 100%; padding: 10px; border-radius: 10px; border: 1px solid #ddd; box-sizing: border-box; }
    button { margin-top: 16px; background: #16342c; color: #f3e6cf; border: 0; border-radius: 999px; padding: 12px 18px; }
    .ok { color: #146c3a; font-weight: 700; }
    .bad { color: #6e2b34; }
  </style>
</head>
<body>
  <h1>RGM video helper</h1>
  <p>Keep this page open. Paste a YouTube link, or pick a local file. Files save to Desktop\\RGM videos.</p>
  <label>YouTube URL</label>
  <input id="url" placeholder="https://www.youtube.com/watch?v=…" />
  <label>Cut from</label>
  <input id="start" placeholder="0:05" />
  <label>Cut to</label>
  <input id="end" placeholder="0:20" />
  <button type="button" id="go">Paste & Download</button>
  <label>Cut a file on this laptop</label>
  <input id="file" type="file" accept="video/*" />
  <p id="note"></p>
  <script>
    const note = document.getElementById('note')
    const params = new URLSearchParams(location.search)
    if (params.get('url')) document.getElementById('url').value = params.get('url')
    if (params.get('start')) document.getElementById('start').value = params.get('start')
    if (params.get('end')) document.getElementById('end').value = params.get('end')
    async function work(kind, job) {
      note.textContent = kind
      note.className = ''
      try {
        const data = await job()
        note.textContent = 'Success: Video Downloaded Successfully! ' + (data.filename || '')
        note.className = 'ok'
      } catch (error) {
        note.textContent = error.message
        note.className = 'bad'
      }
    }
    async function downloadNow() {
      await work('Processing video...', async () => {
        const response = await fetch(${JSON.stringify(DOWNLOAD_PATH)}, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            url: document.getElementById('url').value,
            start: document.getElementById('start').value,
            end: document.getElementById('end').value,
          }),
        })
        const data = await response.json()
        if (!response.ok) throw new Error(data.error || 'Download failed')
        document.getElementById('url').value = ''
        return data
      })
    }
    document.getElementById('go').onclick = () => void downloadNow()
    document.getElementById('file').onchange = (event) => {
      const file = event.target.files && event.target.files[0]
      if (!file) return
      void work('Cutting video...', async () => {
        const query = new URLSearchParams({
          start: document.getElementById('start').value,
          end: document.getElementById('end').value,
          name: file.name,
        })
        const response = await fetch(${JSON.stringify(CUT_PATH)} + '?' + query, { method: 'POST', body: file })
        const data = await response.json()
        if (!response.ok) throw new Error(data.error || 'Cut failed')
        event.target.value = ''
        return data
      })
    }
    if (params.get('go') === '1' && params.get('url')) void downloadNow()
  </script>
</body>
</html>`
}

export async function handleYoutubeDownload(req, res, next, standalone = false) {
  const path = String(req.url || '').split('?')[0]
  if (path === '/__rgm/desk' || path === '/desk' || (standalone && (path === '/' || path === ''))) {
    res.statusCode = 200
    res.setHeader('Content-Type', 'text/html; charset=utf-8')
    res.end(deskPage())
    return
  }
  if (path !== DOWNLOAD_PATH && path !== CUT_PATH) {
    next?.()
    return
  }
  setCors(req, res)
  if (req.method === 'OPTIONS') {
    res.statusCode = 204
    res.end()
    return
  }
  if (req.method === 'GET') {
    sendJson(res, 200, { ok: true, local: true, folder: videoFolder() })
    return
  }
  if (req.method !== 'POST') {
    sendJson(res, 405, { error: 'Use POST.' })
    return
  }
  let work = ''
  try {
    if (path === CUT_PATH) {
      const query = new URL(req.url || '', 'http://127.0.0.1').searchParams
      work = join(tmpdir(), `rgm-cut-${Date.now()}`)
      mkdirSync(work, { recursive: true })
      const input = join(work, 'source.mp4')
      await pipeline(req, createWriteStream(input))
      const result = await cutLocalVideo(input, query.get('start') || '', query.get('end') || '', query.get('name') || 'cut-video.mp4')
      sendJson(res, 200, { ok: true, ...result })
      return
    }
    const body = JSON.parse((await readBody(req)) || '{}')
    const packed = await downloadYouTube(body.url, body.start, body.end)
    work = packed.work
    sendJson(res, 200, { ok: true, filename: packed.filename, folder: packed.folder })
  } catch (error) {
    if (!res.headersSent) sendJson(res, 400, { error: error instanceof Error ? error.message : 'Download failed.' })
    else res.end()
  } finally {
    if (work) await rm(work, { recursive: true, force: true }).catch(() => undefined)
  }
}

let helperServer = null

export function startHelperServer() {
  if (helperServer) return helperServer
  writeDesktopHelper()
  const server = createServer((req, res) => {
    void handleYoutubeDownload(
      req,
      res,
      () => {
        setCors(req, res)
        sendJson(res, 404, { error: 'Not found.' })
      },
      true,
    )
  })
  server.on('error', (error) => {
    if (error && error.code === 'EADDRINUSE') {
      process.stdout.write('RGM YouTube helper already running on http://127.0.0.1:8788\n')
      return
    }
    throw error
  })
  server.requestTimeout = 0
  server.headersTimeout = 0
  server.timeout = 0
  helperServer = server
  server.listen(PORT, '127.0.0.1', () => {
    process.stdout.write(`RGM YouTube helper ready on http://127.0.0.1:${PORT}\n`)
  })
  return server
}

function attachVite(server) {
  startHelperServer()
  const http = server.httpServer
  if (http) {
    http.timeout = 0
    http.requestTimeout = 0
    http.headersTimeout = 0
  }
  server.middlewares.use((req, res, next) => {
    void handleYoutubeDownload(req, res, next)
  })
}

export function youtubeDownloadPlugin() {
  return {
    name: 'rgm-youtube-download',
    configureServer: attachVite,
    configurePreviewServer: attachVite,
  }
}

const startedDirectly = process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href
if (startedDirectly) {
  startHelperServer()
}

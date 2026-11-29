/**
 * Safe project backup (no .env / secrets / node_modules / dist).
 * Output: Desktop/RGM-backups/rgm-backup-YYYYMMDD-HHMM.zip
 */
import { createWriteStream, existsSync, mkdirSync, statSync } from 'node:fs'
import { readdir } from 'node:fs/promises'
import { join, relative, resolve, sep } from 'node:path'
import { createGzip } from 'node:zlib'
import { archiver } from './backup-zip.mjs'

const ROOT = resolve(import.meta.dirname, '..')
const DESKTOP = join(process.env.USERPROFILE || process.env.HOME || ROOT, 'Desktop')
const OUT_DIR = join(DESKTOP, 'RGM-backups')

const SKIP_DIR = new Set([
  'node_modules',
  'dist',
  '.git',
  '.vercel',
  '.cursor',
  'backups',
  'RGM-backups',
  'thumbs-temp',
  'thumbnails',
  'rgm-audit',
  'claude-ui-review',
  'RGM-redesign-complete',
  'supabase/.temp',
])

const SKIP_FILE = [
  /^\.env($|\.)/i,
  /\.local$/i,
  /^deploy-.*\.log$/i,
  /\.zip$/i,
]

function skipPath(abs) {
  const rel = relative(ROOT, abs).split(/[/\\]/).join('/')
  if (!rel || rel.startsWith('..')) return true
  const parts = rel.split('/')
  if (parts.some((p) => SKIP_DIR.has(p))) return true
  const base = parts[parts.length - 1] || ''
  if (SKIP_FILE.some((re) => re.test(base))) return true
  if (base === 'cloud-config.json' && rel.includes('studio')) return true
  return false
}

async function walk(dir, files = []) {
  const entries = await readdir(dir, { withFileTypes: true })
  for (const entry of entries) {
    const abs = join(dir, entry.name)
    if (skipPath(abs)) continue
    if (entry.isDirectory()) {
      await walk(abs, files)
      continue
    }
    if (entry.isFile()) files.push(abs)
  }
  return files
}

function stamp() {
  const d = new Date()
  const p = (n) => String(n).padStart(2, '0')
  return `${d.getFullYear()}${p(d.getMonth() + 1)}${p(d.getDate())}-${p(d.getHours())}${p(d.getMinutes())}`
}

const files = await walk(ROOT)
if (!existsSync(OUT_DIR)) mkdirSync(OUT_DIR, { recursive: true })
const outFile = join(OUT_DIR, `rgm-backup-${stamp()}.zip`)

await archiver(ROOT, files, outFile)
const mb = (statSync(outFile).size / (1024 * 1024)).toFixed(2)
console.log(`BACKUP_OK ${outFile}`)
console.log(`FILES ${files.length} SIZE_MB ${mb}`)
console.log('Secrets (.env*) were excluded on purpose.')

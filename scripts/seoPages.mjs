/**
 * Optional static product HTML writer (unused by Vite).
 * Live product SEO is served by api/item-seo.js so new listings need no redeploy.
 * Pure helpers live in scripts/seoShared.mjs — import from there only.
 */
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'
import {
  defaultHead,
  injectSeo,
  pageFor,
  publicListings,
  readDesk,
  safeId,
} from './seoShared.mjs'

export {
  defaultHead,
  esc,
  headFor,
  injectSeo,
  listingDescription,
  listingTitle,
  pageFor,
  publicListings,
  readDesk,
  safeId,
  seoText,
} from './seoShared.mjs'

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..')

function readDotEnv() {
  const bag = {}
  for (const name of ['.env.local', '.env']) {
    const file = join(ROOT, name)
    if (!existsSync(file)) continue
    for (const line of readFileSync(file, 'utf8').split(/\r?\n/)) {
      const trimmed = line.trim()
      if (!trimmed || trimmed.startsWith('#')) continue
      const cut = trimmed.indexOf('=')
      if (cut < 1) continue
      const key = trimmed.slice(0, cut).trim()
      let value = trimmed.slice(cut + 1).trim()
      if ((value.startsWith('"') && value.endsWith('"')) || (value.startsWith("'") && value.endsWith("'"))) {
        value = value.slice(1, -1)
      }
      if (key && bag[key] == null) bag[key] = value
    }
  }
  return bag
}

function readShell() {
  const built = join(ROOT, 'dist', 'index.html')
  const source = join(ROOT, 'index.html')
  const file = existsSync(built) ? built : source
  return readFileSync(file, 'utf8')
}

export async function writeSeoPages() {
  const fileEnv = readDotEnv()
  const base = (process.env.VITE_SUPABASE_URL || fileEnv.VITE_SUPABASE_URL || '').replace(/\/$/, '')
  const anon = process.env.VITE_SUPABASE_ANON_KEY || fileEnv.VITE_SUPABASE_ANON_KEY || ''
  const shell = injectSeo(readShell(), defaultHead())
  if (!base || !anon) {
    console.log('[rgm-seo-pages] skipped (missing Supabase env)')
    return 0
  }
  const docs = await readDesk(base, anon)
  const { items } = publicListings(docs)
  const outRoot = join(ROOT, 'dist', 'item')
  let wrote = 0
  for (const item of items) {
    const id = safeId(item.id)
    if (!id) continue
    const dir = join(outRoot, id)
    mkdirSync(dir, { recursive: true })
    writeFileSync(join(dir, 'index.html'), pageFor(item, shell))
    wrote += 1
  }
  console.log(`[rgm-seo-pages] wrote ${wrote} product pages`)
  return wrote
}

const startedDirectly = process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href
if (startedDirectly) {
  writeSeoPages().catch((error) => {
    console.error(error instanceof Error ? error.message : error)
    process.exitCode = 1
  })
}

/**
 * One-shot: submit homepage + all category pages + all public /item/<id> URLs to IndexNow.
 * Uses INDEXNOW_KEY + VITE_SUPABASE_* from the environment (never prints secrets).
 */
import { existsSync, readdirSync, readFileSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { publicListings, readDesk, clearDeskCache } from '../seo/data.mjs'
import { allPublicIndexUrls, INDEXNOW_ENDPOINT, indexNowPayload } from '../seo/indexnow.mjs'

function loadEnvFile(path) {
  if (!existsSync(path)) return
  const text = readFileSync(path, 'utf8')
  for (const line of text.split(/\r?\n/)) {
    const trimmed = line.trim()
    if (!trimmed || trimmed.startsWith('#')) continue
    const at = trimmed.indexOf('=')
    if (at < 1) continue
    const name = trimmed.slice(0, at).trim()
    let value = trimmed.slice(at + 1).trim()
    if (
      (value.startsWith('"') && value.endsWith('"')) ||
      (value.startsWith("'") && value.endsWith("'"))
    ) {
      value = value.slice(1, -1)
    }
    if (!process.env[name]) process.env[name] = value
  }
}

function loadIndexNowKey(root) {
  const fromEnv = String(process.env.INDEXNOW_KEY || '').trim()
  if (/^[a-f0-9]{32}$/i.test(fromEnv)) return fromEnv
  // Public key file is the source of truth (Vercel "sensitive" pull may blank INDEXNOW_KEY).
  const dir = join(root, 'public')
  for (const name of readdirSync(dir)) {
    if (!/^[a-f0-9]{32}\.txt$/i.test(name)) continue
    const body = readFileSync(join(dir, name), 'utf8').trim()
    const key = name.replace(/\.txt$/i, '')
    if (body === key) return key
  }
  return ''
}

const root = resolve(import.meta.dirname, '..')
loadEnvFile(resolve(root, '.env.vercel.prod'))
loadEnvFile(resolve(root, '.env.local'))

const key = loadIndexNowKey(root)
if (!/^[a-f0-9]{32}$/i.test(key)) {
  console.error('INDEXNOW_KEY missing or not 32-char hex')
  process.exit(1)
}

clearDeskCache()
const desk = await readDesk()
const { items } = publicListings(desk)
const urlList = allPublicIndexUrls(items)

if (!urlList.length) {
  console.error('No URLs to submit')
  process.exit(1)
}

const response = await fetch(INDEXNOW_ENDPOINT, {
  method: 'POST',
  headers: { 'Content-Type': 'application/json; charset=utf-8' },
  body: JSON.stringify(indexNowPayload(key, urlList)),
})

console.log(`IndexNow status: ${response.status}`)
console.log(`URLs submitted: ${urlList.length}`)
if (!(response.status === 200 || response.status === 202)) {
  const text = await response.text().catch(() => '')
  if (text) console.error(text.slice(0, 500))
  process.exit(1)
}

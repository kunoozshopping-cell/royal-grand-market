/**
 * Print a table of all public listings for SEO review.
 * Uses read-only publicListings() (anon key). Never prints secrets.
 */
import { existsSync, readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { ORIGIN } from '../seo/config.mjs'
import { clearDeskCache, publicListings, readDesk } from '../seo/data.mjs'

function loadEnvFile(path) {
  if (!existsSync(path)) return
  for (const line of readFileSync(path, 'utf8').split(/\r?\n/)) {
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

const root = resolve(import.meta.dirname, '..')
loadEnvFile(resolve(root, '.env.vercel.prod'))
loadEnvFile(resolve(root, '.env.local'))

clearDeskCache()
const desk = await readDesk()
const { items } = publicListings(desk)

function words(text) {
  return String(text || '')
    .trim()
    .split(/\s+/)
    .filter(Boolean).length
}

const rows = items.map((item) => ({
  id: item.id,
  title: item.title,
  category: item.category,
  price: item.free || item.price === 0 ? 'Free' : `$${Number(item.price).toFixed(2)}`,
  descWords: words(item.description),
  url: `${ORIGIN}/item/${encodeURIComponent(item.id)}`,
}))

console.log('id | title | category | price | description word count | URL')
for (const row of rows) {
  console.log(`${row.id} | ${row.title} | ${row.category} | ${row.price} | ${row.descWords} | ${row.url}`)
}
console.log(`\nTotal public listings: ${rows.length}`)

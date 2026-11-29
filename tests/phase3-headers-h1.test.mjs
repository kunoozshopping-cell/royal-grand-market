import assert from 'node:assert/strict'
import test from 'node:test'
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'

const root = resolve(import.meta.dirname, '..')

test('PageH1 demotes inactive screens so home hero h1 does not stack on /item', () => {
  const ui = readFileSync(resolve(root, 'src/components/ui.tsx'), 'utf8')
  assert.match(ui, /export function PageH1/)
  assert.match(ui, /if \(active\) return <h1/)
  assert.match(ui, /return <p className=\{className\}>/)

  const home = readFileSync(resolve(root, 'src/components/HomeScreen.tsx'), 'utf8')
  assert.match(home, /PageH1 active=\{!hidden\}/)
  assert.match(home, /Future-ready digital assets for modern creators/)
  assert.equal(/<h1 className="page-title">Future-ready/.test(home), false)

  const shop = readFileSync(resolve(root, 'src/components/ShopScreen.tsx'), 'utf8')
  assert.match(shop, /headingActive=\{!hidden\}/)
  assert.match(shop, /PageH1 active=\{headingActive\}/)
})

test('vercel security headers include HSTS and CSP Report-Only only', () => {
  const config = JSON.parse(readFileSync(resolve(root, 'vercel.json'), 'utf8'))
  const globalHeaders = (config.headers || []).find((row) => row.source === '/(.*)')
  const map = Object.fromEntries((globalHeaders?.headers || []).map((h) => [h.key, h.value]))
  assert.equal(map['X-Frame-Options'], 'DENY')
  assert.equal(map['X-Content-Type-Options'], 'nosniff')
  assert.equal(map['Referrer-Policy'], 'strict-origin-when-cross-origin')
  assert.match(map['Permissions-Policy'], /camera=\(\)/)
  assert.match(map['Strict-Transport-Security'], /max-age=63072000/)
  assert.ok(map['Content-Security-Policy-Report-Only'])
  assert.equal(map['Content-Security-Policy'], undefined)
})

test('SSR render helpers and sitemaps are not rewritten by phase 3', () => {
  const home = readFileSync(resolve(root, 'api/render-home.js'), 'utf8')
  const item = readFileSync(resolve(root, 'api/render-item.js'), 'utf8')
  const sitemap = readFileSync(resolve(root, 'api/sitemap-index.js'), 'utf8')
  assert.match(home, /render-home|getShell|inject/)
  assert.match(item, /render-item|getShell|inject/)
  assert.match(sitemap, /sitemap-products/)
})

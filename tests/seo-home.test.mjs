import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import test from 'node:test'
import { homeBody } from '../seo/body.mjs'
import { homeHead } from '../seo/head.mjs'
import { inject } from '../seo/shell.mjs'

const root = resolve(import.meta.dirname, '..')

test('homepage head includes non-www canonical', () => {
  const head = homeHead()
  assert.match(head, /<link rel="canonical" href="https:\/\/royalgrandmarket\.com\/"\s*\/?>/i)
  assert.equal(head.includes('www.royalgrandmarket.com'), false)
  assert.match(head, /<title>Future-Ready Digital Assets \| Royal Grand Market<\/title>/)
  assert.ok(!head.includes('Royal Grand Market (RGM) —'))
})

test('homepage body has h1, categories, and /item/ links', () => {
  const items = [
    { id: 'p1', title: 'Planner Pack', price: 0, free: true },
    { id: 'p2', title: 'B-Roll Loop', price: 4, free: false },
  ]
  const body = homeBody(items)
  assert.match(body, /<h1>Future-ready digital assets for modern creators<\/h1>/)
  assert.equal((body.match(/<h1[\s>]/g) || []).length, 1)
  assert.match(body, /instant download for creators worldwide/)
  assert.match(body, /Free printable planners/)
  assert.match(body, /Faceless 4K vertical B-roll/)
  assert.match(body, /Social media templates/)
  assert.match(body, /href="\/sell"/)
  assert.match(body, /href="\/c\/faceless-video-b-roll"/)
  assert.match(body, /href="\/item\/p1"/)
  assert.match(body, /href="\/item\/p2"/)
  assert.match(body, />Planner Pack</)
})

test('inject puts homepage canonical and item links inside #root', () => {
  const shell = `<!doctype html><html><head>
    <!-- rgm:seo:start -->
    <title>Shell</title>
    <!-- rgm:seo:end -->
  </head><body><div id="root"></div></body></html>`
  const { html } = inject(shell, {
    head: homeHead(),
    body: homeBody([{ id: 'live-1', title: 'Live File', price: 0, free: true }]),
    status: 200,
  })
  assert.match(html, /<link rel="canonical" href="https:\/\/royalgrandmarket\.com\/"\s*\/?>/i)
  assert.match(html, /<div id="root">[\s\S]*href="\/item\/live-1"[\s\S]*<\/div>/)
})

test('SPA shell source does not claim homepage canonical', () => {
  const index = readFileSync(resolve(root, 'index.html'), 'utf8')
  assert.equal(/rel=["']canonical["'][^>]*royalgrandmarket\.com\/["'\s>]/i.test(index), false)
  assert.equal(index.includes('rel="canonical"'), false)
})

test('vercel.json routes trust pages to render-404 (Hobby-safe)', () => {
  const vercel = JSON.parse(readFileSync(resolve(root, 'vercel.json'), 'utf8'))
  const rewrites = vercel.rewrites || []
  for (const slug of ['about', 'contact', 'license', 'privacy', 'terms', 'refund', 'sell']) {
    const row = rewrites.find((item) => item.source === `/${slug}`)
    assert.ok(row, `missing rewrite for /${slug}`)
    assert.match(String(row.destination), /render-404/)
  }
  assert.equal(rewrites.some((item) => item.source === '/sitemap-pages.xml'), false)
  assert.equal(rewrites.some((item) => item.source === '/llms.txt'), false)
})

test('vercel.json routes / to render-home and redirects www', () => {
  const config = JSON.parse(readFileSync(resolve(root, 'vercel.json'), 'utf8'))
  const home = config.rewrites.find((row) => row.source === '/')
  assert.ok(home)
  assert.equal(home.destination, '/api/render-home')

  const spa = config.rewrites.find((row) => row.source === '/builder' && String(row.destination).includes('app.html'))
  assert.ok(spa)
  const notFound = config.rewrites.find((row) => String(row.destination).includes('render-404'))
  assert.ok(notFound)
  const deskHeader = (config.headers || []).find((row) => row.source === '/ops-vx9m2q7p.html')
  assert.ok(deskHeader)
  assert.ok(
    (deskHeader.headers || []).some(
      (h) => h.key === 'X-Robots-Tag' && /noindex/i.test(String(h.value)),
    ),
  )
  const goneAdmin = (config.rewrites || []).find((row) => row.source === '/admin.html' && row.destination === '/api/render-404')
  assert.ok(goneAdmin)
  const goneOldDesk = (config.rewrites || []).find(
    (row) => row.source === '/rgm-desk-k7m2x9.html' && row.destination === '/api/render-404',
  )
  assert.ok(goneOldDesk)
  const globalHeaders = (config.headers || []).find((row) => row.source === '/(.*)')
  assert.ok(globalHeaders)
  const keys = new Set((globalHeaders.headers || []).map((h) => h.key))
  assert.ok(keys.has('X-Frame-Options'))
  assert.ok(keys.has('X-Content-Type-Options'))
  assert.ok(keys.has('Referrer-Policy'))
  assert.ok(keys.has('Permissions-Policy'))
  assert.ok(keys.has('Content-Security-Policy-Report-Only'))
  assert.ok(keys.has('Strict-Transport-Security'))
  assert.equal(keys.has('Content-Security-Policy'), false)
  const csp = (globalHeaders.headers || []).find((h) => h.key === 'Content-Security-Policy-Report-Only')
  assert.match(String(csp?.value || ''), /Report-Only|default-src 'self'/)
  assert.match(String(csp?.value || ''), /paypal\.com/)
  assert.match(String(csp?.value || ''), /\*\.supabase\.co/)

  const www = (config.redirects || []).find(
    (row) =>
      row.permanent === true &&
      row.destination === 'https://royalgrandmarket.com/:path*' &&
      Array.isArray(row.has) &&
      row.has.some((rule) => rule.type === 'host' && rule.value === 'www.royalgrandmarket.com'),
  )
  assert.ok(www)

  const sitemap = (config.redirects || []).find(
    (row) => row.source === '/sitemap.xml' && row.destination === '/sitemap-index.xml' && row.statusCode === 301,
  )
  assert.ok(sitemap)
})

test('live sitemap index does not point at static sitemap.xml', () => {
  const source = readFileSync(resolve(root, 'api/sitemap-index.js'), 'utf8')
  assert.equal(source.includes("'sitemap.xml'"), false)
  assert.ok(source.includes("'sitemap-products.xml'"))
})

/**
 * Playwright e2e: after React boots, product/category head must stay correct.
 * Set SEO_BASE to a preview or production URL (default: live site).
 *
 *   SEO_BASE=https://….vercel.app node --test tests/seo-head.e2e.mjs
 */
import assert from 'node:assert/strict'
import test from 'node:test'
import { chromium } from 'playwright'

const BASE = (process.env.SEO_BASE || 'https://royalgrandmarket.com').replace(/\/$/, '')
const ITEM_ID = 'official-1793550602297-link'
const ITEM_PATH = `/item/${ITEM_ID}`
const CATEGORY_PATH = '/c/faceless-video-b-roll'
const HOME_TITLE = 'Future-Ready Digital Assets | Royal Grand Market'

async function withPage(run) {
  const browser = await chromium.launch({ headless: true })
  try {
    const page = await browser.newPage()
    await run(page)
  } finally {
    await browser.close()
  }
}

async function headSnap(page) {
  return page.evaluate(() => {
    const canonical = document.querySelector('link[rel="canonical"]')?.href || ''
    const scripts = [...document.querySelectorAll('script[type="application/ld+json"]')].map((n) => n.textContent || '')
    const types = []
    for (const text of scripts) {
      try {
        const data = JSON.parse(text)
        const walk = (node) => {
          if (!node || typeof node !== 'object') return
          if (node['@type']) types.push(node['@type'])
          if (Array.isArray(node['@graph'])) node['@graph'].forEach(walk)
        }
        walk(data)
      } catch {
        if (/Product/.test(text)) types.push('Product')
        if (/CollectionPage/.test(text)) types.push('CollectionPage')
      }
    }
    const h1 = document.querySelector('.detail-body h1')?.textContent?.trim() || ''
    return { title: document.title, canonical, types, h1 }
  })
}

test('product page keeps product title, canonical, and Product JSON-LD after React boot', async () => {
  await withPage(async (page) => {
    await page.goto(`${BASE}${ITEM_PATH}`, { waitUntil: 'domcontentloaded', timeout: 60_000 })
    await page.waitForFunction(
      (home) => document.title && !document.title.startsWith(home) && document.title.length > 8,
      HOME_TITLE,
      { timeout: 45_000 },
    )
    // Let React effects settle (old bug overwrote head after mount).
    await page.waitForTimeout(2000)
    const snap = await headSnap(page)

    assert.ok(!snap.title.startsWith(HOME_TITLE), `title became home: ${snap.title}`)
    assert.ok(snap.title.length > 8, 'document.title should be a product title')
    assert.ok(snap.canonical.endsWith(ITEM_PATH), `canonical=${snap.canonical}`)
    assert.ok(snap.types.includes('Product'), 'Product JSON-LD missing after boot')
    if (snap.h1) {
      assert.equal(/\| Royal Grand Market\s*$/i.test(snap.h1), false, `h1 still has brand suffix: ${snap.h1}`)
    }
  })
})

test('category page keeps category title, canonical, and Collection JSON-LD after React boot', async () => {
  await withPage(async (page) => {
    await page.goto(`${BASE}${CATEGORY_PATH}`, { waitUntil: 'domcontentloaded', timeout: 60_000 })
    await page.waitForFunction(
      (home) => document.title && !document.title.startsWith(home) && /Faceless|B-Roll|Video/i.test(document.title),
      HOME_TITLE,
      { timeout: 45_000 },
    )
    await page.waitForTimeout(2000)
    const snap = await headSnap(page)

    assert.ok(!snap.title.startsWith(HOME_TITLE), `title became home: ${snap.title}`)
    assert.match(snap.title, /Faceless|B-Roll|Video/i)
    assert.ok(snap.canonical.endsWith(CATEGORY_PATH), `canonical=${snap.canonical}`)
    assert.ok(snap.types.includes('CollectionPage'), 'CollectionPage JSON-LD missing after boot')
  })
})

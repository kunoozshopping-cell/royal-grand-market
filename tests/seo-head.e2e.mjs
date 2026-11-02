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

async function withPage(run) {
  const browser = await chromium.launch({ headless: true })
  try {
    const page = await browser.newPage()
    await run(page)
  } finally {
    await browser.close()
  }
}

test('product page keeps product title, canonical, and Product JSON-LD after React boot', async () => {
  await withPage(async (page) => {
    await page.goto(`${BASE}${ITEM_PATH}`, { waitUntil: 'networkidle', timeout: 60_000 })
    await page.waitForSelector('.detail-body h1, .seo-fallback h1, h1', { timeout: 45_000 })
    // Give React effects a beat after paint.
    await page.waitForTimeout(1500)

    const snap = await page.evaluate(() => {
      const canonical = document.querySelector('link[rel="canonical"]')?.href || ''
      const scripts = [...document.querySelectorAll('script[type="application/ld+json"]')].map((n) => n.textContent || '')
      const hasProduct = scripts.some((text) => {
        try {
          const data = JSON.parse(text)
          const types = []
          const walk = (node) => {
            if (!node || typeof node !== 'object') return
            if (node['@type']) types.push(node['@type'])
            if (Array.isArray(node['@graph'])) node['@graph'].forEach(walk)
          }
          walk(data)
          return types.includes('Product')
        } catch {
          return /"@type"\s*:\s*"Product"/.test(text)
        }
      })
      const h1 = document.querySelector('.detail-body h1')?.textContent?.trim() || ''
      return { title: document.title, canonical, hasProduct, h1 }
    })

    assert.ok(!/^Royal Grand Market \(RGM\)/.test(snap.title), `title became home: ${snap.title}`)
    assert.ok(snap.title.length > 8, 'document.title should be a product title')
    assert.ok(snap.canonical.endsWith(ITEM_PATH), `canonical=${snap.canonical}`)
    assert.equal(snap.hasProduct, true, 'Product JSON-LD missing after boot')
    if (snap.h1) {
      assert.equal(/\| Royal Grand Market\s*$/i.test(snap.h1), false, `h1 still has brand suffix: ${snap.h1}`)
    }
  })
})

test('category page keeps category title, canonical, and Collection JSON-LD after React boot', async () => {
  await withPage(async (page) => {
    await page.goto(`${BASE}${CATEGORY_PATH}`, { waitUntil: 'networkidle', timeout: 60_000 })
    await page.waitForSelector('h1, .page-title', { timeout: 45_000 })
    await page.waitForTimeout(1500)

    const snap = await page.evaluate(() => {
      const canonical = document.querySelector('link[rel="canonical"]')?.href || ''
      const scripts = [...document.querySelectorAll('script[type="application/ld+json"]')].map((n) => n.textContent || '')
      const hasCollection = scripts.some((text) => /CollectionPage/.test(text))
      return { title: document.title, canonical, hasCollection }
    })

    assert.ok(!/^Royal Grand Market \(RGM\) — Free Templates/.test(snap.title), `title became home: ${snap.title}`)
    assert.match(snap.title, /Faceless|B-Roll|Video/i)
    assert.ok(snap.canonical.endsWith(CATEGORY_PATH), `canonical=${snap.canonical}`)
    assert.equal(snap.hasCollection, true, 'CollectionPage JSON-LD missing after boot')
  })
})

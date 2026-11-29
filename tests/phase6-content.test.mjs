import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import test from 'node:test'
import { CATEGORIES } from '../seo/categories.mjs'
import { CATEGORY_FAQS } from '../seo/categoryText.mjs'
import { categoryHead, productDescriptionText, productHead } from '../seo/head.mjs'
import { isIndexableListing } from '../seo/listingQuality.mjs'

const root = resolve(import.meta.dirname, '..')

test('every category has 3–4 FAQs', () => {
  for (const cat of CATEGORIES) {
    const faqs = CATEGORY_FAQS[cat.slug]
    assert.ok(faqs, `missing FAQs for ${cat.slug}`)
    assert.ok(faqs.length >= 3 && faqs.length <= 4, `${cat.slug} FAQ count ${faqs.length}`)
    assert.ok(faqs.every((row) => row.q && row.a))
  }
})

test('categoryHead includes CollectionPage, ItemList, and FAQPage', () => {
  const cat = CATEGORIES[0]
  const head = categoryHead(cat, [{ id: 'x1', title: 'Sheet', images: [] }])
  assert.match(head, /CollectionPage/)
  assert.match(head, /ItemList/)
  assert.match(head, /FAQPage/)
  assert.match(head, /Are these planners printable PDFs/)
})

test('thin seller listings are noindex and not indexable', () => {
  const thin = {
    id: 'sale-1',
    title: 'Hi',
    seller: 'Acme Shop',
    description: 'Short',
    images: ['https://example.com/a.jpg'],
  }
  assert.equal(isIndexableListing(thin), false)
  const head = productHead({
    ...thin,
    title: 'Short title ok',
    description: 'Still too short for the quality gate.',
    category: 'Planners & trackers',
    categorySlug: 'planners-trackers',
    price: 0,
    free: true,
    createdAt: new Date().toISOString(),
  })
  assert.match(head, /noindex/)
})

test('rich seller listings and RGM Official stay indexable', () => {
  const rich = {
    id: 'sale-2',
    title: 'Weekly Planner Pack',
    seller: 'Acme Shop',
    description: 'A printable weekly planner with habit rows and notes for real desks at home.',
    images: ['https://a.com/1.jpg', 'https://a.com/2.jpg', 'https://a.com/3.jpg'],
  }
  assert.equal(isIndexableListing(rich), true)
  assert.equal(
    isIndexableListing({
      id: 'off-1',
      title: 'X',
      seller: 'RGM Official',
      description: '',
      images: [],
    }),
    true,
  )
})

test('meta description truncates cleanly under 156 chars', () => {
  const text = productDescriptionText({
    title: 'Pack',
    category: 'Planners & trackers',
    seller: 'RGM Official',
    free: true,
    price: 0,
    description:
      'This is a long product description written so that the meta builder must truncate at a word boundary instead of cutting mid-word while still ending near the usual search snippet length for product pages on Royal Grand Market.',
  })
  assert.ok(text.length <= 155, `length ${text.length}`)
  assert.ok(!/\s\w{15,}$/.test(text.replace(/…$/, '')), 'should not end mid-word after a long token cut')
})

test('llms.txt and sitemap-pages.xml are static public files', () => {
  const llms = readFileSync(resolve(root, 'public/llms.txt'), 'utf8')
  assert.match(llms, /Royal Grand Market/)
  assert.match(llms, /Digital Downloads/)
  const pages = readFileSync(resolve(root, 'public/sitemap-pages.xml'), 'utf8')
  assert.match(pages, /\/about/)
  assert.match(pages, /\/sell/)
})

test('Organization JSON-LD uses Digital Downloads brand + empty sameAs', () => {
  const html = readFileSync(resolve(root, 'index.html'), 'utf8')
  assert.match(html, /Royal Grand Market - Digital Downloads/)
  assert.match(html, /"sameAs"\s*:\s*\[\s*\]/)
})

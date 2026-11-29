import assert from 'node:assert/strict'
import { existsSync } from 'node:fs'
import { resolve } from 'node:path'
import test from 'node:test'
import { categoryBody, productBody } from '../seo/body.mjs'
import { CATEGORIES } from '../seo/categories.mjs'
import { CATEGORY_INTROS, categoryIntro, wordCount } from '../seo/categoryText.mjs'
import { categoryTitleText } from '../seo/head.mjs'

const root = resolve(import.meta.dirname, '..')

test('static public/sitemap.xml is removed', () => {
  assert.equal(existsSync(resolve(root, 'public/sitemap.xml')), false)
})

test('every category intro is 150–250 English words', () => {
  for (const cat of CATEGORIES) {
    const text = categoryIntro(cat.slug)
    assert.ok(text, `missing intro for ${cat.slug}`)
    const n = wordCount(text)
    assert.ok(n >= 150 && n <= 250, `${cat.slug} word count ${n}`)
    assert.equal(CATEGORY_INTROS[cat.slug], text)
  }
})

test('categoryBody includes one h1, long intro, FAQs, and product links', () => {
  const cat = CATEGORIES[0]
  const body = categoryBody(cat, [
    { id: 'a1', title: 'Budget Planner', price: 0, free: true },
    { id: 'a2', title: 'Habit Tracker', price: 3, free: false },
  ])
  assert.equal((body.match(/<h1[\s>]/g) || []).length, 1)
  assert.match(body, /<h1>Planners &amp; trackers<\/h1>/)
  assert.ok(body.includes('Printable planners and trackers'))
  assert.match(body, /Frequently asked questions/)
  assert.match(body, /Are these planners printable PDFs/)
  assert.match(body, /href="\/item\/a1"/)
  assert.match(body, /href="\/item\/a2"/)
})

test('category titles stay within 60 chars', () => {
  for (const cat of CATEGORIES) {
    const title = categoryTitleText(cat)
    assert.ok(title.length <= 60, `${cat.slug} title length ${title.length}`)
  }
})

test('productBody What you get uses only known fields + related links', () => {
  const body = productBody(
    {
      id: 'p1',
      title: 'Planner Pack',
      category: 'Planners & trackers',
      categorySlug: 'planners-trackers',
      description: 'A clean weekly planner.',
      price: 0,
      free: true,
      formats: ['PDF'],
      pages: 12,
      pageSize: 'A4',
      tags: [],
      images: [],
    },
    [
      { id: 'r1', title: 'Related One', price: 0, free: true },
      { id: 'r2', title: 'Related Two', price: 2, free: false },
      { id: 'r3', title: 'Related Three', price: 0, free: true },
      { id: 'r4', title: 'Related Four', price: 0, free: true },
    ],
  )
  assert.equal((body.match(/<h1[\s>]/g) || []).length, 1)
  assert.match(body, /<h1>Planner Pack<\/h1>/)
  assert.match(body, /What you get/)
  assert.match(body, /Format: PDF/)
  assert.match(body, /Page size: A4/)
  assert.match(body, /Pages: 12/)
  assert.match(body, /<li>Free<\/li>/)
  assert.match(body, /Instant download/)
  assert.match(body, /Related in Planners/)
  assert.match(body, /href="\/item\/r1"/)
  assert.match(body, /href="\/item\/r3"/)
  assert.equal(body.includes('/item/r4'), false)
})

test('productBody includes longDescription and useCases when present', () => {
  const body = productBody({
    id: 'p2',
    title: 'Habit Sheet',
    category: 'Planners & trackers',
    categorySlug: 'planners-trackers',
    description: 'Short blurb.',
    longDescription: 'A longer note about weekly habit tracking for real desks.',
    useCases: ['Print one week at a time', 'Mark habits with a pen'],
    price: 0,
    free: true,
    formats: ['PDF'],
    tags: [],
    images: [],
  })
  assert.match(body, /Short blurb/)
  assert.match(body, /longer note about weekly habit/)
  assert.match(body, /How to use/)
  assert.match(body, /Print one week at a time/)
})

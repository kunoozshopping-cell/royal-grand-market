import assert from 'node:assert/strict'
import test from 'node:test'
import { normalizeMarket } from '../seo/categories.mjs'
import { publicListings, twinTarget } from '../seo/data.mjs'
import { productHead, productTitleText } from '../seo/head.mjs'
import { cleanTitle, esc, seoText, slugify } from '../seo/text.mjs'

test('cleanTitle strips trailing brand', () => {
  assert.equal(cleanTitle('Daily Planner | Royal Grand Market'), 'Daily Planner')
  assert.equal(cleanTitle('Clip Pack - RGM'), 'Clip Pack')
  assert.equal(cleanTitle('  Budget  PDF  '), 'Budget PDF')
})

test('seoText removes URLs and respects length', () => {
  const text = seoText('Nice file https://drive.google.com/x and more words here for length testing purpose of meta', 40)
  assert.equal(text.includes('http'), false)
  assert.ok(text.length <= 41)
})

test('slugify is lowercase ascii', () => {
  assert.equal(slugify('Free Faceless B-Roll!!!'), 'free-faceless-b-roll')
})

test('title length rule keeps product title first', () => {
  const long = 'A'.repeat(80)
  const title = productTitleText({ title: long, free: true, price: 0 })
  assert.ok(title.startsWith('A'))
  assert.ok(title.length <= 60)
  assert.match(title, /… \| RGM$/)
})

test('skips Free download suffix when title already has free', () => {
  const title = productTitleText({
    title: 'Free Complete Monthly Budget Planner',
    free: true,
    price: 0,
  })
  assert.equal(title.includes(' — Free download'), false)
  assert.match(title, /^Free Complete Monthly Budget Planner \| RGM$/)
})

test('long title cuts at separator before word boundary', () => {
  const title = productTitleText({
    title: 'Beautiful Faceless Cyberpunk Neon Loop Pack | 4K Vertical B-Roll Asset for Shorts',
    free: false,
    price: 9,
  })
  assert.ok(title.length <= 60)
  assert.equal(title.includes('4K Vertical B-Roll Asset for Shorts'), false)
  assert.match(title, /Beautiful Faceless Cyberpunk Neon Loop Pack/)
  assert.match(title, /\| RGM$/)
})

test('trims dangling separator before Free download suffix', () => {
  const title = productTitleText({
    title: 'Futuristic Hypercar Wheel & Rim Spin Loop | Vertical Automotive Motion Background',
    free: true,
    price: 0,
  })
  assert.equal(title.includes('| —'), false)
  assert.ok(title.length <= 60)
  assert.match(title, /\| RGM$/)
  assert.equal(title.includes('Vertical Automotive Motion Background'), false)
})

test('does not cut inside 9:16 ratio', () => {
  const title = productTitleText({
    title: 'Magical Floating Island Loop | 9:16 Vertical Fantasy Animated Video Asset',
    free: true,
    price: 0,
  })
  assert.ok(title.length <= 60)
  assert.match(title, /Magical Floating Island Loop/)
  assert.equal(title.includes('9 —'), false)
  assert.equal(title.includes('9:16'), false)
  assert.match(title, /\| RGM$/)
})

test('escapes HTML specials', () => {
  assert.equal(esc(`<b>&"'`), '&lt;b&gt;&amp;&quot;&#39;')
  const head = productHead({
    id: 'x1',
    title: 'A <script> title',
    seller: 'RGM Official',
    price: 0,
    free: true,
    category: 'Graphics & SVGs',
    categorySlug: 'graphics-svgs',
    subcategory: '',
    tags: ['a'],
    description: 'Hello & welcome',
    images: ['https://cdn.example/a.jpg'],
    demoUrl: '',
    isVideo: false,
    createdAt: '2026-01-01T00:00:00.000Z',
    updatedAt: '2026-01-01T00:00:00.000Z',
  })
  assert.equal(head.includes('<script> title'), false)
  assert.ok(head.includes('\\u003c') || head.includes('&lt;'))
})

test('publicListings shelf rules', () => {
  const desk = {
    'rgm-official-assets': { payload: [], updatedAt: '2026-01-01T00:00:00.000Z' },
    'rgm-seller-listings': {
      payload: [
        {
          id: 'ok-1',
          title: 'Visible',
          seller: 'Good Shop',
          price: 5,
          category: 'Planners & trackers',
          tags: [],
          thumbs: ['https://cdn.example/a.jpg'],
          description: 'Nice',
          fileUrl: 'https://cdn.example/file.zip',
        },
        {
          id: 'hidden-1',
          title: 'Hidden',
          seller: 'Good Shop',
          price: 1,
          category: 'Planners & trackers',
          tags: [],
          thumbs: ['https://cdn.example/a.jpg'],
          description: 'Nice',
          fileUrl: 'https://cdn.example/file.zip',
        },
        {
          id: 'held-1',
          title: 'Held',
          seller: 'Held Shop',
          price: 1,
          category: 'Planners & trackers',
          tags: [],
          thumbs: ['https://cdn.example/a.jpg'],
          description: 'Nice',
          fileUrl: 'https://cdn.example/file.zip',
        },
        {
          id: 'blocked-1',
          title: 'Blocked',
          seller: 'Bad Shop',
          price: 1,
          category: 'Planners & trackers',
          tags: [],
          thumbs: ['https://cdn.example/a.jpg'],
          description: 'Nice',
          fileUrl: 'https://cdn.example/file.zip',
        },
        {
          id: 'unapproved-1',
          title: 'Pending',
          seller: 'Pending Shop',
          price: 1,
          category: 'Planners & trackers',
          tags: [],
          thumbs: ['https://cdn.example/a.jpg'],
          description: 'Nice',
          fileUrl: 'https://cdn.example/file.zip',
        },
        {
          id: 'copy-1',
          title: 'Copy',
          seller: 'Good Shop',
          price: 1,
          category: 'Planners & trackers',
          tags: [],
          thumbs: ['https://cdn.example/a.jpg'],
          description: 'Nice',
          fileUrl: 'https://cdn.example/file.zip',
        },
        {
          id: 'ok-1',
          title: 'Duplicate id',
          seller: 'Good Shop',
          price: 9,
          category: 'Planners & trackers',
          tags: [],
          thumbs: ['https://cdn.example/a.jpg'],
          description: 'Nice',
          fileUrl: 'https://cdn.example/file.zip',
        },
      ],
      updatedAt: '2026-01-02T00:00:00.000Z',
    },
    'rgm-shops': {
      payload: [
        { name: 'Good Shop', status: 'approved' },
        { name: 'Bad Shop', status: 'blocked' },
        { name: 'Pending Shop', status: 'pending' },
        { name: 'Held Shop', status: 'approved' },
      ],
      updatedAt: '',
    },
    'rgm-catalog': {
      payload: {
        'hidden-1': { hidden: true, price: null },
        'ok-1': { hidden: false, price: 2 },
      },
      updatedAt: '',
    },
    'rgm-seller-holds': { payload: ['Held Shop'], updatedAt: '' },
    'rgm-copyright': { payload: [{ id: 'copy-1', status: 'copyright' }], updatedAt: '' },
  }

  const { items } = publicListings(desk)
  assert.equal(items.length, 1)
  assert.equal(items[0].id, 'ok-1')
  assert.equal(items[0].price, 2)
  assert.equal(normalizeMarket('Faceless video'), 'Faceless video & B-roll')
})

test('same title listed twice: first copy stays, second redirects to it', () => {
  const row = (id, fileUrl = 'https://cdn.example/official/1/planner.pdf') => ({
    id,
    title: 'Luxury Budget Planner Template - Editable Printable Finance',
    seller: 'RGM Official',
    price: 0,
    category: 'Planners & trackers',
    thumbs: ['https://cdn.example/p.jpg'],
    description: 'Planner',
    fileUrl,
  })
  const desk = {
    'rgm-official-assets': { payload: [], updatedAt: '' },
    'rgm-seller-listings': {
      payload: [
        row('official-1793971930066-link'),
        // Same title, new Canva/Drive URL = twin
        row('official-1793974056508-0-534614', 'https://www.canva.com/design/DAG123/view'),
        { ...row('official-1793974056999-other', 'https://cdn.example/other.pdf'), title: 'Other Product Pack' },
      ],
      updatedAt: '2026-11-06T00:00:00.000Z',
    },
    'rgm-shops': { payload: [], updatedAt: '' },
    'rgm-catalog': { payload: {}, updatedAt: '' },
    'rgm-seller-holds': { payload: [], updatedAt: '' },
    'rgm-copyright': { payload: [], updatedAt: '' },
  }
  const { items, twins } = publicListings(desk)
  const ids = items.map((item) => item.id).sort()
  assert.deepEqual(ids, ['official-1793971930066-link', 'official-1793974056999-other'])
  assert.equal(twinTarget(twins, items, 'official-1793974056508-0-534614'), 'official-1793971930066-link')
  assert.equal(twinTarget(twins, items, 'official-1793971930066-link'), '')
  assert.equal(twinTarget(twins, items, '../x'), '')
})

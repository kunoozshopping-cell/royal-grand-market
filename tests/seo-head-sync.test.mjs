/**
 * Unit tests for URL-driven document head sync (src/seo.ts).
 * Simulates the React boot race: product head must survive a later
 * "home" sync attempt while the path is still /item/<id>.
 */
import assert from 'node:assert/strict'
import test from 'node:test'
import { parseHTML } from 'linkedom'

const { document, window } = parseHTML(`<!doctype html>
<html>
  <head>
    <title>Server Product Title — Free download | Royal Grand Market</title>
    <meta name="description" content="Server product description." />
    <link rel="canonical" href="https://royalgrandmarket.com/item/official-1793550602297-link" />
    <script type="application/ld+json" id="rgm-page-jsonld">{"@type":"Product","name":"Server Product"}</script>
  </head>
  <body></body>
</html>`)

globalThis.document = document
globalThis.window = window
Object.defineProperty(window, 'location', {
  value: { pathname: '/item/official-1793550602297-link', href: 'https://royalgrandmarket.com/item/official-1793550602297-link' },
  writable: true,
  configurable: true,
})

const { syncDocumentHead, cleanTitle, listingTitle } = await import('../src/seo.ts')

const sample = {
  id: 'official-1793550602297-link',
  title: 'Magical Floating Island Loop | 9:16 Vertical Fantasy | Royal Grand Market',
  price: 0,
  seller: 'RGM Official',
  market: 'Faceless video & B-roll',
  blurb: 'Vertical fantasy loop for Shorts.',
  image: 'https://royalgrandmarket.com/og-default.png',
}

function canonicalHref() {
  return document.querySelector('link[rel="canonical"]')?.getAttribute('href') || ''
}

function jsonLdText() {
  return document.getElementById('rgm-page-jsonld')?.textContent || ''
}

test('cleanTitle drops trailing brand for product H1', () => {
  assert.equal(cleanTitle(sample.title), 'Magical Floating Island Loop | 9:16 Vertical Fantasy')
})

test('/item/<id> with listing applies product head', () => {
  window.location.pathname = `/item/${sample.id}`
  syncDocumentHead({ pathname: window.location.pathname, listing: sample })
  const title = listingTitle(sample)
  assert.ok(document.title.startsWith('Magical Floating Island Loop'))
  assert.equal(document.title, title)
  assert.ok(canonicalHref().endsWith(`/item/${sample.id}`))
  assert.match(jsonLdText(), /"@type":"Product"/)
})

test('/item/<id> without listing leaves server head untouched', () => {
  window.location.pathname = `/item/${sample.id}`
  document.title = 'SERVER KEEP ME'
  document.querySelector('link[rel="canonical"]').setAttribute('href', `https://royalgrandmarket.com/item/${sample.id}`)
  const node = document.getElementById('rgm-page-jsonld')
  node.textContent = JSON.stringify({ '@type': 'Product', name: 'SERVER KEEP ME' })

  syncDocumentHead({ pathname: window.location.pathname, listing: null })

  assert.equal(document.title, 'SERVER KEEP ME')
  assert.ok(canonicalHref().endsWith(`/item/${sample.id}`))
  assert.match(jsonLdText(), /SERVER KEEP ME/)
})

test('home sync while still on /item/ must not overwrite product head', () => {
  window.location.pathname = `/item/${sample.id}`
  syncDocumentHead({ pathname: window.location.pathname, listing: sample })
  const beforeTitle = document.title
  const beforeCanon = canonicalHref()
  const beforeLd = jsonLdText()

  // Simulates the old parent/cleanup bug: apply home while URL is still product.
  syncDocumentHead({ pathname: window.location.pathname, listing: null, categoryMarket: null })

  assert.equal(document.title, beforeTitle)
  assert.equal(canonicalHref(), beforeCanon)
  assert.equal(jsonLdText(), beforeLd)
  assert.match(jsonLdText(), /"@type":"Product"/)
})

test('explicit setJsonLd(null) path never strips JSON-LD on /item/', () => {
  window.location.pathname = `/item/${sample.id}`
  syncDocumentHead({ pathname: window.location.pathname, listing: sample })
  // Home head would call setJsonLd(null) — but syncDocumentHead must refuse on /item/.
  syncDocumentHead({ pathname: '/', listing: null })
  // After navigating to home pathname, home head is allowed:
  assert.match(document.title, /Future-Ready Digital Assets \| Royal Grand Market/)
  assert.ok(canonicalHref().endsWith('/') || canonicalHref().endsWith('royalgrandmarket.com/'))

  // Restore product path + head, then prove null listing on /item/ keeps JSON-LD
  window.location.pathname = `/item/${sample.id}`
  syncDocumentHead({ pathname: window.location.pathname, listing: sample })
  assert.match(jsonLdText(), /"@type":"Product"/)
  syncDocumentHead({ pathname: window.location.pathname, listing: null })
  assert.ok(document.getElementById('rgm-page-jsonld'), 'JSON-LD node must remain on /item/')
  assert.match(jsonLdText(), /"@type":"Product"/)
})

test('/c/faceless-video-b-roll applies category head and keeps Collection JSON-LD', () => {
  window.location.pathname = '/c/faceless-video-b-roll'
  syncDocumentHead({ pathname: window.location.pathname, categoryMarket: 'Faceless video & B-roll' })
  assert.match(document.title, /Faceless Video & B-Roll/i)
  assert.ok(canonicalHref().endsWith('/c/faceless-video-b-roll'))
  assert.match(jsonLdText(), /CollectionPage/)

  // Home attempt while still on /c/ must not wipe
  syncDocumentHead({ pathname: window.location.pathname, listing: null, categoryMarket: null })
  assert.match(document.title, /Faceless Video & B-Roll/i)
  assert.ok(document.getElementById('rgm-page-jsonld'))
})

test('/ only then applies home head', () => {
  window.location.pathname = '/'
  syncDocumentHead({ pathname: '/' })
  assert.match(document.title, /Future-Ready Digital Assets \| Royal Grand Market/)
  assert.ok(canonicalHref() === 'https://royalgrandmarket.com/' || canonicalHref().endsWith('royalgrandmarket.com/'))
})

function graphTypes() {
  const data = JSON.parse(jsonLdText() || '{}')
  return (data['@graph'] || [data]).map((row) => row['@type'])
}

test('direct open: server @graph for the same product (Product + Breadcrumb + Video) is kept', () => {
  const id = 'official-1792958583123-link'
  window.location.pathname = `/item/${id}`
  let node = document.getElementById('rgm-page-jsonld')
  if (!node) {
    node = document.createElement('script')
    node.setAttribute('type', 'application/ld+json')
    node.id = 'rgm-page-jsonld'
    document.head.appendChild(node)
  }
  node.textContent = JSON.stringify({
    '@context': 'https://schema.org',
    '@graph': [
      { '@type': 'Product', sku: id, name: 'Mystical Crystal Portal Loop' },
      { '@type': 'BreadcrumbList', itemListElement: [] },
      { '@type': 'VideoObject', name: 'SERVER VIDEO' },
    ],
  })
  syncDocumentHead({
    pathname: window.location.pathname,
    listing: { ...sample, id, title: 'Mystical Crystal Portal Loop | 9:16 Vertical', previewVideo: 'https://cdn.example/demo.mp4' },
  })
  assert.deepEqual(graphTypes(), ['Product', 'BreadcrumbList', 'VideoObject'])
  assert.match(jsonLdText(), /SERVER VIDEO/)
  assert.ok(canonicalHref().endsWith(`/item/${id}`))
})

test('in-app navigation to another faceless product builds Product + Breadcrumb + Video', () => {
  const id = 'official-1793208296205-link'
  window.location.pathname = `/item/${id}`
  syncDocumentHead({
    pathname: window.location.pathname,
    listing: {
      ...sample,
      id,
      title: 'Futuristic Hypercar Wheel & Rim Spin Loop',
      blurb: 'Spin loop. Secret https://drive.google.com/abc',
      image: 'https://cdn.example/b.jpg',
      previewVideo: 'https://cdn.example/demo2.mp4',
    },
  })
  assert.deepEqual(graphTypes(), ['Product', 'BreadcrumbList', 'VideoObject'])
  const data = JSON.parse(jsonLdText())
  const video = data['@graph'].find((row) => row['@type'] === 'VideoObject')
  assert.equal(video.contentUrl, 'https://cdn.example/demo2.mp4')
  assert.ok(video.uploadDate.startsWith('2026-'))
  assert.equal(data['@graph'][1].itemListElement[1].item, 'https://royalgrandmarket.com/c/faceless-video-b-roll')
  assert.ok(!jsonLdText().includes('drive.google'), 'deliverable links must never leak')
})

test('non-video product gets Product + Breadcrumb only', () => {
  const id = 'official-1793550602297-link'
  window.location.pathname = `/item/${id}`
  syncDocumentHead({
    pathname: window.location.pathname,
    listing: { ...sample, id, title: 'Free Complete Monthly & Annual Budget Planner', market: 'Planners & trackers', previewVideo: 'https://cdn.example/p.mp4' },
  })
  assert.deepEqual(graphTypes(), ['Product', 'BreadcrumbList'])
})

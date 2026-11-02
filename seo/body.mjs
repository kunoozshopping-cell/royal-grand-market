import { CATEGORIES } from './categories.mjs'
import { ORIGIN } from './config.mjs'
import { esc } from './text.mjs'

function priceLabel(item) {
  return item.free || Number(item.price) === 0 ? 'Free' : `$${Number(item.price).toFixed(2)}`
}

function itemLink(item) {
  return `<li><a href="/item/${esc(item.id)}">${esc(item.title)}</a> · ${esc(priceLabel(item))}</li>`
}

export function productBody(item, related = []) {
  const image = item.images?.[0] || ''
  const relatedHtml = related.length
    ? `<section>
  <h2>More like this</h2>
  <ul>
    ${related.map((row) => itemLink(row)).join('\n    ')}
  </ul>
</section>`
    : ''

  return `<main class="seo-fallback">
  <nav aria-label="Breadcrumb">
    <a href="/">Home</a> ›
    <a href="/c/${esc(item.categorySlug)}">${esc(item.category)}</a> ›
    <span>${esc(item.title)}</span>
  </nav>
  <h1>${esc(item.title)}</h1>
  ${
    image
      ? `<img src="${esc(image)}" alt="${esc(item.title)}" width="1200" height="900" loading="eager" />`
      : ''
  }
  <p class="seo-price">${esc(priceLabel(item))}</p>
  <p>${esc(item.description || `${item.title} on Royal Grand Market.`)}</p>
  <p>Category: <a href="/c/${esc(item.categorySlug)}">${esc(item.category)}</a>${
    item.subcategory ? ` · ${esc(item.subcategory)}` : ''
  }</p>
  ${
    item.tags?.length
      ? `<ul class="seo-tags">${item.tags.map((tag) => `<li>${esc(tag)}</li>`).join('')}</ul>`
      : ''
  }
  ${relatedHtml}
  <p><a href="/c/${esc(item.categorySlug)}">Browse more in ${esc(item.category)}</a></p>
</main>`
}

export function productMissingBody() {
  return `<main class="seo-fallback">
  <h1>This file is no longer available</h1>
  <p>The listing may be hidden, removed, or not public yet.</p>
  <p><a href="/">Back to Royal Grand Market</a> · <a href="/c/faceless-video-b-roll">Faceless video</a> · <a href="/c/planners-trackers">Planners</a></p>
</main>`
}

export function categoryBody(cat, items) {
  return `<main class="seo-fallback">
  <nav aria-label="Breadcrumb"><a href="/">Home</a> › <span>${esc(cat.h1)}</span></nav>
  <h1>${esc(cat.h1)}</h1>
  <p>${esc(cat.intro)}</p>
  <ul>
    ${items.map((item) => itemLink(item)).join('\n    ') || '<li>No public files in this category yet.</li>'}
  </ul>
</main>`
}

export function shopBody(shop, items) {
  return `<main class="seo-fallback">
  <nav aria-label="Breadcrumb"><a href="/">Home</a> › <span>${esc(shop.name)}</span></nav>
  <h1>${esc(shop.name)}</h1>
  <p>Digital downloads from ${esc(shop.name)} on Royal Grand Market.</p>
  <ul>
    ${items.map((item) => itemLink(item)).join('\n    ') || '<li>No public files in this shop yet.</li>'}
  </ul>
</main>`
}

export function homeBody(items) {
  const newest = items.slice(0, 24)
  return `<main class="seo-fallback">
  <h1>Royal Grand Market</h1>
  <p>Free and paid digital templates, faceless videos, and downloads from RGM Official and approved sellers.</p>
  <h2>Shop by category</h2>
  <ul>
    ${CATEGORIES.map((cat) => `<li><a href="/c/${esc(cat.slug)}">${esc(cat.h1)}</a></li>`).join('\n    ')}
  </ul>
  <h2>Newest files</h2>
  <ul>
    ${newest.map((item) => itemLink(item)).join('\n    ') || '<li>Listings will appear here when published.</li>'}
  </ul>
</main>`
}

export { ORIGIN }

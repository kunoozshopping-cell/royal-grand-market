import { CATEGORIES } from './categories.mjs'
import { categoryFaqs, categoryIntro } from './categoryText.mjs'
import { ORIGIN } from './config.mjs'
import { detailSizes, detailSrcSet, resizedMediaUrl } from './mediaUrl.mjs'
import { DRAFT_BANNER, FOOTER_LINKS } from './trustPages.mjs'
import { esc } from './text.mjs'

export function siteFooterHtml() {
  const links = FOOTER_LINKS.map((row) => `<a href="${esc(row.href)}">${esc(row.label)}</a>`).join(' · ')
  return `<footer class="site-footer seo-footer">
  <p><a href="/">${esc('Royal Grand Market')}</a></p>
  <nav aria-label="Site">${links}</nav>
  <p class="footer-note">${esc(DRAFT_BANNER)}</p>
</footer>`
}

function priceLabel(item) {
  return item.free || Number(item.price) === 0 ? 'Free' : `$${Number(item.price).toFixed(2)}`
}

function itemLink(item) {
  return `<li><a href="/item/${esc(item.id)}">${esc(item.title)}</a> · ${esc(priceLabel(item))}</li>`
}

function whatYouGet(item) {
  const lines = []
  const formats = Array.isArray(item.formats) ? item.formats.filter(Boolean) : []
  const includes = Array.isArray(item.includes) ? item.includes.filter(Boolean) : []
  if (formats.length) lines.push(`<li>Format: ${esc(formats.join(', '))}</li>`)
  if (item.pageSize) lines.push(`<li>Page size: ${esc(item.pageSize)}</li>`)
  if (typeof item.pages === 'number' && item.pages > 0) {
    lines.push(`<li>Pages: ${esc(String(item.pages))}</li>`)
  }
  for (const row of includes) lines.push(`<li>${esc(row)}</li>`)
  lines.push(`<li>${esc(priceLabel(item))}</li>`)
  if (item.delivery === 'custom') {
    lines.push(`<li>Custom delivery${item.deliveryDays ? `: ${esc(item.deliveryDays)}` : ''}</li>`)
  } else {
    lines.push('<li>Instant download</li>')
  }
  if (!lines.length) return ''
  return `<section>
  <h2>What you get</h2>
  <ul>
    ${lines.join('\n    ')}
  </ul>
</section>`
}

function useCasesBlock(item) {
  const cases = Array.isArray(item.useCases)
    ? item.useCases.map((row) => String(row || '').trim()).filter(Boolean)
    : String(item.useCases || '')
        .split(/\n+/)
        .map((row) => row.trim())
        .filter(Boolean)
  if (!cases.length) return ''
  return `<section>
  <h2>How to use</h2>
  <ul>
    ${cases.map((row) => `<li>${esc(row)}</li>`).join('\n    ')}
  </ul>
</section>`
}

function relatedBlock(item, related = []) {
  const relatedThree = related.slice(0, 3)
  if (!relatedThree.length) return ''
  return `<section>
  <h2>Related in ${esc(item.category || 'this category')}</h2>
  <ul>
    ${relatedThree.map((row) => itemLink(row)).join('\n    ')}
  </ul>
</section>`
}

export function productBody(item, related = []) {
  const image = item.images?.[0] || ''
  const blurb = String(item.description || '').trim()
  const long = String(item.longDescription || '').trim()
  const descHtml = long
    ? `${blurb ? `<p>${esc(blurb)}</p>` : ''}<p>${esc(long)}</p>`
    : `<p>${esc(blurb || `${item.title} on Royal Grand Market.`)}</p>`

  return `<main class="seo-fallback">
  <nav aria-label="Breadcrumb">
    <a href="/">Home</a> ›
    <a href="/c/${esc(item.categorySlug)}">${esc(item.category)}</a> ›
    <span>${esc(item.title)}</span>
  </nav>
  <h1>${esc(item.title)}</h1>
  ${
    image
      ? `<img src="${esc(resizedMediaUrl(image, { width: 1200, quality: 75 }))}" srcset="${esc(detailSrcSet(image))}" sizes="${esc(detailSizes())}" alt="${esc(item.title)}" width="1200" height="900" loading="eager" fetchpriority="high" decoding="async" />`
      : ''
  }
  <p class="seo-price">${esc(priceLabel(item))}</p>
  ${item.license ? `<p class="license-row">${esc(item.license)} · <a href="/license">License guide</a></p>` : ''}
  ${descHtml}
  ${whatYouGet(item)}
  ${useCasesBlock(item)}
  ${
    item.license
      ? `<section><h2>License note</h2><p>${esc(item.license)}. See the <a href="/license">license guide</a> for plain-language definitions. The text on this listing is what you buy.</p></section>`
      : ''
  }
  ${relatedBlock(item, related)}
  <p>Category: <a href="/c/${esc(item.categorySlug)}">${esc(item.category)}</a>${
    item.subcategory ? ` · ${esc(item.subcategory)}` : ''
  }</p>
  ${
    item.tags?.length
      ? `<ul class="seo-tags">${item.tags.map((tag) => `<li>${esc(tag)}</li>`).join('')}</ul>`
      : ''
  }
  <p><a href="/c/${esc(item.categorySlug)}">Browse more in ${esc(item.category)}</a></p>
</main>
${siteFooterHtml()}`
}

export function productMissingBody() {
  return `<main class="seo-fallback">
  <h1>This file is no longer available</h1>
  <p>The listing may be hidden, removed, or not public yet.</p>
  <p><a href="/">Back to Royal Grand Market</a> · <a href="/c/faceless-video-b-roll">Faceless video</a> · <a href="/c/planners-trackers">Planners</a></p>
</main>
${siteFooterHtml()}`
}

export function notFoundBody() {
  return `<main class="seo-fallback">
  <h1>Page not found</h1>
  <p>This URL is not a live page on Royal Grand Market.</p>
  <p><a href="/">Home</a> · <a href="/c/planners-trackers">Planners</a> · <a href="/c/faceless-video-b-roll">Faceless video</a> · <a href="/c/graphics-svgs">Graphics &amp; SVGs</a></p>
</main>
${siteFooterHtml()}`
}

export function trustBody(page) {
  const paragraphs = (page.sections || [])
    .map((part) => `<p>${esc(part)}</p>`)
    .join('\n  ')
  return `<main class="seo-fallback">
  <nav aria-label="Breadcrumb"><a href="/">Home</a> › <span>${esc(page.h1)}</span></nav>
  <h1>${esc(page.h1)}</h1>
  ${paragraphs}
</main>
${siteFooterHtml()}`
}

export function categoryBody(cat, items) {
  const intro = categoryIntro(cat.slug) || cat.intro || ''
  const paragraphs = intro
    .split(/\n+/)
    .map((part) => part.trim())
    .filter(Boolean)
    .map((part) => `<p>${esc(part)}</p>`)
    .join('\n  ')
  const faqs = categoryFaqs(cat.slug)
  const faqHtml = faqs.length
    ? `<section class="seo-faq">
  <h2>Frequently asked questions</h2>
  ${faqs
    .map(
      (row) => `<h3>${esc(row.q)}</h3>
  <p>${esc(row.a)}</p>`,
    )
    .join('\n  ')}
</section>`
    : ''
  return `<main class="seo-fallback">
  <nav aria-label="Breadcrumb"><a href="/">Home</a> › <span>${esc(cat.h1)}</span></nav>
  <h1>${esc(cat.h1)}</h1>
  ${paragraphs || `<p>${esc(cat.intro || '')}</p>`}
  ${faqHtml}
  <h2>Files in this category</h2>
  <ul>
    ${items.map((item) => itemLink(item)).join('\n    ') || '<li>No public files in this category yet.</li>'}
  </ul>
</main>
${siteFooterHtml()}`
}

export function shopBody(shop, items) {
  return `<main class="seo-fallback">
  <nav aria-label="Breadcrumb"><a href="/">Home</a> › <span>${esc(shop.name)}</span></nav>
  <h1>${esc(shop.name)}</h1>
  <p>Digital downloads from ${esc(shop.name)} on Royal Grand Market.</p>
  <ul>
    ${items.map((item) => itemLink(item)).join('\n    ') || '<li>No public files in this shop yet.</li>'}
  </ul>
</main>
${siteFooterHtml()}`
}

export function homeBody(items) {
  const newest = items.slice(0, 24)
  const planners = items.filter((item) => item.category === 'Planners & trackers').slice(0, 8)
  const faceless = items.filter((item) => item.category === 'Faceless video & B-roll').slice(0, 8)
  const social = items.filter((item) => item.category === 'Social media & templates').slice(0, 8)
  return `<main class="seo-fallback">
  <p>${esc('Royal Grand Market')}</p>
  <h1>${esc('Future-ready digital assets for modern creators')}</h1>
  <p>Free planners, social kits, and faceless B-roll — instant download for creators worldwide. Free files unlock without an account; paid files unlock after checkout.</p>
  <p><a href="/sell">Sell on RGM</a> — limited free seller seats when the offer is live.</p>
  <h2>Shop by category</h2>
  <ul>
    ${CATEGORIES.map((cat) => `<li><a href="/c/${esc(cat.slug)}">${esc(cat.h1)}</a></li>`).join('\n    ')}
  </ul>
  <h2>Free printable planners</h2>
  <ul>
    ${(planners.length ? planners : newest).slice(0, 8).map((item) => itemLink(item)).join('\n    ') || '<li>Listings will appear here when published.</li>'}
  </ul>
  <h2>Faceless 4K vertical B-roll</h2>
  <ul>
    ${(faceless.length ? faceless : newest).slice(0, 8).map((item) => itemLink(item)).join('\n    ') || '<li>Listings will appear here when published.</li>'}
  </ul>
  <h2>Social media templates</h2>
  <ul>
    ${(social.length ? social : newest).slice(0, 8).map((item) => itemLink(item)).join('\n    ') || '<li>Listings will appear here when published.</li>'}
  </ul>
  <h3>Newest files</h3>
  <ul>
    ${newest.map((item) => itemLink(item)).join('\n    ') || '<li>Listings will appear here when published.</li>'}
  </ul>
</main>
${siteFooterHtml()}`
}

export { ORIGIN }

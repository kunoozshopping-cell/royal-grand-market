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

export function freeLibraryHubBody(resources) {
  const rows = (Array.isArray(resources) ? resources : [])
    .map(
      (item) => `<li>
      <a href="/free/${esc(item.slug || item.id)}">${esc(item.title)}</a>
      ${item.category ? ` · ${esc(item.category)}` : ''}
      ${item.format ? ` · ${esc(item.format)}` : ''}
    </li>`,
    )
    .join('\n    ')
  return `<main class="seo-fallback">
  <nav aria-label="Breadcrumb"><a href="/">Home</a> › <span>Free Digital Library</span></nav>
  <h1>Free Digital Library</h1>
  <p>Original free planners, printables, and templates. Sign in on the site to download securely.</p>
  <h2>Published free resources</h2>
  <ul>
    ${rows || '<li>Free resources will appear here when published from the RGM desk.</li>'}
  </ul>
  <p><a href="/">Home</a> · <a href="/c/planners-trackers">Planners</a></p>
</main>
${siteFooterHtml()}`
}

export function freeLibraryCategoryBody(categoryName, categorySlug, resources) {
  const rows = (Array.isArray(resources) ? resources : [])
    .map((item) => `<li><a href="/free/${esc(item.slug || item.id)}">${esc(item.title)}</a></li>`)
    .join('\n    ')
  return `<main class="seo-fallback">
  <nav aria-label="Breadcrumb">
    <a href="/">Home</a> ›
    <a href="/free">Free Digital Library</a> ›
    <span>${esc(categoryName)}</span>
  </nav>
  <h1>${esc(categoryName)}</h1>
  <p>Free ${esc(categoryName.toLowerCase())} on Royal Grand Market.</p>
  <ul>
    ${rows || '<li>No free files in this category yet.</li>'}
  </ul>
  <p><a href="/free">All free resources</a></p>
</main>
${siteFooterHtml()}`
}

export function freeResourceBody(resource, related = []) {
  const image = resource.image
    ? `<img src="${esc(resource.image)}" alt="${esc(resource.title)}" width="1000" height="1500" loading="eager" decoding="async" />`
    : ''
  const relatedHtml = (Array.isArray(related) ? related : [])
    .map((item) => `<li><a href="/free/${esc(item.slug || item.id)}">${esc(item.title)}</a></li>`)
    .join('\n    ')
  return `<main class="seo-fallback">
  <nav aria-label="Breadcrumb">
    <a href="/">Home</a> ›
    <a href="/free">Free Digital Library</a> ›
    <span>${esc(resource.title)}</span>
  </nav>
  <h1>${esc(resource.title)}</h1>
  ${image}
  <p>${esc(resource.description || resource.title)}</p>
  <p>Format: ${esc(resource.format || 'Digital file')}${resource.sizeLabel ? ` · Size: ${esc(resource.sizeLabel)}` : ''}</p>
  <p>License: ${esc(resource.license || 'Personal use only.')}</p>
  <p><a href="/free/${esc(resource.slug || resource.id)}">Open in Free Library to download</a></p>
  ${relatedHtml ? `<h2>Related free resources</h2><ul>${relatedHtml}</ul>` : ''}
  <p><a href="/free">More free resources</a> · <a href="/">Home</a></p>
</main>
${siteFooterHtml()}`
}

export function creatorProfileBody(profile) {
  const handle = String(profile.handle || '').replace(/^@/, '')
  const links = []
  if (profile.website && profile.websiteVerified) {
    links.push(`<p><a href="${esc(profile.website)}" rel="noopener noreferrer nofollow" target="_blank">Visit website</a></p>`)
  }
  const products = (Array.isArray(profile.products) ? profile.products : [])
    .map((item) => `<li><a href="/item/${esc(item.id)}">${esc(item.title)}</a></li>`)
    .join('\n    ')
  const posts = (Array.isArray(profile.posts) ? profile.posts : [])
    .map((item) => `<li>${esc(item.title)}</li>`)
    .join('\n    ')
  return `<main class="seo-fallback">
  <nav aria-label="Breadcrumb"><a href="/">Home</a> › <span>@${esc(handle)}</span></nav>
  <h1>${esc(profile.name || handle)}</h1>
  <p>@${esc(handle)}</p>
  <p>${esc(profile.bio || 'Creator on Royal Grand Market.')}</p>
  ${links.join('\n  ')}
  ${products ? `<h2>Digital products</h2><ul>${products}</ul>` : ''}
  ${posts ? `<h2>Published posts</h2><ul>${posts}</ul>` : ''}
  <p><a href="/">Home</a> · <a href="/free">Free library</a></p>
</main>
${siteFooterHtml()}`
}

export function affiliateHubBody(products) {
  const rows = (Array.isArray(products) ? products : [])
    .map((item) => {
      const bullets = (Array.isArray(item.highlights) ? item.highlights : []).slice(0, 3)
      const bulletHtml = bullets.length
        ? `<ul>${bullets.map((line) => `<li>${esc(line)}</li>`).join('')}</ul>`
        : item.blurb
          ? `<p>${esc(item.blurb)}</p>`
          : ''
      return `<li>
      <a href="/affiliate/${esc(item.id)}">${esc(item.title)}</a>
      ${item.category ? ` · ${esc(item.category)}` : ''}
      ${bulletHtml}
    </li>`
    })
    .join('\n    ')
  return `<main class="seo-fallback">
  <nav aria-label="Breadcrumb"><a href="/">Home</a> › <span>Affiliate</span></nav>
  <h1>Affiliate picks</h1>
  <p>Curated Amazon physical products for kitchen, home, and digital creators. Digital downloads stay on the Buy tab.</p>
  <p><em>As an Amazon Associate I earn from qualifying purchases.</em></p>
  <h2>Recommended products</h2>
  <ul>
    ${rows || '<li>Affiliate picks will appear here when published from the RGM desk.</li>'}
  </ul>
  <p><a href="/">Home</a> · <a href="/c/planners-trackers">Planners</a></p>
  <p><em>As an Amazon Associate I earn from qualifying purchases.</em></p>
</main>
${siteFooterHtml()}`
}

export function affiliateProductBody(product, buyUrl) {
  const image = product.image
    ? `<img src="${esc(product.image)}" alt="${esc(product.title)}" width="800" height="1000" loading="eager" decoding="async" />`
    : ''
  const bullets = (Array.isArray(product.highlights) ? product.highlights : []).slice(0, 3)
  const bulletHtml = bullets.length
    ? `<ul>${bullets.map((line) => `<li>${esc(line)}</li>`).join('')}</ul>`
    : ''
  return `<main class="seo-fallback">
  <nav aria-label="Breadcrumb">
    <a href="/">Home</a> ›
    <a href="/affiliate">Affiliate</a> ›
    <span>${esc(product.title)}</span>
  </nav>
  <h1>${esc(product.title)}</h1>
  ${image}
  <p>${esc(product.blurb || `${product.title} — affiliate pick for the RGM community.`)}</p>
  ${bulletHtml}
  <p>Category: ${esc(product.category || 'Kitchen')}</p>
  <p><a href="${esc(buyUrl)}" rel="nofollow sponsored noopener noreferrer" target="_blank">View on Amazon</a></p>
  <p><em>As an Amazon Associate I earn from qualifying purchases. This is a physical Amazon product — not an RGM digital download.</em></p>
  <p><a href="/affiliate">More Affiliate picks</a> · <a href="/">Home</a></p>
</main>
${siteFooterHtml()}`
}

export { ORIGIN }

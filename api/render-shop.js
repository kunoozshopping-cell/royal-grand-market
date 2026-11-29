import { notFoundBody, shopBody } from '../seo/body.mjs'
import { CACHE_HTML } from '../seo/config.mjs'
import { publicListings, shopsPublic } from '../seo/data.mjs'
import { noIndexHead, shopHead } from '../seo/head.mjs'
import { loadShellAndDesk } from '../seo/loadPage.mjs'
import { inject, sendHtml, sendServiceUnavailable } from '../seo/shell.mjs'

function hyphenSlug(value) {
  return String(value || '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
}

export default async function handler(req, res) {
  const { shell, desk } = await loadShellAndDesk(req)

  const slug = decodeURIComponent(String(req.query?.slug || '').trim())
  if (!slug) {
    const { html } = inject(shell, {
      head: noIndexHead(),
      body: notFoundBody(),
      status: 404,
    })
    sendHtml(res, 404, html, CACHE_HTML)
    return
  }

  if (!desk) {
    sendServiceUnavailable(res, shell, { head: noIndexHead() })
    return
  }

  try {
    const { items } = publicListings(desk)
    const shops = shopsPublic(desk, items)
    const shop =
      shops.find((row) => row.slug.toLowerCase() === slug.toLowerCase()) ||
      shops.find((row) => hyphenSlug(row.slug) === hyphenSlug(slug) || hyphenSlug(row.name) === hyphenSlug(slug)) ||
      (hyphenSlug(slug) === 'rgm-official' || slug.toLowerCase() === 'rgm official'
        ? {
            id: 'rgm-official',
            name: 'RGM Official',
            slug: 'RGM Official',
            owner: 'RGM Official',
            verified: true,
            count: items.filter((item) => item.seller.toLowerCase() === 'rgm official').length,
          }
        : null)

    if (!shop) {
      const { html } = inject(shell, {
        head: noIndexHead(),
        body: notFoundBody(),
        status: 404,
      })
      sendHtml(res, 404, html, CACHE_HTML)
      return
    }

    // Collapse case / hyphen / encoding variants onto one canonical shop URL.
    if (slug !== shop.slug) {
      res.statusCode = 301
      res.setHeader('Location', `/shop/${encodeURIComponent(shop.slug)}`)
      res.setHeader('Cache-Control', CACHE_HTML)
      res.end()
      return
    }

    const list = items.filter((item) => item.seller.toLowerCase() === shop.name.toLowerCase())
    const { html, status } = inject(shell, {
      head: shopHead(shop, list),
      body: shopBody(shop, list),
      status: 200,
    })
    sendHtml(res, status, html, CACHE_HTML)
  } catch {
    sendServiceUnavailable(res, shell, { head: noIndexHead() })
  }
}

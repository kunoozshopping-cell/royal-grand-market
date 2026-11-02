import { shopBody } from '../seo/body.mjs'
import { CACHE_HTML } from '../seo/config.mjs'
import { publicListings, readDesk, shopsPublic } from '../seo/data.mjs'
import { shopHead } from '../seo/head.mjs'
import { getShell, inject, sendHtml } from '../seo/shell.mjs'

export default async function handler(req, res) {
  let shell = ''
  try {
    shell = await getShell(req)
  } catch {
    sendHtml(res, 200, '<!doctype html><html><head><title>RGM</title></head><body><div id="root"></div></body></html>', CACHE_HTML)
    return
  }

  const slug = decodeURIComponent(String(req.query?.slug || '').trim())
  if (!slug) {
    sendHtml(res, 200, shell, CACHE_HTML)
    return
  }

  try {
    const desk = await readDesk()
    const { items } = publicListings(desk)
    const shops = shopsPublic(desk, items)
    const shop =
      shops.find((row) => row.slug.toLowerCase() === slug.toLowerCase()) ||
      (slug.toLowerCase() === 'rgm official'
        ? { id: 'rgm-official', name: 'RGM Official', slug: 'RGM Official', owner: 'RGM Official', verified: true, count: 0 }
        : null)

    if (!shop) {
      sendHtml(res, 200, shell, CACHE_HTML)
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
    sendHtml(res, 200, shell, CACHE_HTML)
  }
}

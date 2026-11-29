import { categoryBody, notFoundBody } from '../seo/body.mjs'
import { categoryBySlug } from '../seo/categories.mjs'
import { CACHE_HTML } from '../seo/config.mjs'
import { publicListings } from '../seo/data.mjs'
import { categoryHead, noIndexHead } from '../seo/head.mjs'
import { loadShellAndDesk } from '../seo/loadPage.mjs'
import { inject, sendHtml, sendServiceUnavailable } from '../seo/shell.mjs'

export default async function handler(req, res) {
  const { shell, desk } = await loadShellAndDesk(req)

  const slug = String(req.query?.slug || '')
    .trim()
    .toLowerCase()
  const cat = categoryBySlug(slug)
  if (!cat) {
    const { html } = inject(shell, {
      head: noIndexHead(),
      body: notFoundBody(),
      status: 404,
    })
    sendHtml(res, 404, html, CACHE_HTML)
    return
  }

  if (!desk) {
    sendServiceUnavailable(res, shell, { head: categoryHead(cat, []) })
    return
  }

  try {
    const { items } = publicListings(desk)
    const list = items.filter((item) => item.categorySlug === cat.slug)
    const { html, status } = inject(shell, {
      head: categoryHead(cat, list),
      body: categoryBody(cat, list),
      status: 200,
    })
    sendHtml(res, status, html, CACHE_HTML)
  } catch {
    sendServiceUnavailable(res, shell, { head: categoryHead(cat, []) })
  }
}

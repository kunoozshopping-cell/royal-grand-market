import { categoryBody } from '../seo/body.mjs'
import { categoryBySlug } from '../seo/categories.mjs'
import { CACHE_HTML } from '../seo/config.mjs'
import { publicListings, readDesk } from '../seo/data.mjs'
import { categoryHead } from '../seo/head.mjs'
import { getShell, inject, sendHtml, withNoIndex } from '../seo/shell.mjs'

export default async function handler(req, res) {
  let shell = ''
  try {
    shell = await getShell(req)
  } catch {
    sendHtml(res, 200, '<!doctype html><html><head><title>RGM</title></head><body><div id="root"></div></body></html>', CACHE_HTML)
    return
  }

  const slug = String(req.query?.slug || '')
    .trim()
    .toLowerCase()
  const cat = categoryBySlug(slug)
  if (!cat) {
    sendHtml(res, 404, withNoIndex(shell), CACHE_HTML)
    return
  }

  try {
    const desk = await readDesk()
    const { items } = publicListings(desk)
    const list = items.filter((item) => item.categorySlug === cat.slug)
    const { html, status } = inject(shell, {
      head: categoryHead(cat, list),
      body: categoryBody(cat, list),
      status: 200,
    })
    sendHtml(res, status, html, CACHE_HTML)
  } catch {
    sendHtml(res, 200, shell, CACHE_HTML)
  }
}

import { productBody, productMissingBody } from '../seo/body.mjs'
import { CACHE_HTML } from '../seo/config.mjs'
import { findItem, publicListings, readDesk, relatedItems } from '../seo/data.mjs'
import { productHead } from '../seo/head.mjs'
import { getShell, inject, sendHtml, withNoIndex } from '../seo/shell.mjs'
import { safeId } from '../seo/text.mjs'

export default async function handler(req, res) {
  let shell = ''
  try {
    shell = await getShell(req)
  } catch {
    sendHtml(res, 200, '<!doctype html><html><head><title>RGM</title></head><body><div id="root"></div></body></html>', CACHE_HTML)
    return
  }

  const id = safeId(req.query?.id)
  if (!id) {
    sendHtml(res, 404, withNoIndex(shell, productMissingBody()), CACHE_HTML)
    return
  }

  try {
    const desk = await readDesk()
    const { items } = publicListings(desk)
    const item = findItem(items, id)
    if (!item) {
      sendHtml(res, 404, withNoIndex(shell, productMissingBody()), CACHE_HTML)
      return
    }
    const related = relatedItems(items, item, 8)
    const { html, status } = inject(shell, {
      head: productHead(item),
      body: productBody(item, related),
      status: 200,
    })
    sendHtml(res, status, html, CACHE_HTML)
  } catch {
    sendHtml(res, 200, shell, CACHE_HTML)
  }
}

import { productBody, productMissingBody } from '../seo/body.mjs'
import { CACHE_HTML } from '../seo/config.mjs'
import { findItem, listingRedirectTarget, publicListings, relatedItems, twinTarget } from '../seo/data.mjs'
import { noIndexHead, productHead } from '../seo/head.mjs'
import { loadShellAndDesk } from '../seo/loadPage.mjs'
import { inject, sendHtml, sendServiceUnavailable } from '../seo/shell.mjs'
import { safeId } from '../seo/text.mjs'

export default async function handler(req, res) {
  const { shell, desk } = await loadShellAndDesk(req)

  const id = safeId(req.query?.id)
  if (!id) {
    const { html } = inject(shell, {
      head: noIndexHead(),
      body: productMissingBody(),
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
    const { items, twins } = publicListings(desk)
    const item = findItem(items, id)
    if (!item) {
      const target = twinTarget(twins, items, id) || listingRedirectTarget(desk, items, id)
      if (target) {
        res.statusCode = 301
        res.setHeader('Location', `/item/${encodeURIComponent(target)}`)
        res.setHeader('Cache-Control', CACHE_HTML)
        res.end()
        return
      }
      const { html } = inject(shell, {
        head: noIndexHead(),
        body: productMissingBody(),
        status: 404,
      })
      sendHtml(res, 404, html, CACHE_HTML)
      return
    }
    const related = relatedItems(items, item, 3)
    const { html, status } = inject(shell, {
      head: productHead(item),
      body: productBody(item, related),
      status: 200,
    })
    sendHtml(res, status, html, CACHE_HTML)
  } catch {
    sendServiceUnavailable(res, shell, { head: noIndexHead() })
  }
}

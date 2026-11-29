import { homeBody } from '../seo/body.mjs'
import { CACHE_HTML } from '../seo/config.mjs'
import { publicListings } from '../seo/data.mjs'
import { homeHead } from '../seo/head.mjs'
import { loadShellAndDesk } from '../seo/loadPage.mjs'
import { inject, sendHtml, sendServiceUnavailable } from '../seo/shell.mjs'

export default async function handler(req, res) {
  const { shell, desk } = await loadShellAndDesk(req)
  if (!desk) {
    sendServiceUnavailable(res, shell, { head: homeHead() })
    return
  }

  try {
    const { items } = publicListings(desk)
    const { html, status } = inject(shell, {
      head: homeHead(),
      body: homeBody(items),
      status: 200,
    })
    sendHtml(res, status, html, CACHE_HTML)
  } catch {
    sendServiceUnavailable(res, shell, { head: homeHead() })
  }
}

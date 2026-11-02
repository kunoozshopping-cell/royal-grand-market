import { homeBody } from '../seo/body.mjs'
import { CACHE_HTML } from '../seo/config.mjs'
import { publicListings, readDesk } from '../seo/data.mjs'
import { homeHead } from '../seo/head.mjs'
import { getShell, inject, sendHtml } from '../seo/shell.mjs'

export default async function handler(req, res) {
  let shell = ''
  try {
    shell = await getShell(req)
  } catch {
    sendHtml(res, 200, '<!doctype html><html><head><title>RGM</title></head><body><div id="root"></div></body></html>', CACHE_HTML)
    return
  }

  try {
    const desk = await readDesk()
    const { items } = publicListings(desk)
    const { html, status } = inject(shell, {
      head: homeHead(),
      body: homeBody(items),
      status: 200,
    })
    sendHtml(res, status, html, CACHE_HTML)
  } catch {
    sendHtml(res, 200, shell, CACHE_HTML)
  }
}

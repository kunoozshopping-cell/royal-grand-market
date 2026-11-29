import { notFoundBody, trustBody } from '../seo/body.mjs'
import { CACHE_HTML } from '../seo/config.mjs'
import { noIndexHead, trustPageHead } from '../seo/head.mjs'
import { loadShellAndDesk } from '../seo/loadPage.mjs'
import { getShell, inject, sendHtml } from '../seo/shell.mjs'
import { trustBySlug } from '../seo/trustPages.mjs'

/** Catch-all 404 + trust pages (Hobby plan: one function for both). */
export default async function handler(req, res) {
  const slug = String(req.query?.slug || '')
    .trim()
    .toLowerCase()
  const page = trustBySlug(slug)
  if (page) {
    const { shell } = await loadShellAndDesk(req)
    const { html, status } = inject(shell, {
      head: trustPageHead(page),
      body: trustBody(page),
      status: 200,
    })
    sendHtml(res, status, html, CACHE_HTML)
    return
  }

  let shell =
    '<!doctype html><html><head><title>Not found</title></head><body><div id="root"></div></body></html>'
  try {
    shell = await getShell(req)
  } catch {
    /* keep minimal shell */
  }
  const { html } = inject(shell, {
    head: noIndexHead(),
    body: notFoundBody(),
    status: 404,
  })
  sendHtml(res, 404, html, CACHE_HTML)
}

import { publicListings, readDesk } from '../seo/data.mjs'
import { day, ORIGIN, sendXml, xmlEscape } from './_sitemap-util.js'
import { seoText } from '../seo/text.mjs'

export default async function handler(req, res) {
  try {
    const desk = await readDesk()
    const { items } = publicListings(desk)
    const videos = items.filter((item) => item.isVideo && item.demoUrl)
    const body = videos
      .map((item) => {
        const thumb = item.images?.[0] || `${ORIGIN}/og-default.png`
        return `  <url>
    <loc>${xmlEscape(`${ORIGIN}/item/${encodeURIComponent(item.id)}`)}</loc>
    <video:video>
      <video:thumbnail_loc>${xmlEscape(thumb)}</video:thumbnail_loc>
      <video:title>${xmlEscape(item.title)}</video:title>
      <video:description>${xmlEscape(seoText(item.description || item.title, 200))}</video:description>
      <video:content_loc>${xmlEscape(item.demoUrl)}</video:content_loc>
      <video:publication_date>${xmlEscape(item.createdAt)}</video:publication_date>
    </video:video>
  </url>`
      })
      .join('\n')

    sendXml(
      res,
      `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9"
        xmlns:video="http://www.google.com/schemas/sitemap-video/1.1">
${body}
</urlset>
`,
    )
  } catch {
    sendXml(
      res,
      `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:video="http://www.google.com/schemas/sitemap-video/1.1"></urlset>
`,
    )
  }
}

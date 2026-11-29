import { publicListings, readDesk } from '../seo/data.mjs'
import { isIndexableListing } from '../seo/listingQuality.mjs'
import { day, ORIGIN, sendXml, sendXmlError, xmlEscape } from './_sitemap-util.js'
import { seoText } from '../seo/text.mjs'

function videoDuration(item) {
  const raw = item.duration || item.videoDuration || item.length
  if (typeof raw === 'number' && Number.isFinite(raw) && raw > 0) return Math.round(raw)
  if (typeof raw === 'string' && /^\d+:\d{2}$/.test(raw.trim())) {
    const [m, s] = raw.trim().split(':').map(Number)
    if (Number.isFinite(m) && Number.isFinite(s)) return m * 60 + s
  }
  return null
}

export default async function handler(req, res) {
  try {
    const desk = await readDesk()
    const { items } = publicListings(desk)
    const videos = items.filter((item) => item.isVideo && item.demoUrl && isIndexableListing(item))
    const body = videos
      .map((item) => {
        const thumb = item.images?.[0] || `${ORIGIN}/og-default.png`
        const title = `${item.title} | ${item.seller}`
        const description = seoText(
          `${item.title}. ${item.description || ''} Faceless video & B-roll on Royal Grand Market by ${item.seller}.`,
          200,
        )
        const seconds = videoDuration(item)
        const durationLine = seconds ? `\n      <video:duration>${seconds}</video:duration>` : ''
        return `  <url>
    <loc>${xmlEscape(`${ORIGIN}/item/${encodeURIComponent(item.id)}`)}</loc>
    <lastmod>${xmlEscape(day(item.updatedAt || item.createdAt))}</lastmod>
    <video:video>
      <video:thumbnail_loc>${xmlEscape(thumb)}</video:thumbnail_loc>
      <video:title>${xmlEscape(title)}</video:title>
      <video:description>${xmlEscape(description)}</video:description>
      <video:content_loc>${xmlEscape(item.demoUrl)}</video:content_loc>
      <video:publication_date>${xmlEscape(item.createdAt)}</video:publication_date>${durationLine}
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
    sendXmlError(res)
  }
}

import { publicListings, readDesk } from '../seo/data.mjs'
import { day, ORIGIN, sendXml, xmlEscape } from './_sitemap-util.js'

export default async function handler(req, res) {
  try {
    const desk = await readDesk()
    const { items } = publicListings(desk)
    const body = items
      .map((item) => {
        const lastmod = day(
          Date.parse(item.createdAt) > Date.parse(item.updatedAt) ? item.createdAt : item.updatedAt,
        )
        const images = (item.images || [])
          .map(
            (src) => `    <image:image>
      <image:loc>${xmlEscape(src)}</image:loc>
    </image:image>`,
          )
          .join('\n')
        return `  <url>
    <loc>${xmlEscape(`${ORIGIN}/item/${encodeURIComponent(item.id)}`)}</loc>
    <lastmod>${xmlEscape(lastmod)}</lastmod>
${images}
  </url>`
      })
      .join('\n')

    sendXml(
      res,
      `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9"
        xmlns:image="http://www.google.com/schemas/sitemap-image/1.1">
${body}
</urlset>
`,
    )
  } catch {
    sendXml(
      res,
      `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9"></urlset>
`,
    )
  }
}

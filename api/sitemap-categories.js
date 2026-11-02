import { CATEGORIES } from '../seo/categories.mjs'
import { publicListings, readDesk } from '../seo/data.mjs'
import { day, ORIGIN, sendXml, xmlEscape } from './_sitemap-util.js'

export default async function handler(req, res) {
  try {
    const desk = await readDesk()
    const { items } = publicListings(desk)
    const body = CATEGORIES.map((cat) => {
      const list = items.filter((item) => item.categorySlug === cat.slug)
      if (!list.length) return ''
      const newest = list[0]?.createdAt || new Date().toISOString()
      return `  <url>
    <loc>${xmlEscape(`${ORIGIN}/c/${cat.slug}`)}</loc>
    <lastmod>${xmlEscape(day(newest))}</lastmod>
    <changefreq>weekly</changefreq>
    <priority>0.7</priority>
  </url>`
    })
      .filter(Boolean)
      .join('\n')

    sendXml(
      res,
      `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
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

import { publicListings, readDesk, shopsPublic } from '../seo/data.mjs'
import { day, ORIGIN, sendXml, sendXmlError, xmlEscape } from './_sitemap-util.js'

export default async function handler(req, res) {
  try {
    const desk = await readDesk()
    const { items, updatedAt } = publicListings(desk)
    const shops = shopsPublic(desk, items).filter((shop) => {
      const slug = String(shop.slug || '').toLowerCase()
      // Never list builder/studio paths; only /shop/<name> with ≥1 listing.
      if (!shop.count || shop.count < 1) return false
      if (slug === 'builder' || slug.startsWith('studio')) return false
      return true
    })
    const body = shops
      .map(
        (shop) => `  <url>
    <loc>${xmlEscape(`${ORIGIN}/shop/${encodeURIComponent(shop.slug)}`)}</loc>
    <lastmod>${xmlEscape(day(updatedAt))}</lastmod>
    <changefreq>weekly</changefreq>
    <priority>0.6</priority>
  </url>`,
      )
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
    sendXmlError(res)
  }
}

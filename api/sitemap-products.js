import { publicAmazonProductsFromDesk } from '../seo/amazonAffiliate.mjs'
import { publicFreeResourcesFromDesk } from '../seo/freeLibrary.mjs'
import { publicListings, readDesk } from '../seo/data.mjs'
import { isIndexableListing } from '../seo/listingQuality.mjs'
import { day, ORIGIN, sendXml, sendXmlError, xmlEscape } from './_sitemap-util.js'

export default async function handler(req, res) {
  try {
    const desk = await readDesk()
    const { items } = publicListings(desk)
    const digital = items
      .filter((item) => isIndexableListing(item))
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

    const { products } = publicAmazonProductsFromDesk(desk)
    const today = day(new Date().toISOString())
    const affiliate = [
      `  <url>
    <loc>${xmlEscape(`${ORIGIN}/affiliate`)}</loc>
    <lastmod>${xmlEscape(today)}</lastmod>
  </url>`,
      ...products.map((item) => {
        const image = item.image
          ? `    <image:image>
      <image:loc>${xmlEscape(item.image)}</image:loc>
    </image:image>`
          : ''
        return `  <url>
    <loc>${xmlEscape(`${ORIGIN}/affiliate/${encodeURIComponent(item.id)}`)}</loc>
    <lastmod>${xmlEscape(today)}</lastmod>
${image}
  </url>`
      }),
    ]

    const freeResources = publicFreeResourcesFromDesk(desk)
    const free = [
      `  <url>
    <loc>${xmlEscape(`${ORIGIN}/free`)}</loc>
    <lastmod>${xmlEscape(today)}</lastmod>
  </url>`,
      ...freeResources.map((item) => {
        const image = item.image
          ? `    <image:image>
      <image:loc>${xmlEscape(item.image)}</image:loc>
    </image:image>`
          : ''
        return `  <url>
    <loc>${xmlEscape(`${ORIGIN}/free/${encodeURIComponent(item.slug || item.id)}`)}</loc>
    <lastmod>${xmlEscape(today)}</lastmod>
${image}
  </url>`
      }),
    ]

    const body = [...digital, ...affiliate, ...free].join('\n')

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
    sendXmlError(res)
  }
}

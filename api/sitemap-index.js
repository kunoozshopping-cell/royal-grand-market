import { ORIGIN, sendXml, xmlEscape } from './_sitemap-util.js'

export default async function handler(req, res) {
  const files = [
    'sitemap.xml',
    'sitemap-products.xml',
    'sitemap-categories.xml',
    'sitemap-shops.xml',
    'sitemap-videos.xml',
  ]
  const body = files
    .map(
      (name) => `  <sitemap>
    <loc>${xmlEscape(`${ORIGIN}/${name}`)}</loc>
  </sitemap>`,
    )
    .join('\n')
  sendXml(
    res,
    `<?xml version="1.0" encoding="UTF-8"?>
<sitemapindex xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${body}
</sitemapindex>
`,
  )
}

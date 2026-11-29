import { CACHE_ERROR, CACHE_XML, ORIGIN, RETRY_AFTER_SEC } from '../seo/config.mjs'

export function xmlEscape(value) {
  return String(value)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;')
}

export function day(value) {
  const stamp = Date.parse(String(value || ''))
  if (!Number.isFinite(stamp)) return new Date().toISOString().slice(0, 10)
  return new Date(stamp).toISOString().slice(0, 10)
}

export function sendXml(res, body) {
  res.statusCode = 200
  res.setHeader('Content-Type', 'application/xml; charset=utf-8')
  res.setHeader('Cache-Control', CACHE_XML)
  res.end(body)
}

/** Empty or failed sitemap must not look like a valid empty urlset to Google. */
export function sendXmlError(res) {
  res.statusCode = 503
  res.setHeader('Content-Type', 'text/plain; charset=utf-8')
  res.setHeader('Cache-Control', CACHE_ERROR)
  res.setHeader('Retry-After', RETRY_AFTER_SEC)
  res.end('Sitemap temporarily unavailable')
}

export { ORIGIN }

import { CACHE_XML, ORIGIN } from '../seo/config.mjs'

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

export { ORIGIN }

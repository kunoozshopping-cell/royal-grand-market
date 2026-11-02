export default async function handler(req, res) {
  const key = String(process.env.INDEXNOW_KEY || '').trim()
  const asked = String(req.query?.key || '').trim()
  if (!key || !asked || asked !== key) {
    res.statusCode = 404
    res.end('Not found')
    return
  }
  res.statusCode = 200
  res.setHeader('Content-Type', 'text/plain; charset=utf-8')
  res.setHeader('Cache-Control', 'public, max-age=86400')
  res.end(key)
}

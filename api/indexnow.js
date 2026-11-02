import { publicListings, readDesk } from '../seo/data.mjs'
import { ORIGIN } from '../seo/config.mjs'

export default async function handler(req, res) {
  const key = String(process.env.INDEXNOW_KEY || '').trim()
  if (!key) {
    res.statusCode = 204
    res.end()
    return
  }

  try {
    const desk = await readDesk()
    const { items } = publicListings(desk)
    const cutoff = Date.now() - 26 * 60 * 60 * 1000
    const urls = items
      .filter((item) => {
        const created = Date.parse(item.createdAt)
        const updated = Date.parse(item.updatedAt)
        return (Number.isFinite(created) && created >= cutoff) || (Number.isFinite(updated) && updated >= cutoff)
      })
      .map((item) => `${ORIGIN}/item/${encodeURIComponent(item.id)}`)
      .slice(0, 10000)

    if (!urls.length) {
      res.statusCode = 204
      res.end()
      return
    }

    const response = await fetch('https://api.indexnow.org/indexnow', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json; charset=utf-8' },
      body: JSON.stringify({
        host: 'royalgrandmarket.com',
        key,
        keyLocation: `${ORIGIN}/${key}.txt`,
        urlList: urls,
      }),
    })

    res.statusCode = response.ok ? 200 : 502
    res.setHeader('Content-Type', 'application/json; charset=utf-8')
    res.end(JSON.stringify({ ok: response.ok, count: urls.length, status: response.status }))
  } catch (error) {
    res.statusCode = 500
    res.setHeader('Content-Type', 'application/json; charset=utf-8')
    res.end(JSON.stringify({ ok: false, error: error instanceof Error ? error.message : 'indexnow failed' }))
  }
}

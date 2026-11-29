import { publicListings, readDesk } from '../seo/data.mjs'
import { ORIGIN } from '../seo/config.mjs'
import { filterIndexNowUrls, INDEXNOW_ENDPOINT, indexNowPayload } from '../seo/indexnow.mjs'
import {
  ownerAgentConfigured,
  ownerAgentTools,
  ownerListProduct,
  ownerSecretOk,
  ownerSeoPing,
  ownerUnlistProduct,
} from '../seo/ownerAgent.mjs'

function readIndexNowSecret(req) {
  return String(req.headers?.['x-rgm-indexnow-secret'] || req.headers?.['X-Rgm-Indexnow-Secret'] || '').trim()
}

function readOwnerSecret(req) {
  return String(req.headers?.['x-rgm-owner-secret'] || req.headers?.['X-Rgm-Owner-Secret'] || '').trim()
}

function isOwnerMode(req) {
  const q = req.query || {}
  if (String(q.owner || q.mode || '') === '1' || String(q.mode || '') === 'owner') return true
  // Also accept when only the owner secret header is present (Anthropic custom tools).
  return Boolean(readOwnerSecret(req)) && !readIndexNowSecret(req)
}

async function submit(key, urlList) {
  const list = filterIndexNowUrls(urlList)
  if (!list.length) return { ok: true, status: 204, count: 0 }
  const response = await fetch(INDEXNOW_ENDPOINT, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json; charset=utf-8' },
    body: JSON.stringify(indexNowPayload(key, list)),
  })
  return { ok: response.ok || response.status === 202, status: response.status, count: list.length }
}

function sendJson(res, status, body) {
  res.statusCode = status
  res.setHeader('Content-Type', 'application/json; charset=utf-8')
  res.setHeader('Cache-Control', 'no-store')
  res.end(JSON.stringify(body))
}

function readBody(req) {
  return req.body && typeof req.body === 'object' ? req.body : {}
}

async function handleOwnerAgent(req, res) {
  if (!ownerAgentConfigured()) {
    sendJson(res, 503, {
      ok: false,
      error:
        'Owner agent is not configured. Set RGM_OWNER_AGENT_SECRET, VITE_SUPABASE_URL, and SUPABASE_SERVICE_ROLE_KEY in Vercel.',
    })
    return
  }

  if (!ownerSecretOk(readOwnerSecret(req))) {
    sendJson(res, 401, { ok: false, error: 'unauthorized' })
    return
  }

  if (req.method === 'GET') {
    sendJson(res, 200, { ok: true, ...ownerAgentTools() })
    return
  }

  if (req.method !== 'POST') {
    res.statusCode = 405
    res.end('Method not allowed')
    return
  }

  const body = readBody(req)
  const action = String(body.action || body.tool || '').trim()

  try {
    if (action === 'list_product' || action === 'list') {
      sendJson(res, 200, await ownerListProduct(body.product || body.input || body))
      return
    }
    if (action === 'unlist_product' || action === 'unlist') {
      sendJson(res, 200, await ownerUnlistProduct(body.id || body.input?.id))
      return
    }
    if (action === 'seo_ping' || action === 'seo') {
      sendJson(res, 200, await ownerSeoPing(body.urls || body.input?.urls || []))
      return
    }
    sendJson(res, 400, {
      ok: false,
      error: 'Unknown action. Use list_product, unlist_product, or seo_ping.',
      tools: ownerAgentTools().tools.map((tool) => tool.name),
    })
  } catch (error) {
    sendJson(res, 400, { ok: false, error: error instanceof Error ? error.message : 'owner agent failed' })
  }
}

export default async function handler(req, res) {
  if (isOwnerMode(req)) {
    await handleOwnerAgent(req, res)
    return
  }

  const key = String(process.env.INDEXNOW_KEY || '').trim()
  if (!key) {
    sendJson(res, 503, { ok: false, error: 'INDEXNOW_KEY missing' })
    return
  }

  // Admin desk / scripts: POST { urls } with shared secret header.
  if (req.method === 'POST') {
    const expected = String(process.env.INDEXNOW_SECRET || '').trim()
    if (!expected || readIndexNowSecret(req) !== expected) {
      sendJson(res, 401, { ok: false, error: 'unauthorized' })
      return
    }
    const body = readBody(req)
    const urls = Array.isArray(body.urls) ? body.urls : Array.isArray(body.urlList) ? body.urlList : []
    try {
      const result = await submit(key, urls)
      sendJson(res, result.ok ? 200 : 502, { ok: result.ok, count: result.count, status: result.status })
    } catch (error) {
      sendJson(res, 500, { ok: false, error: error instanceof Error ? error.message : 'indexnow failed' })
    }
    return
  }

  // Vercel cron (GET): recent public listings from the last 26h.
  if (req.method !== 'GET') {
    res.statusCode = 405
    res.end('Method not allowed')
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

    const result = await submit(key, urls)
    if (!result.count) {
      res.statusCode = 204
      res.end()
      return
    }
    sendJson(res, result.ok ? 200 : 502, { ok: result.ok, count: result.count, status: result.status })
  } catch (error) {
    sendJson(res, 500, { ok: false, error: error instanceof Error ? error.message : 'indexnow failed' })
  }
}

/**
 * Connect Your Website — HTTPS only, verified via meta tag or DNS TXT.
 * Desk key: rgm-creator-websites
 */

export const creatorWebsitesKey = 'rgm-creator-websites'

export type WebsiteVerifyMethod = 'meta' | 'dns'

export type CreatorWebsite = {
  id: string
  ownerEmail: string
  ownerId: string
  name: string
  url: string
  category: string
  description: string
  logoUrl: string
  verifyMethod: WebsiteVerifyMethod
  verifyToken: string
  verifiedAt?: string
  createdAt: string
}

export const emptyCreatorWebsites: CreatorWebsite[] = []

export function isHttpsUrl(url: string) {
  try {
    const next = new URL(String(url || '').trim())
    return next.protocol === 'https:'
  } catch {
    return false
  }
}

export function makeVerifyToken() {
  const rand =
    typeof crypto !== 'undefined' && 'randomUUID' in crypto
      ? crypto.randomUUID().replace(/-/g, '')
      : `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 12)}`
  return `rgm-site-${rand.slice(0, 24)}`
}

export function metaVerificationTag(token: string) {
  return `<meta name="rgm-site-verification" content="${token}" />`
}

export function dnsVerificationRecord(token: string) {
  return `rgm-site-verification=${token}`
}

export function normalizeCreatorWebsite(raw: unknown): CreatorWebsite | null {
  if (!raw || typeof raw !== 'object') return null
  const row = raw as Partial<CreatorWebsite>
  const id = String(row.id || '').trim()
  const name = String(row.name || '').trim()
  const url = String(row.url || '').trim()
  if (!id || !name || !isHttpsUrl(url)) return null
  const verifyMethod: WebsiteVerifyMethod = row.verifyMethod === 'dns' ? 'dns' : 'meta'
  const verifyToken = String(row.verifyToken || makeVerifyToken()).trim()
  const verifiedAt = String(row.verifiedAt || '').trim()
  return {
    id,
    ownerEmail: String(row.ownerEmail || '').trim().toLowerCase(),
    ownerId: String(row.ownerId || '').trim(),
    name,
    url,
    category: String(row.category || 'Creator site').trim() || 'Creator site',
    description: String(row.description || '').trim().slice(0, 800),
    logoUrl: String(row.logoUrl || '').trim(),
    verifyMethod,
    verifyToken,
    verifiedAt: verifiedAt || undefined,
    createdAt: String(row.createdAt || new Date().toISOString()),
  }
}

export function cleanCreatorWebsites(value: unknown): CreatorWebsite[] {
  if (!Array.isArray(value)) return []
  return value.map(normalizeCreatorWebsite).filter((item): item is CreatorWebsite => Boolean(item))
}

export function isWebsiteVerified(site: CreatorWebsite) {
  return Boolean(site.verifiedAt)
}

export function websitesForOwner(sites: CreatorWebsite[], email: string) {
  const needle = email.trim().toLowerCase()
  return sites.filter((item) => item.ownerEmail === needle)
}

export function verifiedWebsites(sites: CreatorWebsite[]) {
  return sites.filter(isWebsiteVerified)
}

/** First verified https site for a creator (by email or matching handle in name/url). */
export function verifiedSiteForCreator(sites: CreatorWebsite[], email: string, handle = '') {
  const mail = email.trim().toLowerCase()
  const h = handle.replace(/^@/, '').trim().toLowerCase()
  const mine = mail ? websitesForOwner(sites, mail).filter(isWebsiteVerified) : []
  if (mine[0]) return mine[0]
  if (!h) return null
  return (
    verifiedWebsites(sites).find((site) => {
      const blob = `${site.name} ${site.url} ${site.ownerEmail}`.toLowerCase()
      return blob.includes(h)
    }) || null
  )
}

/**
 * Client-side meta verification: fetch page HTML and look for token.
 * DNS verification is confirmed by admin/edge; client only marks pending.
 */
export async function verifyWebsiteMeta(site: CreatorWebsite): Promise<{ ok: boolean; message: string }> {
  if (!isHttpsUrl(site.url)) return { ok: false, message: 'URL must be https://' }
  try {
    const response = await fetch(site.url, { mode: 'cors', redirect: 'follow' })
    if (!response.ok) return { ok: false, message: `Could not load site (${response.status}).` }
    const html = await response.text()
    const needle = site.verifyToken
    const hasMeta =
      html.includes(`rgm-site-verification" content="${needle}"`) ||
      html.includes(`rgm-site-verification" content='${needle}'`) ||
      html.includes(`content="${needle}"`) && html.includes('rgm-site-verification')
    if (!hasMeta) {
      return {
        ok: false,
        message: `Add this tag to your homepage <head>: ${metaVerificationTag(needle)}`,
      }
    }
    return { ok: true, message: 'Website verified.' }
  } catch {
    return {
      ok: false,
      message:
        'Could not fetch your site from the browser (CORS). Use DNS verification or ask admin to confirm after you add the meta tag.',
    }
  }
}

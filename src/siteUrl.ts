/** Live RGM origin. Email / OAuth redirects must never send buyers to localhost. */
export const PRODUCTION_ORIGIN = 'https://royalgrandmarket.com'

function isLocalHost(origin: string) {
  return /^(https?:\/\/)?(localhost|127\.0\.0\.1)(:\d+)?$/i.test(origin.replace(/\/$/, ''))
}

/** Current page origin for in-app links. Falls back to production when unknown. */
export function siteOrigin() {
  if (typeof window === 'undefined' || !window.location?.origin) return PRODUCTION_ORIGIN
  const origin = window.location.origin.replace(/\/$/, '')
  return origin || PRODUCTION_ORIGIN
}

/**
 * Redirect target for Supabase email confirmation, magic links, and recovery.
 * Localhost is never returned, so live users are not sent to a developer machine.
 */
export function authRedirectTo() {
  const origin = siteOrigin()
  if (isLocalHost(origin)) return PRODUCTION_ORIGIN
  return origin
}

export function sitePath(path: string) {
  const base = siteOrigin()
  const clean = path.startsWith('/') ? path : `/${path}`
  return `${base}${clean}`
}

export const ORIGIN = 'https://royalgrandmarket.com'
export const SITE = 'Royal Grand Market'
export const BRAND_SHORT = 'RGM'
export const DEFAULT_IMAGE = `${ORIGIN}/og-default.png`
export const CACHE_HTML = 'no-store, max-age=0, must-revalidate'
export const CACHE_XML = 'public, s-maxage=600, stale-while-revalidate=86400'
/** Desk / upstream failures — never cache as a normal page. */
export const CACHE_ERROR = 'no-store, max-age=0'
export const RETRY_AFTER_SEC = '60'

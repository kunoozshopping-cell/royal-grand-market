/** @deprecated Prefer importing from ../seo/*.mjs — kept for older callers. */
export * from '../seo/text.mjs'
export * from '../seo/config.mjs'
export { readDesk, publicListings, shopsPublic, findItem, relatedItems, clearDeskCache } from '../seo/data.mjs'
export {
  productHead as headFor,
  productTitleText as listingTitle,
  productDescriptionText as listingDescription,
  homeHead as defaultHead,
} from '../seo/head.mjs'
export { inject, getShell } from '../seo/shell.mjs'

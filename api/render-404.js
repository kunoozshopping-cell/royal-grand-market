import {
  affiliateHubBody,
  affiliateProductBody,
  creatorProfileBody,
  freeLibraryCategoryBody,
  freeLibraryHubBody,
  freeResourceBody,
  notFoundBody,
  trustBody,
} from '../seo/body.mjs'
import { CACHE_HTML } from '../seo/config.mjs'
import {
  amazonTaggedUrl,
  findAmazonProduct,
  publicAmazonProductsFromDesk,
} from '../seo/amazonAffiliate.mjs'
import {
  FREE_LIBRARY_CATEGORIES,
  categoryToSlug,
  findFreeResourceInDesk,
  publicFreeResourcesFromDesk,
  resourcesInCategory,
} from '../seo/freeLibrary.mjs'
import {
  affiliateHubHead,
  affiliateProductHead,
  creatorProfileHead,
  freeLibraryCategoryHead,
  freeLibraryHubHead,
  freeResourceHead,
  noIndexHead,
  trustPageHead,
} from '../seo/head.mjs'
import { loadShellAndDesk } from '../seo/loadPage.mjs'
import { getShell, inject, sendHtml } from '../seo/shell.mjs'
import { trustBySlug } from '../seo/trustPages.mjs'

function creatorFromDesk(desk, handle) {
  const needle = String(handle || '')
    .trim()
    .replace(/^@/, '')
    .toLowerCase()
  if (!needle) return null
  const postsPayload = desk?.['rgm-creator-posts']?.payload ?? desk?.['rgm-creator-posts']
  const posts = Array.isArray(postsPayload)
    ? postsPayload.filter(
        (item) =>
          item &&
          typeof item === 'object' &&
          String(item.creatorHandle || '')
            .replace(/^@/, '')
            .toLowerCase() === needle &&
          item.status === 'approved',
      )
    : []
  const listingsPayload = desk?.['rgm-seller-listings']?.payload
  const listings = Array.isArray(listingsPayload) ? listingsPayload : []
  const products = listings
    .filter((item) => {
      if (!item || typeof item !== 'object') return false
      const seller = String(item.seller || '')
        .trim()
        .toLowerCase()
        .replace(/\s+/g, '-')
      return seller === needle || seller.replace(/[^a-z0-9-]/g, '') === needle
    })
    .slice(0, 24)
  const websitesPayload = desk?.['rgm-creator-websites']?.payload
  const websites = Array.isArray(websitesPayload) ? websitesPayload : []
  const site = websites.find(
    (item) =>
      item &&
      typeof item === 'object' &&
      String(item.ownerEmail || '').includes(needle) === false &&
      String(item.name || '')
        .toLowerCase()
        .replace(/\s+/g, '-') === needle &&
      item.verifiedAt,
  )
  const name = posts[0]?.creatorName || products[0]?.seller || needle
  const image = posts[0]?.imageUrl || products[0]?.image || ''
  const bio = posts[0]?.description || ''
  const contentScore = posts.length + products.length
  return {
    handle: needle,
    name,
    bio,
    image,
    website: site?.url || '',
    websiteVerified: Boolean(site?.verifiedAt),
    products: products.map((item) => ({ id: item.id, title: item.title })),
    posts: posts.map((item) => ({ id: item.id, title: item.title })),
    indexable: contentScore >= 2,
  }
}

/**
 * Catch-all 404 + trust + Affiliate + Free Library + Creator profiles
 * (Hobby plan: one function — no extra serverless file).
 */
export default async function handler(req, res) {
  const affiliateId = String(req.query?.affiliateId || '').trim()
  const affiliateHub = String(req.query?.affiliate || '') === '1' || String(req.query?.affiliate || '') === 'hub'
  const freeHub = String(req.query?.free || '') === '1' || String(req.query?.free || '') === 'hub'
  const freeSlug = String(req.query?.freeSlug || '').trim()
  const creatorHandle = String(req.query?.creator || '').trim()

  if (affiliateHub || affiliateId || freeHub || freeSlug || creatorHandle) {
    const { shell, desk } = await loadShellAndDesk(req)

    if (creatorHandle) {
      const profile = creatorFromDesk(desk || {}, creatorHandle)
      if (!profile) {
        const { html } = inject(shell, {
          head: noIndexHead(),
          body: notFoundBody(),
          status: 404,
        })
        sendHtml(res, 404, html, CACHE_HTML)
        return
      }
      const { html, status } = inject(shell, {
        head: creatorProfileHead(profile),
        body: creatorProfileBody(profile),
        status: 200,
      })
      sendHtml(res, status, html, CACHE_HTML)
      return
    }

    if (freeHub || freeSlug) {
      const resources = publicFreeResourcesFromDesk(desk || {})
      if (freeSlug) {
        const hit = findFreeResourceInDesk(desk || {}, freeSlug)
        if (hit) {
          const related = resources
            .filter((item) => item.id !== hit.id && item.category === hit.category)
            .slice(0, 4)
          const { html, status } = inject(shell, {
            head: freeResourceHead(hit),
            body: freeResourceBody(hit, related),
            status: 200,
          })
          sendHtml(res, status, html, CACHE_HTML)
          return
        }
        const categoryName = FREE_LIBRARY_CATEGORIES.find((name) => categoryToSlug(name) === freeSlug.toLowerCase())
        if (categoryName) {
          const inCat = resourcesInCategory(resources, freeSlug)
          const { html, status } = inject(shell, {
            head: freeLibraryCategoryHead(categoryName, freeSlug, inCat.length),
            body: freeLibraryCategoryBody(categoryName, freeSlug, inCat),
            status: 200,
          })
          sendHtml(res, status, html, CACHE_HTML)
          return
        }
        const { html } = inject(shell, {
          head: noIndexHead(),
          body: notFoundBody(),
          status: 404,
        })
        sendHtml(res, 404, html, CACHE_HTML)
        return
      }
      const { html, status } = inject(shell, {
        head: freeLibraryHubHead(),
        body: freeLibraryHubBody(resources),
        status: 200,
      })
      sendHtml(res, status, html, CACHE_HTML)
      return
    }

    if (affiliateId) {
      const hit = findAmazonProduct(desk || {}, affiliateId)
      if (!hit) {
        const { html } = inject(shell, {
          head: noIndexHead(),
          body: notFoundBody(),
          status: 404,
        })
        sendHtml(res, 404, html, CACHE_HTML)
        return
      }
      const buyUrl = amazonTaggedUrl(hit.product.amazonUrl, hit.shelf.associateTag)
      const { html, status } = inject(shell, {
        head: affiliateProductHead(hit.product),
        body: affiliateProductBody(hit.product, buyUrl),
        status: 200,
      })
      sendHtml(res, status, html, CACHE_HTML)
      return
    }

    const { products } = publicAmazonProductsFromDesk(desk || {})
    const { html, status } = inject(shell, {
      head: affiliateHubHead(),
      body: affiliateHubBody(products),
      status: 200,
    })
    sendHtml(res, status, html, CACHE_HTML)
    return
  }

  const slug = String(req.query?.slug || '')
    .trim()
    .toLowerCase()
  const page = trustBySlug(slug)
  if (page) {
    const { shell } = await loadShellAndDesk(req)
    const { html, status } = inject(shell, {
      head: trustPageHead(page),
      body: trustBody(page),
      status: 200,
    })
    sendHtml(res, status, html, CACHE_HTML)
    return
  }

  let shell =
    '<!doctype html><html><head><title>Not found</title></head><body><div id="root"></div></body></html>'
  try {
    shell = await getShell(req)
  } catch {
    /* keep minimal shell */
  }
  const { html } = inject(shell, {
    head: noIndexHead(),
    body: notFoundBody(),
    status: 404,
  })
  sendHtml(res, 404, html, CACHE_HTML)
}

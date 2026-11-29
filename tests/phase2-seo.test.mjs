import assert from 'node:assert/strict'
import test from 'node:test'
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { CATEGORIES } from '../seo/categories.mjs'
import { shopsPublic } from '../seo/data.mjs'

const root = resolve(import.meta.dirname, '..')

test('CATEGORIES has all 7 markets for sitemap + nav', () => {
  assert.equal(CATEGORIES.length, 7)
  assert.ok(CATEGORIES.every((row) => row.slug && row.market))
})

test('shopsPublic includes RGM Official when it has listings', () => {
  const desk = {
    'rgm-shops': {
      payload: [{ name: 'RGM Official', status: 'approved' }],
    },
  }
  const items = [
    {
      id: 'a1',
      seller: 'RGM Official',
      title: 'Planner',
      categorySlug: 'planners-trackers',
    },
  ]
  const shops = shopsPublic(desk, items)
  assert.ok(shops.some((row) => row.name === 'RGM Official' && row.count === 1))
})

test('robots.txt lists sitemap index + children, not redirecting sitemap.xml', () => {
  const robots = readFileSync(resolve(root, 'public/robots.txt'), 'utf8')
  assert.match(robots, /Sitemap:\s*https:\/\/royalgrandmarket\.com\/sitemap-index\.xml/)
  assert.match(robots, /sitemap-products\.xml/)
  assert.match(robots, /sitemap-pages\.xml/)
  assert.equal(/Disallow:\s*\/admin\.html/.test(robots), false)
  assert.equal(/rgm-desk-/i.test(robots), false)
  assert.match(robots, /Disallow:\s*\/api\//)
  assert.equal(/Sitemap:\s*https:\/\/royalgrandmarket\.com\/sitemap\.xml\s*$/m.test(robots), false)
})

test('retired admin.html stub stays noindex and empty of desk app', () => {
  const html = readFileSync(resolve(root, 'admin.html'), 'utf8')
  assert.match(html, /name=["']robots["'][^>]*content=["']noindex/i)
  assert.match(html, /Not found/i)
  assert.equal(/src\/admin\/main/.test(html), false)
})

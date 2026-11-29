import assert from 'node:assert/strict'
import { readFileSync, existsSync } from 'node:fs'
import { resolve } from 'node:path'
import test from 'node:test'
import { ORIGIN } from '../seo/config.mjs'
import {
  allPublicIndexUrls,
  filterIndexNowUrls,
  indexNowPayload,
  listingNotifyUrls,
} from '../seo/indexnow.mjs'

const root = resolve(import.meta.dirname, '..')
const KEY = '393fac66764db482fad9655d872ac2d2'

test('IndexNow key file is 32-char hex and body matches', () => {
  const path = resolve(root, 'public', `${KEY}.txt`)
  assert.equal(existsSync(path), true)
  const body = readFileSync(path, 'utf8').trim()
  assert.equal(body, KEY)
  assert.match(KEY, /^[a-f0-9]{32}$/)
})

test('filterIndexNowUrls keeps only royalgrandmarket.com URLs', () => {
  const urls = filterIndexNowUrls([
    `${ORIGIN}/item/a`,
    'https://www.royalgrandmarket.com/item/b',
    'https://evil.example/item/c',
    `${ORIGIN}/`,
    `${ORIGIN}/item/a`,
  ])
  assert.deepEqual(urls, [`${ORIGIN}/item/a`, `${ORIGIN}/`])
})

test('listingNotifyUrls includes item, home, and category', () => {
  const urls = listingNotifyUrls('prod-1', 'Faceless video & B-roll')
  assert.ok(urls.includes(`${ORIGIN}/item/prod-1`))
  assert.ok(urls.includes(`${ORIGIN}/`))
  assert.ok(urls.includes(`${ORIGIN}/c/faceless-video-b-roll`))
})

test('indexNowPayload points keyLocation at non-www key file', () => {
  const payload = indexNowPayload(KEY, [`${ORIGIN}/`])
  assert.equal(payload.host, 'royalgrandmarket.com')
  assert.equal(payload.key, KEY)
  assert.equal(payload.keyLocation, `${ORIGIN}/${KEY}.txt`)
  assert.deepEqual(payload.urlList, [`${ORIGIN}/`])
})

test('allPublicIndexUrls includes home, categories, and items', () => {
  const urls = allPublicIndexUrls([{ id: 'x1' }, { id: 'x2' }])
  assert.ok(urls.includes(`${ORIGIN}/`))
  assert.ok(urls.includes(`${ORIGIN}/c/planners-trackers`))
  assert.ok(urls.includes(`${ORIGIN}/item/x1`))
  assert.ok(urls.includes(`${ORIGIN}/item/x2`))
})

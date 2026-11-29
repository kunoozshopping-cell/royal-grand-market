import assert from 'node:assert/strict'
import test from 'node:test'
import { cardSrcSet, resizedMediaUrl } from '../seo/mediaUrl.mjs'

test('supabase object URL becomes render transform', () => {
  const src =
    'https://ytuhvzfgfdreqzwtfndh.supabase.co/storage/v1/object/public/rgm-media/thumbnails/x/photo-1.png'
  const out = resizedMediaUrl(src, { width: 480, quality: 72 })
  assert.match(out, /\/render\/image\/public\/rgm-media\//)
  assert.match(out, /width=480/)
  assert.match(out, /quality=72/)
  assert.equal(out.includes('/object/public/'), false)
})

test('cardSrcSet lists three widths', () => {
  const src =
    'https://ytuhvzfgfdreqzwtfndh.supabase.co/storage/v1/object/public/rgm-media/thumbnails/x/a.png'
  const set = cardSrcSet(src)
  assert.match(set, /320w/)
  assert.match(set, /480w/)
  assert.match(set, /800w/)
})

test('unsplash URL tightens w/q/fm', () => {
  const src = 'https://images.unsplash.com/photo-1?auto=format&fit=crop&w=1400&h=900&q=80'
  const out = resizedMediaUrl(src, { width: 1200, quality: 70 })
  assert.match(out, /w=1200/)
  assert.match(out, /q=70/)
  assert.match(out, /fm=webp/)
})

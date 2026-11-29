import assert from 'node:assert/strict'
import test from 'node:test'
import { publicListings } from '../seo/data.mjs'

/** Mirrors src/imageOptimize.ts thumbnailObjectPath (no Vite env import). */
function thumbnailObjectPath(folderStem, ext, stamp = Date.now()) {
  const clean = folderStem.replace(/[^a-zA-Z0-9._/-]/g, '-').replace(/\/+$/, '')
  const safeExt = ext.replace(/[^a-z0-9]/gi, '') || 'webp'
  return `${clean}-${stamp}.${safeExt}`
}

test('thumbnailObjectPath embeds stamp and safe ext', () => {
  assert.equal(
    thumbnailObjectPath('thumbnails/abc/photo-1', 'webp', 1700000000000),
    'thumbnails/abc/photo-1-1700000000000.webp',
  )
  const nastyExt = 'jpg' + String.fromCharCode(96) + 'evil'
  assert.equal(thumbnailObjectPath('thumbnails/x/cover!!!', nastyExt, 1), 'thumbnails/x/cover----1.jpgevil')
})

test('seo listingImages prefers webp thumbnails for product/og image', () => {
  const desk = {
    'rgm-official-assets': {
      payload: [
        {
          id: 'opt-1',
          title: 'Planner Cover',
          price: 0,
          offer: 'free',
          files: 'PDF',
          fileName: 'planner.pdf',
          fileUrl: 'https://example.com/file.pdf',
          blurb: 'A planner',
          category: 'Planners & trackers',
          thumbnailUrl: 'https://x.supabase.co/storage/v1/object/public/rgm-media/thumbnails/old.png',
          thumbs: [
            'https://x.supabase.co/storage/v1/object/public/rgm-media/thumbnails/old.png',
            'https://x.supabase.co/storage/v1/object/public/rgm-media/thumbnails/opt-1-99.webp',
          ],
        },
      ],
      updatedAt: new Date().toISOString(),
    },
    'rgm-seller-listings': { payload: [], updatedAt: new Date().toISOString() },
    'rgm-shops': {
      payload: [{ name: 'RGM Official', status: 'approved' }],
      updatedAt: new Date().toISOString(),
    },
    'rgm-copyright': { payload: [], updatedAt: new Date().toISOString() },
    'rgm-catalog': { payload: {}, updatedAt: new Date().toISOString() },
    'rgm-seller-holds': { payload: [], updatedAt: new Date().toISOString() },
  }
  const { items } = publicListings(desk)
  assert.ok(items.length >= 1)
  const images = items[0].images || []
  assert.ok(String(images[0]).endsWith('.webp'), 'expected webp first, got ' + images[0])
})

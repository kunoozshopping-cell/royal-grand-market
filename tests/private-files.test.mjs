import assert from 'node:assert/strict'
import test from 'node:test'
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'

const root = resolve(import.meta.dirname, '..')

test('paid deliverables upload to private bucket marker', () => {
  const media = readFileSync(resolve(root, 'src/mediaSync.ts'), 'utf8')
  assert.match(media, /PRIVATE_FILE_PREFIX\s*=\s*['"]rgm-private:\/\//)
  assert.match(media, /function uploadPrivateFile/)
  assert.match(media, /storage\/v1\/object\/rgm-private/)

  const profile = readFileSync(resolve(root, 'src/components/ProfileScreen.tsx'), 'utf8')
  assert.match(profile, /uploadPrivateFile/)

  const ops = readFileSync(resolve(root, 'src/admin/ops.tsx'), 'utf8')
  assert.match(ops, /uploadPrivateFile/)

  const claim = readFileSync(resolve(root, 'supabase/functions/claim-download/index.ts'), 'utf8')
  assert.match(claim, /rgm-private:\/\//)
  assert.match(claim, /fetchPrivateObject/)
})

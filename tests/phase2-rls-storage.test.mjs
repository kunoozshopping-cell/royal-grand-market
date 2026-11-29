import assert from 'node:assert/strict'
import test from 'node:test'
import { readFileSync, existsSync } from 'node:fs'
import { resolve } from 'node:path'

const root = resolve(import.meta.dirname, '..')
const sqlPath = resolve(root, 'supabase/migrations/20261122_phase2_rls_storage.sql')

test('phase2 RLS migration locks desk_documents and storage', () => {
  assert.ok(existsSync(sqlPath))
  const sql = readFileSync(sqlPath, 'utf8')
  assert.match(sql, /desk_documents/)
  assert.match(sql, /desk public read storefront/)
  assert.match(sql, /desk auth write interactive/)
  assert.match(sql, /desk admin full/)
  assert.match(sql, /anon uploads rgm media/)
  assert.match(sql, /rgm-media public read/)
  assert.match(sql, /rgm-private/)
  assert.match(sql, /is_rgm_admin\(\)/)
  assert.equal(/to anon, authenticated[\s\S]{0,80}rgm-home-banners[\s\S]{0,40}for all/i.test(sql), false)
})

test('deletePublicFile uses authenticated bearer, not anon-only', () => {
  const source = readFileSync(resolve(root, 'src/mediaSync.ts'), 'utf8')
  assert.match(source, /storageBearer/)
  assert.match(source, /function deletePublicFile/)
  const deleteBlock = source.slice(source.indexOf('function deletePublicFile'))
  assert.match(deleteBlock, /storageBearer/)
  assert.equal(/Authorization:\s*`Bearer \$\{anon\}`/.test(deleteBlock), false)
})

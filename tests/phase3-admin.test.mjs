import assert from 'node:assert/strict'
import test from 'node:test'
import { readFileSync, existsSync } from 'node:fs'
import { resolve } from 'node:path'

const root = resolve(import.meta.dirname, '..')

test('desk login requires password + MFA helpers; no client owner email allowlist', () => {
  const source = readFileSync(resolve(root, 'src/admin/AdminApp.tsx'), 'utf8')
  const auth = readFileSync(resolve(root, 'src/admin/deskAuth.ts'), 'utf8')
  assert.match(source, /signInWithPassword/)
  assert.match(source, /confirmMfa|verifyTotp/)
  assert.match(source, /DESK_IDLE_MS/)
  assert.equal(/VITE_ADMIN_EMAIL/.test(source), false)
  assert.equal(/ownerEmails|isOwnerEmail|OWNER_EMAIL/.test(source), false)
  assert.equal(/rgm575274@gmail\.com/.test(source), false)
  assert.equal(/Type the owner email to open the desk/.test(source), false)
  assert.match(auth, /rgm_is_admin|from\('admins'\)/)
  assert.match(auth, /mfa\.(enroll|challenge|verify|getAuthenticatorAssuranceLevel)/)
})

test('desk path is non-obvious; retired /admin.html is a stub', () => {
  const deskPath = readFileSync(resolve(root, 'src/admin/deskPath.ts'), 'utf8')
  assert.match(deskPath, /DESK_HTML\s*=\s*['"]ops-vx9m2q7p\.html['"]/)
  assert.ok(existsSync(resolve(root, 'ops-vx9m2q7p.html')))
  assert.equal(existsSync(resolve(root, 'rgm-desk-k7m2x9.html')), false)
  const stub = readFileSync(resolve(root, 'admin.html'), 'utf8')
  assert.match(stub, /Not found/i)
  assert.equal(/src\/admin\/main/.test(stub), false)
})

test('gate clears identity fields and requires MFA helpers', () => {
  const source = readFileSync(resolve(root, 'src/admin/AdminApp.tsx'), 'utf8')
  assert.match(source, /setEmail\(''\)/)
  assert.match(source, /2FA/)
  assert.match(source, /DeskCover/)
  assert.match(source, /mfaSecret|mfa-secret/)
  assert.equal(/Admin email/.test(source), false)
  assert.equal(/Control desk/.test(source), false)
  assert.equal(/rgm575274@gmail\.com/.test(source), false)
})

test('desk cover hides login until one secret word', () => {
  const cover = readFileSync(resolve(root, 'src/admin/DeskCover.tsx'), 'utf8')
  const path = readFileSync(resolve(root, 'src/admin/deskPath.ts'), 'utf8')
  assert.match(cover, /DESK_SECRET_WORD/)
  assert.match(cover, /Service status/)
  assert.match(path, /DESK_SECRET_WORD\s*=\s*['"]diagnostics['"]/)
  assert.equal(/mfa-qr|Authenticator/.test(cover), false)
})

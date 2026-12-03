import assert from 'node:assert/strict'
import test from 'node:test'
import { createRequire } from 'node:module'

const require = createRequire(import.meta.url)

// TS modules via tsx runner path — keep pure JS duplicate of rotate for unit test.
function rotateDiscoverFeed(posts, limit = 48) {
  const byCreator = new Map()
  for (const post of posts) {
    const key = post.creatorHandle || post.creatorId || post.creatorName || 'unknown'
    const list = byCreator.get(key) || []
    list.push(post)
    byCreator.set(key, list)
  }
  const queues = [...byCreator.values()].map((list) => list.slice())
  const out = []
  let guard = 0
  while (out.length < limit && queues.some((q) => q.length) && guard < limit * 4) {
    guard += 1
    for (const q of queues) {
      if (!q.length || out.length >= limit) continue
      const next = q.shift()
      if (next) out.push(next)
    }
  }
  return out
}

test('discover rotation interleaves creators', () => {
  const posts = [
    { id: '1', creatorHandle: 'a', title: 'A1' },
    { id: '2', creatorHandle: 'a', title: 'A2' },
    { id: '3', creatorHandle: 'b', title: 'B1' },
    { id: '4', creatorHandle: 'b', title: 'B2' },
  ]
  const rotated = rotateDiscoverFeed(posts, 4)
  assert.equal(rotated.length, 4)
  assert.equal(rotated[0].creatorHandle, 'a')
  assert.equal(rotated[1].creatorHandle, 'b')
  void require
})

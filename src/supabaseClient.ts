import type { SupabaseClient } from '@supabase/supabase-js'

const url = import.meta.env.VITE_SUPABASE_URL?.trim() ?? ''
const anon = import.meta.env.VITE_SUPABASE_ANON_KEY?.trim() ?? ''

/** Set after the first ensureSupabase() — null until then so the big SDK is not on first paint. */
export let supabase: SupabaseClient | null = null

let booting: Promise<SupabaseClient | null> | null = null

export async function ensureSupabase(): Promise<SupabaseClient | null> {
  if (supabase) return supabase
  if (!url || !anon) return null
  if (!booting) {
    booting = import('@supabase/supabase-js').then(({ createClient }) => {
      supabase = createClient(url, anon, {
        auth: {
          persistSession: true,
          autoRefreshToken: true,
          // Needed so “Continue with Google” can finish after redirect.
          detectSessionInUrl: true,
          flowType: 'pkce',
        },
        realtime: { params: { eventsPerSecond: 4 } },
      })
      return supabase
    })
  }
  return booting
}

const PULL_WAIT_MS = 8000
type PullWaiter<T = unknown> = { resolve: (value: T | undefined) => void }
const pullQueue = new Map<string, PullWaiter[]>()
let pullFlush = 0
const pullMemo = new Map<string, { at: number; value: unknown }>()
const PULL_MEMO_MS = 4000

function takeQueue() {
  const keys = [...pullQueue.keys()]
  const waiters = new Map(pullQueue)
  return { keys, waiters }
}

async function flushPulls() {
  pullFlush = 0
  const client = await ensureSupabase()
  if (!client) {
    const { waiters } = takeQueue()
    pullQueue.clear()
    waiters.forEach((list) => list.forEach((item) => item.resolve(undefined)))
    return
  }
  const { keys, waiters } = takeQueue()
  pullQueue.clear()
  if (keys.length === 0) return
  const controller = typeof AbortController === 'undefined' ? null : new AbortController()
  const timer = controller ? window.setTimeout(() => controller.abort(), PULL_WAIT_MS) : 0
  try {
    const query = client.from('desk_documents').select('key, payload').in('key', keys)
    const { data, error } = controller ? await query.abortSignal(controller.signal) : await query
    if (error || !Array.isArray(data)) {
      keys.forEach((key) => waiters.get(key)?.forEach((item) => item.resolve(undefined)))
      return
    }
    const found = new Map<string, unknown>()
    data.forEach((row) => {
      if (row && typeof row.key === 'string') found.set(row.key, row.payload)
    })
    const now = Date.now()
    keys.forEach((key) => {
      const payload = found.get(key)
      if (payload !== undefined) pullMemo.set(key, { at: now, value: payload })
      waiters.get(key)?.forEach((item) => item.resolve(payload))
    })
  } catch {
    keys.forEach((key) => waiters.get(key)?.forEach((item) => item.resolve(undefined)))
  } finally {
    if (timer) window.clearTimeout(timer)
  }
}

export async function pullDocument<T>(key: string): Promise<T | undefined> {
  const client = await ensureSupabase()
  if (!client) return undefined
  const cached = pullMemo.get(key)
  if (cached && Date.now() - cached.at < PULL_MEMO_MS) return cached.value as T
  return new Promise((resolve) => {
    const list = pullQueue.get(key) ?? []
    list.push({ resolve: resolve as PullWaiter['resolve'] })
    pullQueue.set(key, list)
    if (!pullFlush) pullFlush = window.setTimeout(() => void flushPulls(), 16)
  })
}

export async function pushDocument(key: string, payload: unknown) {
  const client = await ensureSupabase()
  if (!client) return 'Supabase is not connected.'
  pullMemo.delete(key)
  const { error } = await client.from('desk_documents').upsert({ key, payload, updated_at: new Date().toISOString() })
  return error ? error.message || 'The database did not accept it.' : ''
}

export async function publishDocuments(keys: string[]) {
  const client = await ensureSupabase()
  if (!client) return 'Add the Supabase URL and anon key, then restart the app.'
  const rows = keys.flatMap((key) => {
    const raw = localStorage.getItem(key)
    if (raw == null) return []
    try {
      return [{ key, payload: JSON.parse(raw) as unknown, updated_at: new Date().toISOString() }]
    } catch {
      return []
    }
  })
  if (rows.length === 0) return 'Nothing on this desk to send.'
  keys.forEach((key) => pullMemo.delete(key))
  const { error } = await client.from('desk_documents').upsert(rows)
  return error ? error.message : ''
}

export async function adminMember(userId: string) {
  const client = await ensureSupabase()
  if (!client) return false
  const { data: rpc, error: rpcError } = await client.rpc('rgm_is_admin')
  if (!rpcError) return rpc === true
  const { data, error } = await client.from('admins').select('user_id').eq('user_id', userId).maybeSingle()
  return !error && Boolean(data?.user_id)
}

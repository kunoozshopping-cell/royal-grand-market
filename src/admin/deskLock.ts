/** Local lockout after failed console sign-in / 2FA (this browser). */
const STORE = 'rgm-ops-lock'
const MAX_FAILS = 5
const LOCK_MS = 30 * 60 * 1000

type LockState = { fails: number; until: number }

function read(): LockState {
  try {
    const raw = localStorage.getItem(STORE)
    if (!raw) return { fails: 0, until: 0 }
    const parsed = JSON.parse(raw) as LockState
    return {
      fails: Number(parsed.fails) || 0,
      until: Number(parsed.until) || 0,
    }
  } catch {
    return { fails: 0, until: 0 }
  }
}

function write(state: LockState) {
  try {
    localStorage.setItem(STORE, JSON.stringify(state))
  } catch {
    /* ignore */
  }
}

export function deskLockStatus() {
  const state = read()
  const now = Date.now()
  if (state.until > now) {
    const mins = Math.max(1, Math.ceil((state.until - now) / 60000))
    return { locked: true as const, message: `Too many failed attempts. Try again in ${mins} min.` }
  }
  if (state.until && state.until <= now) write({ fails: 0, until: 0 })
  return { locked: false as const, message: '' }
}

export function deskLockFail() {
  const state = read()
  const now = Date.now()
  if (state.until > now) return deskLockStatus()
  const fails = (state.until && state.until <= now ? 0 : state.fails) + 1
  if (fails >= MAX_FAILS) {
    write({ fails, until: now + LOCK_MS })
    return {
      locked: true as const,
      message: 'Too many failed attempts. Access locked for 30 minutes.',
    }
  }
  write({ fails, until: 0 })
  return {
    locked: false as const,
    message: `Sign-in failed. ${MAX_FAILS - fails} attempts left before lock.`,
  }
}

export function deskLockClear() {
  write({ fails: 0, until: 0 })
}

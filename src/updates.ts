import { useLive } from './control'

export const updatesKey = 'rgm-app-updates'

export type AppUpdate = {
  id: string
  title: string
  body: string
  at: string
}

export const emptyUpdates: AppUpdate[] = []

const seenKey = 'rgm-updates-seen'

export function useAppUpdates() {
  const rows = useLive(updatesKey, emptyUpdates)
  return Array.isArray(rows) ? rows : emptyUpdates
}

export function readUpdatesSeen() {
  return localStorage.getItem(seenKey) || ''
}

export function markUpdatesSeen(at: string) {
  if (!at) return
  localStorage.setItem(seenKey, at)
}

export function unreadUpdates(rows: AppUpdate[]) {
  const seen = readUpdatesSeen()
  if (!seen) return rows.length
  return rows.filter((item) => item.at > seen).length
}

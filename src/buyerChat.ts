import { readJson, useLive, writeJson } from './control'
import { uploadPublicFile } from './mediaSync'
import { supabase } from './supabaseClient'

export const buyerChatKey = 'rgm-buyer-chats'

export type BuyerMessage = {
  id: string
  threadId: string
  buyerEmail: string
  seller: string
  listingId: string
  title: string
  from: 'buyer' | 'seller'
  text: string
  fileName?: string
  fileUrl?: string
  at: string
}

export function threadIdFor(email: string, seller: string, listingId: string) {
  return `${email.trim().toLowerCase()}|${seller.trim().toLowerCase()}|${listingId}`
}

export function useBuyerChat() {
  const rows = useLive(buyerChatKey, [] as BuyerMessage[])
  return Array.isArray(rows) ? rows : []
}

export async function postBuyerMessage(message: Omit<BuyerMessage, 'id' | 'at' | 'threadId'> & { id?: string; threadId?: string }) {
  const full: BuyerMessage = {
    ...message,
    id: message.id ?? `msg-${Date.now()}`,
    threadId: message.threadId ?? threadIdFor(message.buyerEmail, message.seller, message.listingId),
    buyerEmail: message.buyerEmail.trim().toLowerCase(),
    at: new Date().toISOString(),
  }
  if (!full.text.trim() && !full.fileName) return full
  const saved = readJson<BuyerMessage[]>(buyerChatKey, [])
  const local = Array.isArray(saved) ? saved : []
  let next = [full, ...local.filter((item) => item.id !== full.id)]
  if (supabase) {
    const { data } = await supabase.from('desk_documents').select('payload').eq('key', buyerChatKey).maybeSingle()
    const remote = Array.isArray(data?.payload) ? (data.payload as BuyerMessage[]) : []
    const seen = new Set<string>()
    next = [full, ...remote, ...local].filter((item) => {
      if (seen.has(item.id)) return false
      seen.add(item.id)
      return true
    })
    await supabase.from('desk_documents').upsert({
      key: buyerChatKey,
      payload: next,
      updated_at: new Date().toISOString(),
    })
  }
  writeJson(buyerChatKey, next)
  window.dispatchEvent(new StorageEvent('storage', { key: buyerChatKey }))
  return full
}

export async function attachBuyerFile(file: File) {
  const url = await uploadPublicFile(`chats/${Date.now()}-${file.name}`, file, file.type || 'application/octet-stream')
  return { fileName: file.name, fileUrl: url }
}

import { readJson, useLive, writeJson } from './control'
import { shopsKey, starterSales } from './governance'
import type { Purchase } from './paypal'
import { supabase } from './supabaseClient'

export const sellerMailKey = 'rgm-seller-mail'

export type SellerLetter = {
  id: string
  shop: string
  email: string
  kind: 'note' | 'tip' | 'first-sale' | 'warning'
  title: string
  text: string
  at: string
}

export function useSellerMail() {
  const rows = useLive(sellerMailKey, [] as SellerLetter[])
  return Array.isArray(rows) ? rows : []
}

export async function postSellerLetter(letter: Omit<SellerLetter, 'id' | 'at'> & { id?: string }) {
  const full: SellerLetter = {
    id: letter.id ?? `mail-${Date.now()}`,
    shop: letter.shop,
    email: letter.email.trim().toLowerCase(),
    kind: letter.kind,
    title: letter.title.trim(),
    text: letter.text.trim(),
    at: new Date().toISOString(),
  }
  if (!full.shop || !full.title || !full.text) return full
  const saved = readJson<SellerLetter[]>(sellerMailKey, [])
  const local = Array.isArray(saved) ? saved : []
  let next = [full, ...local.filter((item) => item.id !== full.id)]
  if (supabase) {
    const { data } = await supabase.from('desk_documents').select('payload').eq('key', sellerMailKey).maybeSingle()
    const remote = Array.isArray(data?.payload) ? (data.payload as SellerLetter[]) : []
    const seen = new Set<string>()
    next = [full, ...remote, ...local].filter((item) => {
      if (seen.has(item.id)) return false
      seen.add(item.id)
      return true
    })
    await supabase.from('desk_documents').upsert({
      key: sellerMailKey,
      payload: next,
      updated_at: new Date().toISOString(),
    })
  }
  writeJson(sellerMailKey, next)
  window.dispatchEvent(new StorageEvent('storage', { key: sellerMailKey }))
  if (full.email) void sendSellerEmail(full)
  return full
}

export async function warnCopyrightSeller(item: {
  id: string
  title: string
  kind: 'video' | 'template'
  owner: string
}) {
  const name = item.owner.trim().toLowerCase()
  const shops = readJson<{ name: string; email?: string; channelName?: string }[]>(shopsKey, [])
  const shop = (Array.isArray(shops) ? shops : []).find((row) => {
    const shopName = row.name.trim().toLowerCase()
    const channel = (row.channelName ?? '').trim().toLowerCase()
    return shopName === name || channel === name || (row.email ?? '').trim().toLowerCase() === name
  })
  const email = (shop?.email ?? '').trim().toLowerCase()
  const label = item.kind === 'video' ? 'video' : 'template'
  return postSellerLetter({
    id: `copyright-${item.id}`,
    shop: shop?.name || item.owner,
    email,
    kind: 'warning',
    title: 'Copyright warning',
    text: `Your ${label} “${item.title}” was removed from Royal Grand Market for copyright. It is no longer live on Buy, Shorts, or Long. Do not upload the same file again. Repeated copyright can close the shop or channel and can put the whole site at risk.`,
  })
}

export async function noteFirstSale(order: Purchase, earlier: Purchase[]) {
  if (order.listingId === 'rgm-shop-year' || order.refunded || order.amount <= 0) return
  const name = order.seller.trim().toLowerCase()
  const alreadySold =
    earlier.some((item) => item.seller.trim().toLowerCase() === name && !item.refunded && item.listingId !== 'rgm-shop-year' && item.id !== order.id) ||
    starterSales.some((item) => item.seller.trim().toLowerCase() === name && !item.refunded)
  if (alreadySold) return
  const shops = readJson<{ name: string; email?: string }[]>(shopsKey, [])
  const shop = (Array.isArray(shops) ? shops : []).find((item) => item.name.trim().toLowerCase() === name)
  const email = shop?.email ?? ''
  await postSellerLetter({
    id: `first-${order.id}`,
    shop: order.seller,
    email,
    kind: 'first-sale',
    title: 'Your first sale',
    text: `Someone just bought ${order.title}. This is the first sale in your shop, and it is a quiet, good beginning. Thank you for trusting Royal Grand Market with your work. Keep the file clear, be kind to the buyer, and leave room for the next one. We are glad you are here.`,
  })
}

export async function sendUserNotice(email: string, subject: string, text: string) {
  const to = email.trim().toLowerCase()
  const title = subject.trim()
  const body = text.trim()
  if (!to.includes('@') || !to.includes('.') || !title || !body) return 'Add an email, a subject, and the message.'
  const sent = await sendSellerEmail({
    id: `notice-${Date.now()}`,
    shop: 'RGM',
    email: to,
    kind: 'note',
    title,
    text: body,
    at: new Date().toISOString(),
  })
  return sent ? 'The message was sent to that email.' : 'The message was not sent. The email service is not connected yet.'
}

async function sendSellerEmail(letter: SellerLetter) {
  const url = import.meta.env.VITE_SUPABASE_URL?.trim()
  const key = import.meta.env.VITE_SUPABASE_ANON_KEY?.trim()
  if (!url || !key) return false
  try {
    const response = await fetch(`${url}/functions/v1/seller-mail`, {
      method: 'POST',
      headers: { 'content-type': 'application/json', apikey: key, authorization: `Bearer ${key}` },
      body: JSON.stringify({ to: letter.email, subject: letter.title, text: letter.text }),
    })
    if (!response.ok) return false
    const body = (await response.json()) as { sent?: boolean }
    return Boolean(body.sent)
  } catch {
    return false
  }
}

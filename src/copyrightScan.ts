import { readJson, writeJson } from './control'
import { shopsKey, type ShopRecord } from './governance'
import { pushDocument, supabase } from './supabaseClient'

/** Internal scan list only — never shown as marketplace branding in the UI. */
const PROTECTED_TERMS = [
  'disney',
  'marvel',
  'pixar',
  'star wars',
  'lucasfilm',
  'nike',
  'adidas',
  'gucci',
  'louis vuitton',
  'chanel',
  'prada',
  'hermes',
  'rolex',
  'netflix',
  'warner bros',
  'warner brothers',
  'universal studios',
  'paramount',
  'sony pictures',
  'dreamworks',
  'hbo',
  'disney plus',
  'apple',
  'iphone',
  'ipad',
  'macos',
  'microsoft',
  'windows 11',
  'xbox',
  'playstation',
  'nintendo',
  'pokemon',
  'harry potter',
  'hogwarts',
  'batman',
  'superman',
  'spiderman',
  'spider-man',
  'avengers',
  'iron man',
  'coca cola',
  'coca-cola',
  'pepsi',
  'mcdonalds',
  "mcdonald's",
  'starbucks',
  // Canva / Envato are listing platforms RGM sellers use — do not block their names in titles or template URLs.
  'envato elements',
  'shutterstock',
  'getty images',
  'adobe stock',
  'freepik premium',
  'fortnite',
  'minecraft',
  'roblox',
  'tiktok logo',
  'instagram logo',
  'facebook logo',
  'youtube logo',
  'whatsapp logo',
  'chatgpt',
  'openai',
  'midjourney',
  'lego',
  'barbie',
  'hello kitty',
  'sanrio',
  'nasa logo',
  'olympics',
  'fifa',
  'premier league',
  'nba',
  'nfl',
  'mlb',
]

export const COPYRIGHT_BLOCK_MESSAGE = 'Trademark Restricted: Brand names cannot be used on RGM.'

export type CopyrightScanInput = {
  title?: string
  description?: string
  tags?: string[] | string
  fileName?: string
  blurb?: string
  metadata?: string
}

export type CopyrightScanHit = {
  blocked: boolean
  keywords: string[]
  message: string
}

const FLAG_LIMIT = 3

function normalize(text: string) {
  return text
    .toLowerCase()
    .replace(/[_\-.]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
}

function stripUrls(text: string) {
  return text.replace(/https?:\/\/\S+/gi, ' ')
}

function haystackOf(input: CopyrightScanInput) {
  const tags = Array.isArray(input.tags) ? input.tags.join(' ') : input.tags || ''
  // Never scan raw https links — Canva/Drive URLs were falsely blocking listings.
  const fileStem = stripUrls(input.fileName || '').replace(/\.[^.]+$/, '')
  const fileName = stripUrls(input.fileName || '')
  return normalize(
    stripUrls([input.title, input.description, input.blurb, tags, fileStem, fileName, input.metadata].filter(Boolean).join(' ')),
  )
}

export function scanCopyrightText(input: CopyrightScanInput): CopyrightScanHit {
  const haystack = haystackOf(input)
  if (!haystack) return { blocked: false, keywords: [], message: '' }
  const found = new Set<string>()
  for (const term of PROTECTED_TERMS) {
    const needle = normalize(term)
    if (!needle) continue
    if (needle.includes(' ')) {
      if (haystack.includes(needle)) found.add(term)
      continue
    }
    const pattern = new RegExp(`(^|[^a-z0-9])${needle.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}([^a-z0-9]|$)`, 'i')
    if (pattern.test(haystack)) found.add(term)
  }
  const keywords = [...found]
  return {
    blocked: keywords.length > 0,
    keywords,
    message: keywords.length > 0 ? COPYRIGHT_BLOCK_MESSAGE : '',
  }
}

export async function logCopyrightFlag(entry: {
  attemptedTitle: string
  flaggedKeywords: string[]
  shopName?: string
  email?: string
  source: 'seller' | 'official'
}) {
  const title = entry.attemptedTitle.trim().slice(0, 200) || 'Untitled'
  const keywords = entry.flaggedKeywords.map((item) => item.trim()).filter(Boolean).slice(0, 40)
  let userId: string | null = null
  if (supabase) {
    const session = await supabase.auth.getSession()
    userId = session.data.session?.user.id ?? null
    await supabase.from('copyright_flagged_logs').insert({
      user_id: userId,
      shop_name: (entry.shopName || '').trim().slice(0, 120) || null,
      email: (entry.email || '').trim().toLowerCase().slice(0, 160) || null,
      attempted_title: title,
      flagged_keywords: keywords,
      source: entry.source,
    })
  }
  if (entry.source === 'seller' && (entry.shopName || entry.email)) {
    await maybeFlagSellerShop(entry.shopName || '', entry.email || '')
  }
  return { userId, keywords }
}

async function countSellerFlags(shopName: string, email: string) {
  if (!supabase) return 0
  const shop = shopName.trim()
  const mail = email.trim().toLowerCase()
  let query = supabase.from('copyright_flagged_logs').select('id', { count: 'exact', head: true }).eq('source', 'seller')
  if (mail) query = query.eq('email', mail)
  else if (shop) query = query.ilike('shop_name', shop)
  else return 0
  const { count } = await query
  return count ?? 0
}

async function maybeFlagSellerShop(shopName: string, email: string) {
  const strikes = await countSellerFlags(shopName, email)
  if (strikes < FLAG_LIMIT) return
  const shops = readJson<ShopRecord[]>(shopsKey, [])
  const rows = Array.isArray(shops) ? shops : []
  const mail = email.trim().toLowerCase()
  const name = shopName.trim().toLowerCase()
  let changed = false
  const next = rows.map((shop) => {
    const match =
      (name && shop.name.trim().toLowerCase() === name) ||
      (mail && (shop.email ?? '').trim().toLowerCase() === mail)
    if (!match || shop.status === 'flagged' || shop.status === 'blocked') return shop
    changed = true
    return {
      ...shop,
      status: 'flagged' as const,
      reason: 'Flagged / Under Review · repeated copyright warnings',
      log: [
        ...shop.log,
        {
          at: new Date().toISOString(),
          action: 'flagged',
          reason: 'Repeated copyright warnings',
        },
      ],
    }
  })
  if (!changed) return
  writeJson(shopsKey, next)
  window.dispatchEvent(new StorageEvent('storage', { key: shopsKey }))
  await pushDocument(shopsKey, next)
}

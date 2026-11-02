import { shopCountries } from './countries'

const aliases: Record<string, string> = {
  'united states of america': 'United States',
  usa: 'United States',
  'u.s.a.': 'United States',
  'great britain': 'United Kingdom',
  uk: 'United Kingdom',
  'republic of korea': 'South Korea',
  'korea, republic of': 'South Korea',
  'russian federation': 'Russia',
  czechia: 'Czech Republic',
  türkiye: 'Turkey',
  turkiye: 'Turkey',
  'viet nam': 'Vietnam',
  ksa: 'Saudi Arabia',
  'kingdom of saudi arabia': 'Saudi Arabia',
  uae: 'United Arab Emirates',
}

export function matchShopCountry(label: string) {
  const typed = label.trim().toLowerCase()
  if (!typed) return ''
  if (aliases[typed]) return aliases[typed]
  const exact = shopCountries.find((item) => item.name.toLowerCase() === typed)
  if (exact) return exact.name
  const loose = shopCountries.find((item) => typed.includes(item.name.toLowerCase()))
  return loose?.name ?? ''
}

const codes: Record<string, string> = {
  SA: 'Saudi Arabia',
  PK: 'Pakistan',
  AE: 'United Arab Emirates',
  QA: 'Qatar',
  KW: 'Kuwait',
  BH: 'Bahrain',
  OM: 'Oman',
  US: 'United States',
  GB: 'United Kingdom',
  IN: 'India',
}

export async function readIpCountry() {
  const fromGeo = await readPlace('https://get.geojs.io/v1/ip/geo.json')
  if (fromGeo) return fromGeo
  return readPlace('https://ipwho.is/')
}

async function readPlace(url: string) {
  try {
    const response = await fetch(url)
    if (!response.ok) return ''
    const payload = (await response.json()) as Record<string, unknown>
    const code = typeof payload.country_code === 'string' ? codes[payload.country_code.toUpperCase()] : ''
    if (code) return code
    for (const field of ['country', 'name']) {
      const value = payload[field]
      if (typeof value === 'string') {
        const match = matchShopCountry(value)
        if (match) return match
      }
    }
  } catch {
    return ''
  }
  return ''
}

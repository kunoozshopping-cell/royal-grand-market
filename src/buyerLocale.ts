import { useSyncExternalStore } from 'react'
import { shopCountries } from './countries'
import { readIpCountry } from './ipCountry'

export type BuyerLanguage = 'en' | 'ar' | 'ur' | 'fr' | 'es' | 'hi'

export type BuyerCurrency =
  | 'USD'
  | 'EUR'
  | 'GBP'
  | 'SAR'
  | 'AED'
  | 'PKR'
  | 'INR'
  | 'CAD'
  | 'AUD'
  | 'EGP'
  | 'TRY'
  | 'BRL'
  | 'MXN'
  | 'JPY'
  | 'CNY'
  | 'NGN'
  | 'ZAR'
  | 'SGD'

type LocaleState = {
  language: BuyerLanguage
  currency: BuyerCurrency
}

const STORE = 'rgm-buyer-locale'
const listeners = new Set<() => void>()

/** Approx FX vs USD for display only. Checkout stays USD via PayPal. */
export const DISPLAY_RATES: Record<BuyerCurrency, number> = {
  USD: 1,
  EUR: 0.92,
  GBP: 0.79,
  SAR: 3.75,
  AED: 3.67,
  PKR: 278,
  INR: 84,
  CAD: 1.36,
  AUD: 1.52,
  EGP: 49,
  TRY: 34,
  BRL: 5.5,
  MXN: 19,
  JPY: 149,
  CNY: 7.2,
  NGN: 1550,
  ZAR: 18,
  SGD: 1.32,
}

export const CURRENCY_OPTIONS: { code: BuyerCurrency; label: string }[] = [
  { code: 'USD', label: 'USD · US Dollar' },
  { code: 'EUR', label: 'EUR · Euro' },
  { code: 'GBP', label: 'GBP · British Pound' },
  { code: 'SAR', label: 'SAR · Saudi Riyal' },
  { code: 'AED', label: 'AED · UAE Dirham' },
  { code: 'PKR', label: 'PKR · Pakistani Rupee' },
  { code: 'INR', label: 'INR · Indian Rupee' },
  { code: 'CAD', label: 'CAD · Canadian Dollar' },
  { code: 'AUD', label: 'AUD · Australian Dollar' },
  { code: 'EGP', label: 'EGP · Egyptian Pound' },
  { code: 'TRY', label: 'TRY · Turkish Lira' },
  { code: 'BRL', label: 'BRL · Brazilian Real' },
  { code: 'MXN', label: 'MXN · Mexican Peso' },
  { code: 'JPY', label: 'JPY · Japanese Yen' },
  { code: 'CNY', label: 'CNY · Chinese Yuan' },
  { code: 'NGN', label: 'NGN · Nigerian Naira' },
  { code: 'ZAR', label: 'ZAR · South African Rand' },
  { code: 'SGD', label: 'SGD · Singapore Dollar' },
]

export const LANGUAGE_OPTIONS: { code: BuyerLanguage; label: string; dir: 'ltr' | 'rtl' }[] = [
  { code: 'en', label: 'English', dir: 'ltr' },
  { code: 'ar', label: 'العربية', dir: 'rtl' },
  { code: 'ur', label: 'اردو', dir: 'rtl' },
  { code: 'fr', label: 'Français', dir: 'ltr' },
  { code: 'es', label: 'Español', dir: 'ltr' },
  { code: 'hi', label: 'हिन्दी', dir: 'ltr' },
]

const dict: Record<BuyerLanguage, Record<string, string>> = {
  en: {
    'nav.home': 'Home',
    'nav.affiliate': 'Affiliate',
    'nav.shorts': 'Shorts',
    'nav.long': 'Long',
    'nav.shop': 'Buy',
    'nav.profile': 'Profile',
    'hero.brand': 'Royal Grand Market',
    'hero.title': 'Create more. Pay less.',
    'hero.lead': 'Premium digital files for creators — t-shirts, mugs, planners & wall art, instant download worldwide.',
    'hero.point1': 'High quality designs',
    'hero.point2': 'Instant download',
    'hero.point3': 'Commercial use',
    'hero.cta': 'Explore our collection',
    'buy.eyebrow': 'Royal Grand Market · Worldwide',
    'buy.title': 'Create more. Pay less.',
    'buy.lead': 'Premium digital files for creators — t-shirts, mugs, planners, templates & wall art with instant download.',
    'buy.point1': 'High quality designs',
    'buy.point2': 'Instant download',
    'buy.point3': 'Commercial use',
    'common.free': 'Free',
    'common.currency': 'Currency',
    'common.language': 'Language',
    'common.locale': 'Language & currency',
    'pay.note': 'Prices shown in your currency. PayPal checkout is charged in USD.',
    'pay.pay': 'Pay',
  },
  ar: {
    'nav.home': 'الرئيسية',
    'nav.affiliate': 'Affiliate',
    'nav.shorts': 'شورتس',
    'nav.long': 'فيديو',
    'nav.shop': 'تسوق',
    'nav.profile': 'حسابي',
    'hero.brand': 'رويال جراند ماركت',
    'hero.title': 'أنجز أكثر. ادفع أقل.',
    'hero.lead': 'ملفات رقمية مميزة للمبدعين — قمصان، أكواب، مخططات وفن جداري مع تنزيل فوري حول العالم.',
    'hero.point1': 'تصاميم عالية الجودة',
    'hero.point2': 'تنزيل فوري',
    'hero.point3': 'استخدام تجاري',
    'hero.cta': 'استكشف المجموعة',
    'buy.eyebrow': 'رويال جراند ماركت · عالمي',
    'buy.title': 'أنجز أكثر. ادفع أقل.',
    'buy.lead': 'ملفات رقمية مميزة — قمصان، أكواب، مخططات وقوالب مع تنزيل فوري.',
    'buy.point1': 'تصاميم عالية الجودة',
    'buy.point2': 'تنزيل فوري',
    'buy.point3': 'استخدام تجاري',
    'common.free': 'مجاني',
    'common.currency': 'العملة',
    'common.language': 'اللغة',
    'common.locale': 'اللغة والعملة',
    'pay.note': 'الأسعار بعملتك. الدفع عبر PayPal يتم بالدولار الأمريكي.',
    'pay.pay': 'ادفع',
  },
  ur: {
    'nav.home': 'ہوم',
    'nav.affiliate': 'Affiliate',
    'nav.shorts': 'شارٹس',
    'nav.long': 'لانگ',
    'nav.shop': 'خریدیں',
    'nav.profile': 'پروفائل',
    'hero.brand': 'رائل گرینڈ مارکیٹ',
    'hero.title': 'زیادہ بنائیں۔ کم ادا کریں۔',
    'hero.lead': 'کریئیٹرز کے لیے پریمیم ڈیجیٹل فائلز — ٹی شرٹ، مگ، پلانر اور وال آرٹ، دنیا بھر میں فوری ڈاؤن لوڈ۔',
    'hero.point1': 'اعلیٰ معیار کے ڈیزائن',
    'hero.point2': 'فوری ڈاؤن لوڈ',
    'hero.point3': 'کمرشل استعمال',
    'hero.cta': 'کلیکشن دیکھیں',
    'buy.eyebrow': 'رائل گرینڈ مارکیٹ · دنیا بھر',
    'buy.title': 'زیادہ بنائیں۔ کم ادا کریں۔',
    'buy.lead': 'پریمیم ڈیجیٹل فائلز — ٹی شرٹ، مگ، پلانر اور ٹیمپلیٹس فوری ڈاؤن لوڈ کے ساتھ۔',
    'buy.point1': 'اعلیٰ معیار کے ڈیزائن',
    'buy.point2': 'فوری ڈاؤن لوڈ',
    'buy.point3': 'کمرشل استعمال',
    'common.free': 'مفت',
    'common.currency': 'کرنسی',
    'common.language': 'زبان',
    'common.locale': 'زبان اور کرنسی',
    'pay.note': 'قیمت آپ کی کرنسی میں دکھائی جاتی ہے۔ PayPal چارج USD میں ہوتا ہے۔',
    'pay.pay': 'ادائیگی',
  },
  fr: {
    'nav.home': 'Accueil',
    'nav.affiliate': 'Affiliate',
    'nav.shorts': 'Shorts',
    'nav.long': 'Long',
    'nav.shop': 'Acheter',
    'nav.profile': 'Profil',
    'hero.brand': 'Royal Grand Market',
    'hero.title': 'Créez plus. Payez moins.',
    'hero.lead': 'Fichiers numériques premium pour créateurs — t-shirts, mugs, planners et wall art, téléchargement instantané.',
    'hero.point1': 'Designs de haute qualité',
    'hero.point2': 'Téléchargement instantané',
    'hero.point3': 'Usage commercial',
    'hero.cta': 'Explorer la collection',
    'buy.eyebrow': 'Royal Grand Market · Mondial',
    'buy.title': 'Créez plus. Payez moins.',
    'buy.lead': 'Fichiers numériques premium — t-shirts, mugs, planners et modèles en téléchargement instantané.',
    'buy.point1': 'Designs de haute qualité',
    'buy.point2': 'Téléchargement instantané',
    'buy.point3': 'Usage commercial',
    'common.free': 'Gratuit',
    'common.currency': 'Devise',
    'common.language': 'Langue',
    'common.locale': 'Langue et devise',
    'pay.note': 'Prix affichés dans votre devise. Le paiement PayPal est en USD.',
    'pay.pay': 'Payer',
  },
  es: {
    'nav.home': 'Inicio',
    'nav.affiliate': 'Affiliate',
    'nav.shorts': 'Shorts',
    'nav.long': 'Largos',
    'nav.shop': 'Comprar',
    'nav.profile': 'Perfil',
    'hero.brand': 'Royal Grand Market',
    'hero.title': 'Crea más. Paga menos.',
    'hero.lead': 'Archivos digitales premium para creadores — camisetas, tazas, planners y arte mural, descarga instantánea.',
    'hero.point1': 'Diseños de alta calidad',
    'hero.point2': 'Descarga instantánea',
    'hero.point3': 'Uso comercial',
    'hero.cta': 'Explorar la colección',
    'buy.eyebrow': 'Royal Grand Market · Mundial',
    'buy.title': 'Crea más. Paga menos.',
    'buy.lead': 'Archivos digitales premium — camisetas, tazas, planners y plantillas con descarga instantánea.',
    'buy.point1': 'Diseños de alta calidad',
    'buy.point2': 'Descarga instantánea',
    'buy.point3': 'Uso comercial',
    'common.free': 'Gratis',
    'common.currency': 'Moneda',
    'common.language': 'Idioma',
    'common.locale': 'Idioma y moneda',
    'pay.note': 'Precios en tu moneda. El pago con PayPal se cobra en USD.',
    'pay.pay': 'Pagar',
  },
  hi: {
    'nav.home': 'होम',
    'nav.affiliate': 'Affiliate',
    'nav.shorts': 'शॉर्ट्स',
    'nav.long': 'लॉन्ग',
    'nav.shop': 'खरीदें',
    'nav.profile': 'प्रोफ़ाइल',
    'hero.brand': 'रॉयल ग्रैंड मार्केट',
    'hero.title': 'ज़्यादा बनाएँ। कम भुगतान करें।',
    'hero.lead': 'क्रिएटर्स के लिए प्रीमियम डिजिटल फ़ाइलें — टी-शर्ट, मग, प्लानर और वॉल आर्ट, दुनिया भर में तुरंत डाउनलोड।',
    'hero.point1': 'उच्च गुणवत्ता डिज़ाइन',
    'hero.point2': 'तुरंत डाउनलोड',
    'hero.point3': 'व्यावसायिक उपयोग',
    'hero.cta': 'कलेक्शन देखें',
    'buy.eyebrow': 'रॉयल ग्रैंड मार्केट · विश्वव्यापी',
    'buy.title': 'ज़्यादा बनाएँ। कम भुगतान करें।',
    'buy.lead': 'प्रीमियम डिजिटल फ़ाइलें — टी-शर्ट, मग, प्लानर और टेम्पलेट तुरंत डाउनलोड के साथ।',
    'buy.point1': 'उच्च गुणवत्ता डिज़ाइन',
    'buy.point2': 'तुरंत डाउनलोड',
    'buy.point3': 'व्यावसायिक उपयोग',
    'common.free': 'मुफ़्त',
    'common.currency': 'मुद्रा',
    'common.language': 'भाषा',
    'common.locale': 'भाषा और मुद्रा',
    'pay.note': 'कीमत आपकी मुद्रा में दिखती है। PayPal चार्ज USD में होता है।',
    'pay.pay': 'भुगतान',
  },
}

function isCurrency(value: string): value is BuyerCurrency {
  return value in DISPLAY_RATES
}

function isLanguage(value: string): value is BuyerLanguage {
  return value in dict
}

function readStore(): LocaleState {
  try {
    const raw = localStorage.getItem(STORE)
    if (!raw) return { language: 'en', currency: 'USD' }
    const parsed = JSON.parse(raw) as Partial<LocaleState>
    return {
      language: isLanguage(String(parsed.language || '')) ? (parsed.language as BuyerLanguage) : 'en',
      currency: isCurrency(String(parsed.currency || '')) ? (parsed.currency as BuyerCurrency) : 'USD',
    }
  } catch {
    return { language: 'en', currency: 'USD' }
  }
}

let state: LocaleState = typeof window === 'undefined' ? { language: 'en', currency: 'USD' } : readStore()

function writeStore(next: LocaleState) {
  state = next
  try {
    localStorage.setItem(STORE, JSON.stringify(next))
  } catch {
    /* ignore */
  }
  applyDocumentDir(next.language)
  listeners.forEach((fn) => fn())
}

function applyDocumentDir(language: BuyerLanguage) {
  if (typeof document === 'undefined') return
  const meta = LANGUAGE_OPTIONS.find((row) => row.code === language)
  document.documentElement.lang = language
  document.documentElement.dir = meta?.dir ?? 'ltr'
}

export function getBuyerLocale() {
  return state
}

export function setBuyerLanguage(language: BuyerLanguage) {
  writeStore({ ...state, language })
}

export function setBuyerCurrency(currency: BuyerCurrency) {
  writeStore({ ...state, currency })
}

export function t(key: string) {
  return dict[state.language][key] || dict.en[key] || key
}

export function formatMoney(amountUsd: number) {
  const currency = state.currency
  const rate = DISPLAY_RATES[currency] || 1
  const converted = Number(amountUsd) * rate
  const zeroDecimal = currency === 'JPY'
  try {
    return new Intl.NumberFormat(state.language === 'en' ? 'en-US' : state.language, {
      style: 'currency',
      currency,
      maximumFractionDigits: zeroDecimal || converted >= 1000 ? 0 : 2,
      minimumFractionDigits: zeroDecimal || converted >= 1000 ? 0 : converted % 1 === 0 ? 0 : 2,
    }).format(converted)
  } catch {
    return `${currency} ${Math.round(converted).toLocaleString()}`
  }
}

export function useBuyerLocale() {
  return useSyncExternalStore(
    (onStoreChange) => {
      listeners.add(onStoreChange)
      return () => listeners.delete(onStoreChange)
    },
    () => state,
    () => state,
  )
}

/** Detect currency once from IP when user has not chosen yet. */
export async function preferCurrencyFromIp() {
  try {
    const chosen = localStorage.getItem(STORE)
    if (chosen) return
  } catch {
    /* continue */
  }
  const country = await readIpCountry()
  if (!country) return
  const market = shopCountries.find((row) => row.name === country)
  const code = market?.currency
  if (code && isCurrency(code)) {
    writeStore({ ...state, currency: code })
  }
}

if (typeof window !== 'undefined') {
  applyDocumentDir(state.language)
}

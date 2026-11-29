/** Client copy of seo/trustPages.mjs — keep labels/slugs in sync. */

export const DRAFT_BANNER =
  'Draft — review before relying on it. Have a legal professional check these pages before you treat them as binding policy.'

/** Legal policy pages live under Profile → Account settings (not the public footer). */
export const FOOTER_LINKS = [
  { href: '/about', label: 'About' },
  { href: '/contact', label: 'Contact' },
  { href: '/license', label: 'License' },
  { href: '/sell', label: 'Sell on RGM' },
] as const

export type TrustSlug = 'about' | 'contact' | 'license' | 'privacy' | 'terms' | 'refund' | 'sell'

export const TRUST_PAGES: Record<
  TrustSlug,
  { slug: TrustSlug; title: string; h1: string; sections: string[] }
> = {
  about: {
    slug: 'about',
    title: 'About Royal Grand Market',
    h1: 'About Royal Grand Market',
    sections: [
      'Royal Grand Market (RGM) is an online shop for digital downloads: printable planners, social templates, SVG graphics, and faceless video / B-roll packs.',
      'Buyers get instant downloads after unlock. Sellers list files through an approved shop. RGM Official also publishes house files.',
      'We are a small digital marketplace. We do not invent company registration numbers or street addresses here.',
      'Legal entity / registered address: TODO — add your official business details when ready.',
      'Phone: TODO — add a public phone only if you want calls.',
      DRAFT_BANNER,
    ],
  },
  contact: {
    slug: 'contact',
    title: 'Contact Royal Grand Market',
    h1: 'Contact',
    sections: [
      'For account, order, license, or listing questions, email us at shakeelabibi3038@gmail.com. This address is shown only on this Contact page.',
      'WhatsApp: TODO — paste your public WhatsApp number or wa.me link here when ready.',
      'Business name on invoices and policies: Royal Grand Market (RGM), website royalgrandmarket.com.',
      'Registered office / company ID: TODO — do not invent legal entity details.',
      'We aim to reply within a few business days. Include your order id or listing title when you write.',
      DRAFT_BANNER,
    ],
  },
  license: {
    slug: 'license',
    title: 'License guide | Royal Grand Market',
    h1: 'License guide',
    sections: [
      'Every listing states its own license. That text on the product page is what you buy. This page is a plain-language guide, not a substitute for the listing license.',
      'Personal use: for your own projects, school work, or private prints. Do not sell the file as-is, do not claim you made the original design, and do not put the raw file in a public free dump.',
      'Commercial use: when the listing says Commercial (or similar), you may use the file in paid client work or products you sell, within the limits written on that listing. You still may not resell the raw template file itself unless the listing says you can.',
      'Social-media use: watermarks and demos on RGM are for preview. After unlock, use the deliverable under that listing’s license for posts, Shorts, or Reels if the license allows. Do not upload the watermarked demo as your final post.',
      'PLR / MRR: some Educational & MRR/PLR listings allow resale or redistribution. Only treat a file as PLR/MRR if that listing says so.',
      'Sellers must only upload files they have the right to sell. Buyers must follow the license on the listing they purchased.',
      DRAFT_BANNER,
    ],
  },
  privacy: {
    slug: 'privacy',
    title: 'Privacy policy | Royal Grand Market',
    h1: 'Privacy policy',
    sections: [
      'Royal Grand Market (RGM) runs royalgrandmarket.com. This policy describes what we collect when you use the site.',
      'Account. When you create an account we collect your name, email address, and password. A session may be kept in your browser.',
      'Library and editor. Designs you keep in the free editor on this device stay on this device unless a feature clearly sends them elsewhere.',
      'Shop and films. If you open a shop or post a film, we store the public name, files, and listing text so buyers can see them.',
      'Orders. A payment record may keep the template, amount, buyer email, and refund status.',
      'Payments. Template payments may be processed by a payment partner (merchant of record). RGM does not store your full card number.',
      'Payouts. Seller payout details you add are used only to pay you.',
      'Use. We use this data to run accounts, shops, downloads, refunds inside the stated window, and site security. We do not sell your personal data for advertising lists.',
      'Contact for privacy questions: use the Contact page.',
      DRAFT_BANNER,
    ],
  },
  terms: {
    slug: 'terms',
    title: 'Terms of use | Royal Grand Market',
    h1: 'Terms of use',
    sections: [
      'By using Royal Grand Market you agree to these terms and to the license written on each listing you buy or sell.',
      'You keep rights to files you upload. Buyers receive only the license on that listing. Upload only files you have the right to sell.',
      'Prices and fees are the amounts shown before you pay. Digital delivery is by download or the deliverable link on the listing.',
      'RGM may remove listings that break copyright rules, shop rules, or law. Accounts that abuse the platform may be limited.',
      'Payments and refunds follow the Refund policy page and the payment partner’s rules.',
      DRAFT_BANNER,
    ],
  },
  refund: {
    slug: 'refund',
    title: 'Refund policy | Royal Grand Market',
    h1: 'Refund policy',
    sections: [
      'A template bought on RGM can be returned within 24 hours of payment if the file has not been downloaded, when the product and payment partner allow it.',
      'After 24 hours, or after the file is downloaded, contact the seller with your order id for support. Custom services may have different rules written on the listing.',
      'Refunds are sent through the same payment path that took the charge.',
      DRAFT_BANNER,
    ],
  },
  sell: {
    slug: 'sell',
    title: 'Sell on Royal Grand Market',
    h1: 'Sell on RGM',
    sections: [
      'Approved sellers can list digital files for buyers to download: planners, templates, graphics, and faceless video packs.',
      'Open a buyer account, then apply for a shop from your Profile. Shops wait for approval before they appear on Buy.',
      'Promotional note: limited free seller seats may be offered from time to time. Current offers are shown on the home page banner when live.',
      'You must own or have rights to every file you list. Follow the License guide and shop rules.',
      'Start from your Profile on the app after you sign in, or open the shop tab and follow the seller steps.',
      DRAFT_BANNER,
    ],
  },
}

export function trustRoute(): TrustSlug | null {
  const path = window.location.pathname.replace(/\/$/, '') || '/'
  const slug = path.replace(/^\//, '') as TrustSlug
  return slug in TRUST_PAGES ? slug : null
}

/** True when listing license text indicates commercial / extended / PLR-MRR use. */
export function isCommercialLicense(license?: string) {
  const key = String(license || '').toLowerCase()
  if (!key) return false
  return (
    key.includes('commercial') ||
    key.includes('extended') ||
    key.includes('plr') ||
    key.includes('mrr') ||
    key.includes('resell')
  )
}

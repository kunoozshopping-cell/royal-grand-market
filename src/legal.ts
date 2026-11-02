export const legalPages = {
  privacy: {
    title: 'Privacy policy',
    sections: [
      'Royal Grand Market (RGM) runs royalgrandmarket.com. This policy says what we collect when you use the site, and who takes a template payment.',
      'Account. When you create an account we collect your name, email address, and password. A sign-in code may be sent to that email. The session is kept in your browser.',
      'Library. Designs, drawings, and photos you place in the free editor stay on this device. They are not sent to an RGM server, and the library does not charge a fee.',
      'Shop and films. If you open a shop or post a film, we store the public name, the files you upload, and the listing text so buyers can see them.',
      'Orders. A payment record keeps the template, the amount, the buyer email, and whether the order was returned.',
      'Payments. Template payments are processed by Lemon Squeezy, the merchant of record. Lemon Squeezy collects the billing name, email, payment method, and billing address needed to take the payment and to handle tax. RGM does not store your full card number. Their privacy policy is at https://www.lemonsqueezy.com/privacy.',
      'Payouts. If you are a seller, payout details you add stay on your account and are used only to pay you. Those details can include Payoneer, JazzCash, STC Pay, a UAE bank, Wise, a PayPal email, or a wire or IBAN.',
      'Use. We use this data to open your account, show your shop, deliver a purchased file, return a payment inside the refund window, and keep the site secure. We do not sell your personal data.',
      'Sharing. Order details are shared with Lemon Squeezy so the payment can be taken and, when a return is approved, sent back. Account email may be shared with the email service that sends your sign-in code.',
      'How long. Account data stays until you delete the account. An order record is kept so a purchase or a return can be checked. A deleted account is removed from this device. A file already bought stays available to that buyer.',
      'This device. The site stores your account session and editor work in the browser on this device. The sign-in service may keep a session so you stay signed in.',
      'Contact. Questions about this policy: shakeelabibi3038@gmail.com. Royal Grand Market, royalgrandmarket.com. Last updated 7 October 2026.',
    ],
  },
  terms: {
    title: 'Policy',
    sections: [
      'You keep the rights to files you upload. A buyer receives the license written on the listing. Shop fees are the amounts shown before you pay. Upload only files you have the right to sell.',
      'Template payments are taken by Lemon Squeezy as the merchant of record. A template payment can be returned within 24 hours when the file has not been downloaded.',
    ],
  },
  refund: {
    title: 'Refund policy',
    sections: [
      'A template bought on RGM can be returned within 24 hours of payment if the file has not been downloaded. RGM closes the file and marks the payment returned.',
      'The money is sent back through Lemon Squeezy, the payment partner that took the charge. After 24 hours, or after the file is downloaded, contact the seller with the order id.',
    ],
  },
  escrow: {
    title: 'Monetization and escrow',
    sections: [
      'Monetization opens at 1,000 subscribers and 100,000 watch hours. Sponsorship money sits in RGM escrow before a proposal is sent. After approval, RGM keeps the platform commission and pays the rest to your payout account.',
    ],
  },
} as const

export type LegalPage = keyof typeof legalPages

export type RgmAccount = { name: string; email: string; password: string; referredBy?: string }

export const accountKey = 'rgm-account'
export const sessionKey = 'rgm-session'
export const activityKey = 'rgm-last-active'
export const idleLimitMs = 60 * 24 * 60 * 60 * 1000

export function markActive() {
  localStorage.setItem(activityKey, String(Date.now()))
}

export function sessionStale() {
  const raw = localStorage.getItem(activityKey)
  if (!raw) return false
  const at = Number(raw)
  if (!Number.isFinite(at)) return false
  return Date.now() - at > idleLimitMs
}

export function loadAccount(): RgmAccount | null {
  try {
    const raw = localStorage.getItem(accountKey)
    if (!raw) return null
    const parsed = JSON.parse(raw) as RgmAccount
    if (!parsed?.email || !parsed?.name) return null
    return { ...parsed, password: parsed.password ?? '' }
  } catch {
    return null
  }
}

export function saveAccount(account: RgmAccount) {
  localStorage.setItem(accountKey, JSON.stringify(account))
  localStorage.setItem(sessionKey, 'in')
  markActive()
}

export function signedInNow() {
  if (sessionStale()) return false
  return localStorage.getItem(sessionKey) === 'in' && loadAccount() != null
}

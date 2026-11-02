export type PayMethod = 'paypal'

export const payCurrency = 'USD'
export const refundWindowMs = 24 * 60 * 60 * 1000

export type Purchase = {
  id: string
  listingId: string
  title: string
  seller: string
  amount: number
  method: PayMethod
  captureId: string
  createdAt: number
  downloaded: boolean
  refunded: boolean
}

export type PayPalOrder = {
  listingId: string
  title: string
  seller: string
  amount: number
}

type PayPalButtons = {
  render: (target: HTMLElement) => Promise<void>
  close: () => Promise<void>
}

declare global {
  interface Window {
    paypal?: {
      Buttons: (options: {
        createOrder: () => Promise<string>
        onApprove: (data: { orderID: string }) => Promise<void>
        onCancel: () => void
        onError: (error: unknown) => void
      }) => PayPalButtons
    }
  }
}

let loading: Promise<void> | null = null

export function paypalClientId() {
  return import.meta.env.VITE_PAYPAL_CLIENT_ID?.trim() ?? ''
}

export function paypalReady() {
  return paypalClientId().length > 0 && Boolean(import.meta.env.VITE_SUPABASE_URL?.trim())
}

function loadPayPal() {
  const clientId = paypalClientId()
  if (!clientId) return Promise.reject(new Error('Add the PayPal client id before taking a payment.'))
  if (window.paypal) return Promise.resolve()
  if (!loading) {
    loading = new Promise((resolve, reject) => {
      const script = document.createElement('script')
      script.src = `https://www.paypal.com/sdk/js?client-id=${encodeURIComponent(clientId)}&currency=USD&intent=capture&enable-funding=card`
      script.async = true
      script.onload = () => {
        if (!window.paypal) {
          loading = null
          reject(new Error('PayPal did not load.'))
          return
        }
        resolve()
      }
      script.onerror = () => {
        loading = null
        reject(new Error('PayPal did not load. Check the connection and try again.'))
      }
      document.body.appendChild(script)
    })
  }
  return loading
}

async function paypalFunction(name: string, body: unknown) {
  const url = import.meta.env.VITE_SUPABASE_URL?.trim() ?? ''
  const anon = import.meta.env.VITE_SUPABASE_ANON_KEY?.trim() ?? ''
  if (!url || !anon) throw new Error('Supabase is not connected, so PayPal cannot start.')
  const response = await fetch(`${url}/functions/v1/${name}`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      apikey: anon,
      Authorization: `Bearer ${anon}`,
    },
    body: JSON.stringify(body),
  })
  const payload = (await response.json().catch(() => ({}))) as { orderId?: string; captureId?: string; reason?: string }
  if (!response.ok) throw new Error(payload.reason ?? 'PayPal did not finish the payment.')
  return payload
}

export async function mountPayPalButtons(
  host: HTMLElement,
  order: PayPalOrder,
  onPaid: (captureId: string) => void,
  onNote: (message: string) => void,
) {
  await loadPayPal()
  if (!window.paypal) throw new Error('PayPal did not load.')
  const buttons = window.paypal.Buttons({
    createOrder: async () => {
      try {
        const created = await paypalFunction('create-paypal-order', order)
        if (!created.orderId) throw new Error('PayPal did not open the checkout.')
        return created.orderId
      } catch (error) {
        onNote(error instanceof Error ? error.message : 'PayPal did not open the checkout.')
        throw error
      }
    },
    onApprove: async (data) => {
      try {
        const captured = await paypalFunction('capture-paypal-order', { orderId: data.orderID })
        if (!captured.captureId) throw new Error('PayPal did not confirm the payment. The file stays locked.')
        onPaid(captured.captureId)
      } catch (error) {
        onNote(error instanceof Error ? error.message : 'PayPal did not confirm the payment. The file stays locked.')
        throw error
      }
    },
    onCancel: () => onNote('Checkout closed before payment. The file stays locked.'),
    onError: () => onNote('The payment did not go through. The file stays locked.'),
  })
  await buttons.render(host)
  return buttons
}

export function canRefund(order: Purchase, now = Date.now(), windowMs = refundWindowMs) {
  return !order.refunded && !order.downloaded && now - order.createdAt < windowMs
}

export function needsSeller(order: Purchase, now = Date.now(), windowMs = refundWindowMs) {
  return !order.refunded && (order.downloaded || now - order.createdAt >= windowMs)
}

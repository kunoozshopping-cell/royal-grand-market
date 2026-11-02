Deno.serve(async (request) => {
  if (request.method !== 'POST') return new Response('Method not allowed', { status: 405 })

  const body = (await request.json()) as { captureId?: string; purchasedAt?: string; downloaded?: boolean }
  const purchasedAt = Date.parse(body.purchasedAt ?? '')
  const withinDay = Number.isFinite(purchasedAt) && Date.now() - purchasedAt < 24 * 60 * 60 * 1000
  if (!withinDay || body.downloaded) {
    return Response.json({ ok: false, reason: 'Refund is closed after download or after 24 hours.' }, { status: 400 })
  }

  const clientId = Deno.env.get('PAYPAL_CLIENT_ID')
  const secret = Deno.env.get('PAYPAL_CLIENT_SECRET')
  if (!clientId || !secret || !body.captureId) {
    return Response.json({ ok: false, reason: 'PayPal refund is not connected.' }, { status: 503 })
  }

  const paypalBase = (Deno.env.get('PAYPAL_ENV') ?? 'sandbox') === 'live' ? 'https://api-m.paypal.com' : 'https://api-m.sandbox.paypal.com'
  const tokenResponse = await fetch(`${paypalBase}/v1/oauth2/token`, {
    method: 'POST',
    headers: {
      Authorization: `Basic ${btoa(`${clientId}:${secret}`)}`,
      'Content-Type': 'application/x-www-form-urlencoded',
    },
    body: 'grant_type=client_credentials',
  })
  if (!tokenResponse.ok) return Response.json({ ok: false, reason: 'PayPal login failed.' }, { status: 502 })
  const token = (await tokenResponse.json()) as { access_token?: string }
  const refundResponse = await fetch(`${paypalBase}/v2/payments/captures/${body.captureId}/refund`, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${token.access_token}`,
      'Content-Type': 'application/json',
    },
    body: '{}',
  })
  if (!refundResponse.ok) return Response.json({ ok: false, reason: 'PayPal did not refund the capture.' }, { status: 502 })
  return Response.json({ ok: true })
})

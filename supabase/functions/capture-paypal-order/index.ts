const cors = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, content-type, apikey',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
}

function paypalBase() {
  return (Deno.env.get('PAYPAL_ENV') ?? 'sandbox') === 'live' ? 'https://api-m.paypal.com' : 'https://api-m.sandbox.paypal.com'
}

async function paypalToken() {
  const clientId = Deno.env.get('PAYPAL_CLIENT_ID')?.trim() ?? ''
  const secret = Deno.env.get('PAYPAL_CLIENT_SECRET')?.trim() ?? ''
  if (!clientId || !secret) return ''
  const tokenResponse = await fetch(`${paypalBase()}/v1/oauth2/token`, {
    method: 'POST',
    headers: {
      Authorization: `Basic ${btoa(`${clientId}:${secret}`)}`,
      'Content-Type': 'application/x-www-form-urlencoded',
    },
    body: 'grant_type=client_credentials',
  })
  if (!tokenResponse.ok) return ''
  const token = (await tokenResponse.json()) as { access_token?: string }
  return token.access_token ?? ''
}

Deno.serve(async (request) => {
  if (request.method === 'OPTIONS') return new Response('ok', { headers: cors })
  if (request.method !== 'POST') return Response.json({ reason: 'Method not allowed' }, { status: 405, headers: cors })

  const access = await paypalToken()
  if (!access) return Response.json({ reason: 'PayPal is not connected on the server.' }, { status: 503, headers: cors })

  const body = (await request.json().catch(() => null)) as { orderId?: string } | null
  const orderId = body?.orderId?.trim() ?? ''
  if (!/^[-A-Z0-9]+$/i.test(orderId) || orderId.length > 40) {
    return Response.json({ reason: 'That PayPal order cannot be confirmed.' }, { status: 400, headers: cors })
  }

  const captured = await fetch(`${paypalBase()}/v2/checkout/orders/${orderId}/capture`, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${access}`,
      'Content-Type': 'application/json',
    },
  })
  const payload = (await captured.json().catch(() => null)) as {
    status?: string
    purchase_units?: { payments?: { captures?: { id?: string; status?: string }[] } }[]
  } | null
  const capture = payload?.purchase_units?.[0]?.payments?.captures?.[0]
  if (!captured.ok || payload?.status !== 'COMPLETED' || capture?.status !== 'COMPLETED' || !capture.id) {
    return Response.json({ reason: 'PayPal did not confirm the payment. The file stays locked.' }, { status: 402, headers: cors })
  }
  return Response.json({ captureId: capture.id }, { headers: cors })
})

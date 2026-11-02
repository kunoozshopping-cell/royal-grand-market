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

  const body = (await request.json().catch(() => null)) as {
    listingId?: string
    title?: string
    seller?: string
    amount?: number
  } | null
  const amount = Number(body?.amount)
  const title = body?.title?.trim() ?? ''
  const listingId = body?.listingId?.trim() ?? ''
  const seller = body?.seller?.trim() ?? ''
  if (!listingId || !title || title.length > 180 || !Number.isFinite(amount) || amount < 1 || amount > 5000) {
    return Response.json({ reason: 'That price cannot be charged.' }, { status: 400, headers: cors })
  }

  const created = await fetch(`${paypalBase()}/v2/checkout/orders`, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${access}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      intent: 'CAPTURE',
      purchase_units: [
        {
          custom_id: listingId.slice(0, 127),
          description: `${title} · ${seller || 'RGM'}`.slice(0, 127),
          amount: { currency_code: 'USD', value: amount.toFixed(2) },
        },
      ],
    }),
  })
  const payload = (await created.json().catch(() => null)) as { id?: string } | null
  if (!created.ok || !payload?.id) {
    return Response.json({ reason: 'PayPal did not open the checkout.' }, { status: 502, headers: cors })
  }
  return Response.json({ orderId: payload.id }, { headers: cors })
})

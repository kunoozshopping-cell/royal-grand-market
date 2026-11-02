const cors = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, content-type, apikey',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
}

function json(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), { status, headers: { ...cors, 'content-type': 'application/json' } })
}

Deno.serve(async (request) => {
  if (request.method === 'OPTIONS') return new Response('ok', { headers: cors })
  if (request.method !== 'POST') return json({ sent: false }, 405)
  const key = Deno.env.get('RESEND_API_KEY')?.trim() ?? ''
  if (!key) return json({ sent: false, reason: 'Email is not connected' })
  const body = (await request.json().catch(() => null)) as { to?: string; subject?: string; text?: string } | null
  const to = body?.to?.trim().toLowerCase() ?? ''
  const subject = body?.subject?.trim() ?? ''
  const text = body?.text?.trim() ?? ''
  if (!to.includes('@') || !subject || !text) return json({ sent: false }, 400)
  const from = Deno.env.get('SELLER_MAIL_FROM')?.trim() || 'Royal Grand Market <onboarding@resend.dev>'
  const response = await fetch('https://api.resend.com/emails', {
    method: 'POST',
    headers: { Authorization: `Bearer ${key}`, 'content-type': 'application/json' },
    body: JSON.stringify({ from, to, subject, text }),
  })
  return json({ sent: response.ok })
})

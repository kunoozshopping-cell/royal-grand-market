/**
 * Owner-only Anthropic connection guide (secret stays in Vercel env — never shown here).
 */
export function AnthropicAgentDesk() {
  const endpoint = 'https://royalgrandmarket.com/api/owner-agent'

  return (
    <div className="panel">
      <h2>Anthropic AI · Owner only</h2>
      <p className="lede">
        Sirf aap Claude / Anthropic ko RGM se connect kar sakte ho. Secret browser me nahi aata — Vercel env me
        set hota hai. Jo secret jaanta hai wahi products list + SEO ping kar sakta hai.
      </p>

      <h3 className="subhead">1) Vercel env (aapke account me)</h3>
      <ul className="lede">
        <li>
          <code>RGM_OWNER_AGENT_SECRET</code> — lambi random secret (sirf aap)
        </li>
        <li>
          <code>SUPABASE_SERVICE_ROLE_KEY</code> — server write (pehle se functions me ho sakti hai)
        </li>
        <li>
          <code>VITE_SUPABASE_URL</code> — pehle se maujood
        </li>
        <li>
          <code>INDEXNOW_KEY</code> — SEO ping ke liye (optional but recommended)
        </li>
      </ul>

      <h3 className="subhead">2) Claude ko ye endpoint do</h3>
      <p className="lede">
        Endpoint: <code>{endpoint}</code>
      </p>
      <p className="lede">
        Header: <code>x-rgm-owner-secret: YOUR_SECRET</code>
      </p>

      <h3 className="subhead">3) Tools Claude use karega</h3>
      <ul className="lede">
        <li>
          <strong>list_product</strong> — title + https fileUrl (+ thumbs/price) → Buy pe list +{' '}
          <code>/item/:id</code> SEO page + IndexNow
        </li>
        <li>
          <strong>unlist_product</strong> — id se hatao
        </li>
        <li>
          <strong>seo_ping</strong> — specific URLs Google IndexNow
        </li>
      </ul>

      <h3 className="subhead">4) Example (aapke laptop se)</h3>
      <pre className="code-block">{`curl -X POST ${endpoint} ^
  -H "Content-Type: application/json" ^
  -H "x-rgm-owner-secret: YOUR_SECRET" ^
  -d "{\"action\":\"list_product\",\"title\":\"Floral Planner 2026\",\"fileUrl\":\"https://.../planner.pdf\",\"thumbs\":[\"https://.../cover.jpg\"],\"price\":0,\"category\":\"Print\",\"seller\":\"RGM Official\"}"`}</pre>

      <p className="warn">
        Secret kabhi chat, GitHub, ya public site pe mat paste karo. Agar leak ho jaye to Vercel me secret rotate kar
        do — purana turant band.
      </p>
    </div>
  )
}

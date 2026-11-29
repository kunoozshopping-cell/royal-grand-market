# CLAUDE.md — Royal Grand Market

## What this project is

**Royal Grand Market** (`royalgrandmarket.com`) is a worldwide marketplace for digital products — planners, printables, templates, design files, and related downloads. Buyers browse, purchase (PayPal checkout in USD), and download; sellers and the RGM Official desk publish listings.

## Stack

- **Frontend:** Vite + React 19 + TypeScript
- **Hosting:** Vercel (`vercel.json` rewrites SSR item/shop/category pages)
- **Backend / data:** Supabase (Auth, Postgres, Storage, Edge Functions)
- **SEO:** Server handlers in `api/` + helpers in `seo/` (canonical item pages, sitemaps, IndexNow)

### Run locally

```bash
npm install
# Copy .env.example → .env.local and fill values (never commit real secrets)
npm run dev
```

Other scripts (see `package.json`):

- `npm run build` — typecheck + production build
- `npm run preview` — preview the build
- `npm test` — unit / SEO tests
- `npm run backup` — local project backup zip

## Where product listings and item pages are defined

| Concern | Where |
|--------|--------|
| Listing payload (Buy shelf) | Supabase `desk_documents` key `rgm-seller-listings` — client: `src/sellerFiles.ts` |
| Official store assets | `desk_documents` key `rgm-official-assets` — admin: `src/admin/ops.tsx` / `AdminApp.tsx` |
| Twin / redirect map | `desk_documents` key `rgm-listing-redirects` — `src/listingRedirects.ts` |
| Public listing aggregation (SSR/SEO) | `seo/data.mjs` |
| Item HTML page (`/item/:id`) | `api/render-item.js` (+ `seo/head.mjs`, `seo/body.mjs`) |
| Buyer UI (Buy / product cards) | `src/components/buy/` and related screens in `src/components/` |
| Owner AI list/unlist API | `seo/ownerAgent.mjs` via `/api/owner-agent` → `api/indexnow.js` |

There is no separate hard-coded “planner catalog” file: planners are normal listings in `rgm-seller-listings` / official assets, often under Print / planner-style categories.

## Database — Supabase project “Royal Grand Market”

Product- and download-related tables (do not dump schemas of unrelated tables here):

1. **`desk_documents`** — JSON documents by `key`. Product shelf lives mainly in:
   - `rgm-seller-listings` — public/seller digital file listings
   - `rgm-official-assets` — RGM Official products
   - `rgm-listing-redirects` — old listing id → current id (SEO 301s)
2. **`user_downloads`** — per-user claimed downloads (`listing_id`, `file_url` / ticket fields, download counts). Used with Edge Function **`claim-download`** and private Storage (`rgm-private` bucket) so paid/private files are not public URLs.

Other Supabase tables exist for shops, auth, payouts, support, etc.; touch them only when the task requires it.

## Rules for agents / collaborators

1. **Never commit secrets.** No `.env`, `.env.*` (except `.env.example`), keys, passwords, or service-role tokens in git.
2. **Create a new branch for every change.** Do not work directly on `main` / production default unless the owner says so.
3. **Show the diff and wait for approval before committing or pushing.**
4. **Do not push to GitHub** unless the owner explicitly asks.
5. **Keep the visual design unchanged** unless the owner asks for design work.
6. **SEO for every item:** each listing needs its own canonical URL (`/item/:id`), plus a **unique title** and **unique meta description**. Avoid duplicate item URLs; use redirects for twins/replacements.
7. **Do not change live product data** in Supabase unless the owner explicitly requests it.
8. Prefer reporting env var **names** and file **paths**; never print secret **values**.

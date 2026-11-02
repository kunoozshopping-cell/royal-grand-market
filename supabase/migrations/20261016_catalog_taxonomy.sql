-- Category / subcategory taxonomy for RGM Buy filters and listing forms.
-- Listing rows already store category + subcategory inside desk_documents JSON payloads
-- (rgm-seller-listings, rgm-official-assets). This key keeps the shared tree in sync.

drop policy if exists "storefront reads catalog taxonomy" on public.desk_documents;
create policy "storefront reads catalog taxonomy"
on public.desk_documents for select
to anon, authenticated
using (key = 'rgm-catalog-taxonomy');

drop policy if exists "storefront writes catalog taxonomy" on public.desk_documents;
create policy "storefront writes catalog taxonomy"
on public.desk_documents for all
to anon, authenticated
using (key = 'rgm-catalog-taxonomy')
with check (key = 'rgm-catalog-taxonomy');

insert into public.desk_documents (key, payload, updated_at)
values (
  'rgm-catalog-taxonomy',
  '[
    {"market":"Planners & trackers","label":"Planners & trackers","subs":["Digital planners","Notes templates","Sheet trackers","Printable planners"]},
    {"market":"Social media & templates","label":"Social media & templates","subs":["Social post packs","Editable design templates","E-books","Presentation slides"]},
    {"market":"Faceless video & B-roll","label":"Faceless video & B-roll","subs":["Luxury","Tech / Coding","Cozy / Minimalist","Gym","Motion graphics"]},
    {"market":"Custom web & design","label":"Custom web & design services","subs":["Custom website development","Landing pages","Logo design kits","Personalized branding"]},
    {"market":"Graphics & SVGs","label":"Graphics & SVGs","subs":["SVG cut files","PNG clipart","Product mockups","Printable wall art"]},
    {"market":"Business & branding","label":"Business & branding","subs":["Business cards","Invoices","Brand style kits"]},
    {"market":"Educational & MRR/PLR","label":"Educational & MRR / PLR","subs":["MRR / PLR bundles","Craft patterns","Worksheets"]}
  ]'::jsonb,
  now()
)
on conflict (key) do update
set payload = excluded.payload,
    updated_at = now();

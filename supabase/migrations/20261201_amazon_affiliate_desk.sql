-- Public read for Amazon Affiliate shelf (physical products on /affiliate).
-- Additive policy (OR with existing storefront read) — safe to run anytime.

drop policy if exists "desk public read amazon affiliate" on public.desk_documents;

create policy "desk public read amazon affiliate"
on public.desk_documents
for select
to anon, authenticated
using (key = 'rgm-amazon-affiliate');

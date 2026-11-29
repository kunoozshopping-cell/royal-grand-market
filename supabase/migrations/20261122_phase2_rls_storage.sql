-- Phase 2: RLS + storage lockdown for Royal Grand Market.
-- Run AFTER 20261122_admins_mfa.sql (needs public.admins + is_rgm_admin / rgm_is_admin).
-- Safe to re-run: drops policies by name before recreate.
-- Does NOT move storage objects. Paid-file private bucket is a separate manual step (see report).

-- ---------------------------------------------------------------------------
-- Helpers
-- ---------------------------------------------------------------------------
create or replace function public.rgm_is_admin()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (select 1 from public.admins where user_id = auth.uid());
$$;

revoke all on function public.rgm_is_admin() from public;
grant execute on function public.rgm_is_admin() to authenticated;

-- Privileged writes (desk + storage admin): require MFA aal2 when JWT carries aal.
create or replace function public.is_rgm_admin()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select
    exists (select 1 from public.admins where user_id = auth.uid())
    and coalesce(auth.jwt() ->> 'aal', 'aal1') = 'aal2';
$$;

revoke all on function public.is_rgm_admin() from public;
grant execute on function public.is_rgm_admin() to anon, authenticated;

-- ---------------------------------------------------------------------------
-- Enable RLS on every app table (no-op if already on)
-- ---------------------------------------------------------------------------
alter table if exists public.admins enable row level security;
alter table if exists public.admin_users enable row level security;
alter table if exists public.desk_documents enable row level security;
alter table if exists public.shops enable row level security;
alter table if exists public.channels enable row level security;
alter table if exists public.video_cases enable row level security;
alter table if exists public.abuse_reports enable row level security;
alter table if exists public.support_threads enable row level security;
alter table if exists public.support_messages enable row level security;
alter table if exists public.official_assets enable row level security;
alter table if exists public.home_banners enable row level security;
alter table if exists public.blue_ticks enable row level security;
alter table if exists public.client_ads enable row level security;
alter table if exists public.brand_deals enable row level security;
alter table if exists public.sale_lines enable row level security;
alter table if exists public.coupons enable row level security;
alter table if exists public.catalog_rules enable row level security;
alter table if exists public.seller_payout_methods enable row level security;
alter table if exists public.seller_payout_requests enable row level security;
alter table if exists public.transactions enable row level security;
alter table if exists public.paddle_payments enable row level security;
alter table if exists public.paddle_events enable row level security;
alter table if exists public.user_security enable row level security;
alter table if exists public.user_downloads enable row level security;
alter table if exists public.template_stats enable row level security;
alter table if exists public.listing_impressions enable row level security;
alter table if exists public.copyright_flagged_logs enable row level security;

-- ---------------------------------------------------------------------------
-- desk_documents: public SELECT on storefront keys; no anon writes;
-- authenticated may write only interactive storefront keys; admins full access.
-- NOTE: shared JSON shelves are not per-seller rows — residual overwrite risk
-- remains for authenticated writers until listings move to row tables / edge fns.
-- ---------------------------------------------------------------------------
do $$
declare
  pol record;
begin
  for pol in
    select policyname from pg_policies
    where schemaname = 'public' and tablename = 'desk_documents'
  loop
    execute format('drop policy if exists %I on public.desk_documents', pol.policyname);
  end loop;
end $$;

create policy "desk public read storefront"
on public.desk_documents for select
to anon, authenticated
using (
  key in (
    'rgm-home-banners',
    'rgm-shops',
    'rgm-channels',
    'rgm-video-cases',
    'rgm-official-assets',
    'rgm-official-films',
    'rgm-client-ads',
    'rgm-coupons',
    'rgm-catalog',
    'rgm-seller-holds',
    'rgm-hidden-films',
    'rgm-desk-rules',
    'rgm-blue-ticks',
    'rgm-public-videos',
    'rgm-seller-listings',
    'rgm-feed-rank',
    'rgm-catalog-taxonomy',
    'rgm-app-updates',
    'rgm-subscriptions',
    'rgm-listing-likes',
    'rgm-listing-reviews',
    'rgm-video-likes',
    'rgm-video-comments',
    'rgm-house-posts',
    'rgm-house-post-likes',
    'rgm-house-post-comments',
    'rgm-abuse-reports',
    'rgm-support-threads',
    'rgm-buyer-chats',
    'rgm-seller-mail',
    'rgm-copyright',
    'rgm-brand-deals'
  )
  or public.is_rgm_admin()
);

create policy "desk auth write interactive"
on public.desk_documents for all
to authenticated
using (
  key in (
    'rgm-seller-listings',
    'rgm-public-videos',
    'rgm-shops',
    'rgm-channels',
    'rgm-video-cases',
    'rgm-listing-likes',
    'rgm-listing-reviews',
    'rgm-video-likes',
    'rgm-video-comments',
    'rgm-house-post-likes',
    'rgm-house-post-comments',
    'rgm-abuse-reports',
    'rgm-support-threads',
    'rgm-buyer-chats',
    'rgm-subscriptions'
  )
  and auth.uid() is not null
)
with check (
  key in (
    'rgm-seller-listings',
    'rgm-public-videos',
    'rgm-shops',
    'rgm-channels',
    'rgm-video-cases',
    'rgm-listing-likes',
    'rgm-listing-reviews',
    'rgm-video-likes',
    'rgm-video-comments',
    'rgm-house-post-likes',
    'rgm-house-post-comments',
    'rgm-abuse-reports',
    'rgm-support-threads',
    'rgm-buyer-chats',
    'rgm-subscriptions'
  )
  and auth.uid() is not null
);

create policy "desk admin full"
on public.desk_documents for all
to authenticated
using (public.is_rgm_admin())
with check (public.is_rgm_admin());

-- ---------------------------------------------------------------------------
-- Relational tables: public/owner reads; owner writes; admin full
-- ---------------------------------------------------------------------------

-- admins / admin_users: self-read only (bootstrap via SQL/service_role)
drop policy if exists "admins read self" on public.admins;
create policy "admins read self"
on public.admins for select
to authenticated
using (user_id = auth.uid());

drop policy if exists "member reads own admin row" on public.admin_users;
create policy "member reads own admin row"
on public.admin_users for select
to authenticated
using (user_id = auth.uid());

-- shops
drop policy if exists "public reads approved shops" on public.shops;
drop policy if exists "owner writes own shops" on public.shops;
drop policy if exists "admin governs shops" on public.shops;
drop policy if exists "admin removes shops" on public.shops;
create policy "public reads approved shops"
on public.shops for select
to anon, authenticated
using (status = 'approved' or owner_id = auth.uid() or public.is_rgm_admin());
create policy "owner inserts own shops"
on public.shops for insert
to authenticated
with check (owner_id = auth.uid());
create policy "owner updates own shops"
on public.shops for update
to authenticated
using (owner_id = auth.uid())
with check (owner_id = auth.uid());
create policy "admin full shops"
on public.shops for all
to authenticated
using (public.is_rgm_admin())
with check (public.is_rgm_admin());

-- channels
drop policy if exists "public reads approved channels" on public.channels;
drop policy if exists "admin governs channels" on public.channels;
create policy "public reads approved channels"
on public.channels for select
to anon, authenticated
using (status = 'approved' or owner_id = auth.uid() or public.is_rgm_admin());
create policy "owner inserts own channels"
on public.channels for insert
to authenticated
with check (owner_id = auth.uid());
create policy "owner updates own channels"
on public.channels for update
to authenticated
using (owner_id = auth.uid())
with check (owner_id = auth.uid());
create policy "admin full channels"
on public.channels for all
to authenticated
using (public.is_rgm_admin())
with check (public.is_rgm_admin());

-- video_cases
drop policy if exists "public reads live videos" on public.video_cases;
drop policy if exists "admin governs videos" on public.video_cases;
drop policy if exists "admin deletes videos" on public.video_cases;
create policy "public reads live videos"
on public.video_cases for select
to anon, authenticated
using (status = 'live' or owner_id = auth.uid() or public.is_rgm_admin());
create policy "owner inserts own videos"
on public.video_cases for insert
to authenticated
with check (owner_id = auth.uid());
create policy "owner updates own videos"
on public.video_cases for update
to authenticated
using (owner_id = auth.uid())
with check (owner_id = auth.uid());
create policy "owner deletes own videos"
on public.video_cases for delete
to authenticated
using (owner_id = auth.uid());
create policy "admin full videos"
on public.video_cases for all
to authenticated
using (public.is_rgm_admin())
with check (public.is_rgm_admin());

-- abuse_reports
drop policy if exists "reporter reads own reports" on public.abuse_reports;
drop policy if exists "admin governs reports" on public.abuse_reports;
create policy "reporter reads own reports"
on public.abuse_reports for select
to authenticated
using (reporter_id = auth.uid() or public.is_rgm_admin());
create policy "reporter inserts own reports"
on public.abuse_reports for insert
to authenticated
with check (reporter_id = auth.uid());
create policy "admin full reports"
on public.abuse_reports for all
to authenticated
using (public.is_rgm_admin())
with check (public.is_rgm_admin());

-- support
drop policy if exists "user reads own threads" on public.support_threads;
drop policy if exists "admin writes support" on public.support_messages;
create policy "user reads own threads"
on public.support_threads for select
to authenticated
using (user_id = auth.uid() or public.is_rgm_admin());
create policy "user inserts own threads"
on public.support_threads for insert
to authenticated
with check (user_id = auth.uid());
create policy "admin full threads"
on public.support_threads for all
to authenticated
using (public.is_rgm_admin())
with check (public.is_rgm_admin());
create policy "user reads own support messages"
on public.support_messages for select
to authenticated
using (
  public.is_rgm_admin()
  or exists (
    select 1 from public.support_threads t
    where t.id = support_messages.thread_id and t.user_id = auth.uid()
  )
);
create policy "user inserts own support messages"
on public.support_messages for insert
to authenticated
with check (
  exists (
    select 1 from public.support_threads t
    where t.id = thread_id and t.user_id = auth.uid()
  )
);
create policy "admin full support messages"
on public.support_messages for all
to authenticated
using (public.is_rgm_admin())
with check (public.is_rgm_admin());

-- official_assets / home_banners
drop policy if exists "admin writes official files" on public.official_assets;
drop policy if exists "admin edits official files" on public.official_assets;
drop policy if exists "admin deletes official files" on public.official_assets;
drop policy if exists "public reads live banners" on public.home_banners;
drop policy if exists "admin writes banners" on public.home_banners;
create policy "admin full official assets"
on public.official_assets for all
to authenticated
using (public.is_rgm_admin())
with check (public.is_rgm_admin());
create policy "public reads live banners"
on public.home_banners for select
to anon, authenticated
using (live = true or public.is_rgm_admin());
create policy "admin full banners"
on public.home_banners for all
to authenticated
using (public.is_rgm_admin())
with check (public.is_rgm_admin());

-- blue_ticks / ads / deals / sales / coupons / catalog_rules
drop policy if exists "public reads blue ticks" on public.blue_ticks;
drop policy if exists "admin writes blue ticks" on public.blue_ticks;
create policy "public reads blue ticks"
on public.blue_ticks for select to anon, authenticated using (true);
create policy "admin full blue ticks"
on public.blue_ticks for all to authenticated
using (public.is_rgm_admin()) with check (public.is_rgm_admin());

drop policy if exists "public reads live ads" on public.client_ads;
drop policy if exists "admin writes ads" on public.client_ads;
create policy "public reads live ads"
on public.client_ads for select to anon, authenticated
using ((status = 'live' and paid = true) or public.is_rgm_admin());
create policy "admin full ads"
on public.client_ads for all to authenticated
using (public.is_rgm_admin()) with check (public.is_rgm_admin());

drop policy if exists "admin reads brand deals" on public.brand_deals;
drop policy if exists "admin writes brand deals" on public.brand_deals;
create policy "admin full brand deals"
on public.brand_deals for all to authenticated
using (public.is_rgm_admin()) with check (public.is_rgm_admin());

drop policy if exists "admin reads sales" on public.sale_lines;
drop policy if exists "admin writes sales" on public.sale_lines;
create policy "admin full sales"
on public.sale_lines for all to authenticated
using (public.is_rgm_admin()) with check (public.is_rgm_admin());

drop policy if exists "public reads live coupons" on public.coupons;
drop policy if exists "admin writes coupons" on public.coupons;
create policy "public reads live coupons"
on public.coupons for select to anon, authenticated
using (live = true or public.is_rgm_admin());
create policy "admin full coupons"
on public.coupons for all to authenticated
using (public.is_rgm_admin()) with check (public.is_rgm_admin());

drop policy if exists "public reads catalog rules" on public.catalog_rules;
drop policy if exists "admin writes catalog rules" on public.catalog_rules;
create policy "public reads catalog rules"
on public.catalog_rules for select to anon, authenticated using (true);
create policy "admin full catalog rules"
on public.catalog_rules for all to authenticated
using (public.is_rgm_admin()) with check (public.is_rgm_admin());

-- payouts: seller own + admin
drop policy if exists "seller reads own payout methods" on public.seller_payout_methods;
drop policy if exists "seller adds own payout methods" on public.seller_payout_methods;
drop policy if exists "seller updates own payout methods" on public.seller_payout_methods;
create policy "seller reads own payout methods"
on public.seller_payout_methods for select to authenticated
using (seller_id = auth.uid() or public.is_rgm_admin());
create policy "seller inserts own payout methods"
on public.seller_payout_methods for insert to authenticated
with check (seller_id = auth.uid());
create policy "seller updates own payout methods"
on public.seller_payout_methods for update to authenticated
using (seller_id = auth.uid()) with check (seller_id = auth.uid());
create policy "admin full payout methods"
on public.seller_payout_methods for all to authenticated
using (public.is_rgm_admin()) with check (public.is_rgm_admin());

drop policy if exists "seller reads own payout requests" on public.seller_payout_requests;
drop policy if exists "seller creates own payout requests" on public.seller_payout_requests;
drop policy if exists "admin reads payout requests" on public.seller_payout_requests;
drop policy if exists "admin updates payout requests" on public.seller_payout_requests;
create policy "seller reads own payout requests"
on public.seller_payout_requests for select to authenticated
using (seller_id = auth.uid() or public.is_rgm_admin());
create policy "seller inserts own payout requests"
on public.seller_payout_requests for insert to authenticated
with check (seller_id = auth.uid());
create policy "admin full payout requests"
on public.seller_payout_requests for all to authenticated
using (public.is_rgm_admin()) with check (public.is_rgm_admin());

-- transactions / paddle: admin read (writes via service role)
drop policy if exists "admin reads transactions" on public.transactions;
drop policy if exists "admin updates transactions" on public.transactions;
create policy "admin reads transactions"
on public.transactions for select to authenticated
using (public.is_rgm_admin());

drop policy if exists "admin reads paddle payments" on public.paddle_payments;
create policy "admin reads paddle payments"
on public.paddle_payments for select to authenticated
using (public.is_rgm_admin());
-- paddle_events: no client policies (service_role only)

-- user_security: no client policies (service_role / edge only)

-- user_downloads
drop policy if exists "owner reads own downloads" on public.user_downloads;
drop policy if exists "owner inserts own downloads" on public.user_downloads;
drop policy if exists "owner updates own downloads" on public.user_downloads;
drop policy if exists "admin reads all downloads" on public.user_downloads;
create policy "owner reads own downloads"
on public.user_downloads for select to authenticated
using (auth.uid() = user_id or public.is_rgm_admin());
create policy "owner inserts own downloads"
on public.user_downloads for insert to authenticated
with check (auth.uid() = user_id);
create policy "owner updates own downloads"
on public.user_downloads for update to authenticated
using (auth.uid() = user_id) with check (auth.uid() = user_id);

-- template_stats: public read; writes via security definer rpcs
drop policy if exists template_stats_read on public.template_stats;
create policy template_stats_read
on public.template_stats for select to anon, authenticated using (true);

-- listing_impressions: insert ok; admin read
drop policy if exists listing_impressions_insert on public.listing_impressions;
drop policy if exists listing_impressions_admin_read on public.listing_impressions;
create policy listing_impressions_insert
on public.listing_impressions for insert to anon, authenticated
with check (
  char_length(trim(listing_id)) > 0
  and char_length(trim(visitor)) between 8 and 80
);
create policy listing_impressions_admin_read
on public.listing_impressions for select to authenticated
using (public.is_rgm_admin());

-- copyright flags: authenticated insert; admin read
drop policy if exists "anyone inserts copyright flags" on public.copyright_flagged_logs;
drop policy if exists "admin reads copyright flags" on public.copyright_flagged_logs;
create policy "auth inserts copyright flags"
on public.copyright_flagged_logs for insert to authenticated
with check (auth.uid() is not null);
create policy "admin reads copyright flags"
on public.copyright_flagged_logs for select to authenticated
using (public.is_rgm_admin());

-- ---------------------------------------------------------------------------
-- Storage: rgm-media
-- Public READ (thumbnails / demos / previews).
-- No anon upload/update/delete.
-- Authenticated: own folder users/{uid}/... OR legacy path prefixes (TEMP).
-- Admins (aal2): manage all.
-- ---------------------------------------------------------------------------
insert into storage.buckets (id, name, public)
values ('rgm-media', 'rgm-media', true)
on conflict (id) do update set public = true;

do $$
declare
  pol record;
begin
  for pol in
    select policyname from pg_policies
    where schemaname = 'storage' and tablename = 'objects'
      and (
        policyname ilike '%rgm media%'
        or policyname ilike '%rgm-media%'
        or qual::text ilike '%rgm-media%'
        or with_check::text ilike '%rgm-media%'
      )
  loop
    execute format('drop policy if exists %I on storage.objects', pol.policyname);
  end loop;
end $$;

-- Explicit drops for known legacy names
drop policy if exists "public reads rgm media" on storage.objects;
drop policy if exists "anon uploads rgm media" on storage.objects;
drop policy if exists "anon updates rgm media" on storage.objects;
drop policy if exists "anon deletes rgm media" on storage.objects;

create policy "rgm-media public read"
on storage.objects for select
to public
using (bucket_id = 'rgm-media');

create policy "rgm-media auth own folder write"
on storage.objects for insert
to authenticated
with check (
  bucket_id = 'rgm-media'
  and (
    public.is_rgm_admin()
    or (storage.foldername(name))[1] = auth.uid()::text
    -- TEMP legacy prefixes until uploads move under users/{uid}/
    or (storage.foldername(name))[1] in (
      'covers', 'demos', 'files', 'shops', 'videos', 'banners', 'posts', 'chats', 'official'
    )
  )
);

create policy "rgm-media auth own folder update"
on storage.objects for update
to authenticated
using (
  bucket_id = 'rgm-media'
  and (
    public.is_rgm_admin()
    or (storage.foldername(name))[1] = auth.uid()::text
    or (storage.foldername(name))[1] in (
      'covers', 'demos', 'files', 'shops', 'videos', 'banners', 'posts', 'chats', 'official'
    )
  )
)
with check (
  bucket_id = 'rgm-media'
  and (
    public.is_rgm_admin()
    or (storage.foldername(name))[1] = auth.uid()::text
    or (storage.foldername(name))[1] in (
      'covers', 'demos', 'files', 'shops', 'videos', 'banners', 'posts', 'chats', 'official'
    )
  )
);

create policy "rgm-media auth own folder delete"
on storage.objects for delete
to authenticated
using (
  bucket_id = 'rgm-media'
  and (
    public.is_rgm_admin()
    or (storage.foldername(name))[1] = auth.uid()::text
    or (storage.foldername(name))[1] in (
      'covers', 'demos', 'files', 'shops', 'videos', 'banners', 'posts', 'chats', 'official'
    )
  )
);

-- Optional private bucket shell (empty). Do not move files here automatically.
insert into storage.buckets (id, name, public, file_size_limit)
values ('rgm-private', 'rgm-private', false, 524288000)
on conflict (id) do update set public = false;

drop policy if exists "rgm-private no public read" on storage.objects;
drop policy if exists "rgm-private admin manage" on storage.objects;
drop policy if exists "rgm-private owner folder" on storage.objects;

-- No anon/authenticated SELECT on private objects (signed URLs / service role only).
create policy "rgm-private admin manage"
on storage.objects for all
to authenticated
using (bucket_id = 'rgm-private' and public.is_rgm_admin())
with check (bucket_id = 'rgm-private' and public.is_rgm_admin());

create policy "rgm-private owner folder write"
on storage.objects for insert
to authenticated
with check (
  bucket_id = 'rgm-private'
  and (storage.foldername(name))[1] = auth.uid()::text
);

create policy "rgm-private owner folder update"
on storage.objects for update
to authenticated
using (bucket_id = 'rgm-private' and (storage.foldername(name))[1] = auth.uid()::text)
with check (bucket_id = 'rgm-private' and (storage.foldername(name))[1] = auth.uid()::text);

create policy "rgm-private owner folder delete"
on storage.objects for delete
to authenticated
using (bucket_id = 'rgm-private' and (storage.foldername(name))[1] = auth.uid()::text);

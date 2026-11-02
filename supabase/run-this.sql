create table public.seller_payout_methods (
  id uuid primary key default gen_random_uuid(),
  seller_id uuid not null references auth.users (id) on delete cascade,
  country text not null,
  payout_method text not null,
  account_details jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

create table public.seller_payout_requests (
  id uuid primary key default gen_random_uuid(),
  seller_id uuid not null references auth.users (id) on delete cascade,
  amount numeric not null check (amount >= 10),
  currency text not null,
  payout_method text not null,
  account_details jsonb not null default '{}'::jsonb,
  status text not null check (status in ('Request submitted', 'Processing', 'Payout completed')),
  reference_id text not null unique,
  created_at timestamptz not null default now()
);

alter table public.seller_payout_methods enable row level security;
alter table public.seller_payout_requests enable row level security;

create policy "seller reads own payout methods"
  on public.seller_payout_methods
  for select
  using (seller_id = auth.uid());

create policy "seller adds own payout methods"
  on public.seller_payout_methods
  for insert
  with check (seller_id = auth.uid());

create policy "seller updates own payout methods"
  on public.seller_payout_methods
  for update
  using (seller_id = auth.uid());

create policy "seller reads own payout requests"
  on public.seller_payout_requests
  for select
  using (seller_id = auth.uid());

create policy "seller creates own payout requests"
  on public.seller_payout_requests
  for insert
  with check (seller_id = auth.uid());

create table public.transactions (
  id uuid primary key default gen_random_uuid(),
  buyer_id uuid not null references auth.users (id) on delete cascade,
  listing_id text not null,
  amount numeric not null,
  currency text not null default 'USD',
  method text not null,
  capture_id text,
  downloaded boolean not null default false,
  refunded boolean not null default false,
  created_at timestamptz not null default now()
);

alter table public.transactions enable row level security;

create policy "buyer reads own transactions"
  on public.transactions
  for select
  using (buyer_id = auth.uid());

create policy "buyer adds own transactions"
  on public.transactions
  for insert
  with check (buyer_id = auth.uid());

create policy "buyer updates own transactions"
  on public.transactions
  for update
  using (buyer_id = auth.uid());

create table public.admin_users (
  user_id uuid primary key references auth.users (id) on delete cascade,
  created_at timestamptz not null default now()
);

alter table public.admin_users enable row level security;

create policy "member reads own admin row"
  on public.admin_users
  for select
  using (user_id = auth.uid());

create or replace function public.is_rgm_admin()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1 from public.admin_users where user_id = auth.uid()
  );
$$;

revoke all on function public.is_rgm_admin() from public;
grant execute on function public.is_rgm_admin() to anon, authenticated;

create table public.shops (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid references auth.users (id) on delete set null,
  name text not null,
  country text not null default '',
  status text not null default 'pending' check (status in ('pending', 'approved', 'rejected', 'blocked')),
  reason text not null default '',
  verified boolean not null default false,
  created_at timestamptz not null default now()
);

create table public.channels (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid references auth.users (id) on delete set null,
  name text not null,
  kind text not null check (kind in ('seller', 'creator', 'buyer')),
  status text not null default 'pending' check (status in ('pending', 'approved', 'suspended', 'blocked')),
  reason text not null default '',
  verified boolean not null default false,
  created_at timestamptz not null default now()
);

create table public.video_cases (
  id text primary key,
  owner_id uuid references auth.users (id) on delete set null,
  title text not null,
  kind text not null check (kind in ('Short', 'Long')),
  channel text not null,
  status text not null default 'draft' check (status in ('draft', 'live', 'removed')),
  views integer not null default 0,
  watch_hours integer not null default 0,
  comments integer not null default 0,
  reports integer not null default 0
);

create table public.abuse_reports (
  id uuid primary key default gen_random_uuid(),
  reporter_id uuid references auth.users (id) on delete set null,
  target_id text not null,
  target text not null,
  kind text not null check (kind in ('template', 'comment', 'video')),
  reason text not null,
  status text not null default 'open' check (status in ('open', 'actioned', 'dismissed')),
  created_at timestamptz not null default now()
);

create table public.support_threads (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references auth.users (id) on delete cascade,
  person text not null,
  role text not null check (role in ('buyer', 'seller')),
  topic text not null,
  created_at timestamptz not null default now()
);

create table public.support_messages (
  id uuid primary key default gen_random_uuid(),
  thread_id uuid not null references public.support_threads (id) on delete cascade,
  sender text not null check (sender in ('admin', 'user')),
  body text not null,
  created_at timestamptz not null default now()
);

create table public.official_assets (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  price numeric not null default 0,
  offer text not null default 'premium' check (offer in ('free', 'premium', 'custom')),
  files text not null default 'ZIP',
  blurb text not null default '',
  created_at timestamptz not null default now()
);

create table public.home_banners (
  id text primary key,
  place text not null check (place in ('above', 'below')),
  kicker text not null default '',
  title text not null,
  body text not null default '',
  cta text not null default '',
  image text not null,
  live boolean not null default false,
  starts_at timestamptz,
  ends_at timestamptz,
  sort integer not null default 0
);

alter table public.shops enable row level security;
alter table public.channels enable row level security;
alter table public.video_cases enable row level security;
alter table public.abuse_reports enable row level security;
alter table public.support_threads enable row level security;
alter table public.support_messages enable row level security;
alter table public.official_assets enable row level security;
alter table public.home_banners enable row level security;

create policy "public reads approved shops" on public.shops for select using (status = 'approved' or owner_id = auth.uid() or public.is_rgm_admin());
create policy "owner applies for a shop" on public.shops for insert with check (owner_id = auth.uid() and status = 'pending' and verified = false);
create policy "admin governs shops" on public.shops for update using (public.is_rgm_admin());
create policy "admin removes shops" on public.shops for delete using (public.is_rgm_admin());

create policy "public reads approved channels" on public.channels for select using (status = 'approved' or owner_id = auth.uid() or public.is_rgm_admin());
create policy "owner opens a channel" on public.channels for insert with check (owner_id = auth.uid() and status = 'pending' and verified = false);
create policy "admin governs channels" on public.channels for update using (public.is_rgm_admin());

create policy "public reads live videos" on public.video_cases for select using (status = 'live' or owner_id = auth.uid() or public.is_rgm_admin());
create policy "owner submits a draft" on public.video_cases for insert with check (owner_id = auth.uid() and status = 'draft');
create policy "admin governs videos" on public.video_cases for update using (public.is_rgm_admin());
create policy "admin deletes videos" on public.video_cases for delete using (public.is_rgm_admin());

create policy "reporter reads own reports" on public.abuse_reports for select using (reporter_id = auth.uid() or public.is_rgm_admin());
create policy "user files a report" on public.abuse_reports for insert with check (reporter_id = auth.uid() and status = 'open');
create policy "admin governs reports" on public.abuse_reports for update using (public.is_rgm_admin());

create policy "user reads own threads" on public.support_threads for select using (user_id = auth.uid() or public.is_rgm_admin());
create policy "user opens a thread" on public.support_threads for insert with check (user_id = auth.uid());
create policy "user reads own messages" on public.support_messages for select using (
  public.is_rgm_admin() or exists (
    select 1 from public.support_threads
    where support_threads.id = support_messages.thread_id and support_threads.user_id = auth.uid()
  )
);
create policy "user writes own messages" on public.support_messages for insert with check (
  sender = 'user' and exists (
    select 1 from public.support_threads
    where support_threads.id = thread_id and support_threads.user_id = auth.uid()
  )
);
create policy "admin writes support" on public.support_messages for insert with check (public.is_rgm_admin());

create policy "public reads official files" on public.official_assets for select using (true);
create policy "admin writes official files" on public.official_assets for insert with check (public.is_rgm_admin());
create policy "admin edits official files" on public.official_assets for update using (public.is_rgm_admin());
create policy "admin deletes official files" on public.official_assets for delete using (public.is_rgm_admin());

create policy "public reads live banners" on public.home_banners for select using (live = true or public.is_rgm_admin());
create policy "admin writes banners" on public.home_banners for all using (public.is_rgm_admin()) with check (public.is_rgm_admin());

-- Royal Grand Market backend. Run this in the Supabase SQL editor after the earlier migrations.
-- The app syncs through desk_documents. The other tables are the stored records.
-- After the first admin signs up, insert their auth user id:
--   insert into public.admin_users (user_id) values ('00000000-0000-0000-0000-000000000000');

alter table public.shops add column if not exists owner_name text not null default '';
alter table public.shops add column if not exists grace_until timestamptz;
alter table public.shops add column if not exists log jsonb not null default '[]'::jsonb;

alter table public.channels add column if not exists grace_until timestamptz;

alter table public.transactions add column if not exists seller text not null default '';
alter table public.transactions add column if not exists title text not null default '';

create table if not exists public.blue_ticks (
  id text primary key,
  name text not null,
  role text not null check (role in ('user', 'seller')),
  created_at timestamptz not null default now()
);

create table if not exists public.client_ads (
  id text primary key,
  name text not null,
  website text not null default '',
  budget numeric not null default 0,
  goal text not null default '',
  tags jsonb not null default '[]'::jsonb,
  cta text not null default '',
  destination text not null default '',
  impressions integer not null default 0,
  clicks integer not null default 0,
  spent numeric not null default 0,
  status text not null default 'waiting' check (status in ('waiting', 'approved', 'live')),
  paid boolean not null default false,
  created_at timestamptz not null default now()
);

create table if not exists public.brand_deals (
  id text primary key,
  brand text not null,
  budget numeric not null default 0,
  deliverable text not null default '',
  brief text not null default '',
  escrow text not null default 'Pending approval',
  draft text not null default '',
  deposited boolean not null default false,
  note text not null default '',
  created_at timestamptz not null default now()
);

create table if not exists public.sale_lines (
  id text primary key,
  seller text not null,
  amount numeric not null default 0,
  refunded boolean not null default false,
  created_at timestamptz not null default now()
);

create table if not exists public.coupons (
  code text primary key,
  kind text not null,
  title text not null,
  body text not null default '',
  percent numeric not null default 0,
  live boolean not null default true
);

create table if not exists public.catalog_rules (
  listing_id text primary key,
  hidden boolean not null default false,
  price numeric
);

create table if not exists public.desk_documents (
  key text primary key,
  payload jsonb not null,
  updated_at timestamptz not null default now()
);

alter table public.blue_ticks enable row level security;
alter table public.client_ads enable row level security;
alter table public.brand_deals enable row level security;
alter table public.sale_lines enable row level security;
alter table public.coupons enable row level security;
alter table public.catalog_rules enable row level security;
alter table public.desk_documents enable row level security;

create policy "public reads blue ticks" on public.blue_ticks for select using (true);
create policy "admin writes blue ticks" on public.blue_ticks for all using (public.is_rgm_admin()) with check (public.is_rgm_admin());

create policy "public reads live ads" on public.client_ads for select using ((status = 'live' and paid = true) or public.is_rgm_admin());
create policy "admin writes ads" on public.client_ads for all using (public.is_rgm_admin()) with check (public.is_rgm_admin());

create policy "admin reads brand deals" on public.brand_deals for select using (public.is_rgm_admin());
create policy "admin writes brand deals" on public.brand_deals for all using (public.is_rgm_admin()) with check (public.is_rgm_admin());

create policy "admin reads sales" on public.sale_lines for select using (public.is_rgm_admin());
create policy "admin writes sales" on public.sale_lines for all using (public.is_rgm_admin()) with check (public.is_rgm_admin());

create policy "public reads live coupons" on public.coupons for select using (live = true or public.is_rgm_admin());
create policy "admin writes coupons" on public.coupons for all using (public.is_rgm_admin()) with check (public.is_rgm_admin());

create policy "public reads catalog rules" on public.catalog_rules for select using (true);
create policy "admin writes catalog rules" on public.catalog_rules for all using (public.is_rgm_admin()) with check (public.is_rgm_admin());

create policy "storefront reads desk documents" on public.desk_documents for select using (
  public.is_rgm_admin()
  or key in (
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
    'rgm-blue-ticks'
  )
);
create policy "admin writes desk documents" on public.desk_documents for all using (public.is_rgm_admin()) with check (public.is_rgm_admin());

create policy "admin reads payout requests" on public.seller_payout_requests for select using (public.is_rgm_admin());
create policy "admin updates payout requests" on public.seller_payout_requests for update using (public.is_rgm_admin());

create policy "admin reads transactions" on public.transactions for select using (public.is_rgm_admin());
create policy "admin updates transactions" on public.transactions for update using (public.is_rgm_admin());

do $$
begin
  alter publication supabase_realtime add table public.desk_documents;
exception
  when duplicate_object then null;
  when undefined_object then null;
end $$;


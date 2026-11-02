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

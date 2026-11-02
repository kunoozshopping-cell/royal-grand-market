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

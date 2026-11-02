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

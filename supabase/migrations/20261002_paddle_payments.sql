create table if not exists public.paddle_payments (
  id text primary key,
  listing_id text not null default '',
  title text not null default '',
  seller text not null default '',
  amount numeric not null default 0,
  currency text not null default 'USD',
  status text not null check (status in ('completed', 'failed', 'canceled', 'refunded')),
  payment_method text not null default '',
  buyer_email text not null default '',
  event_id text not null default '',
  updated_at timestamptz not null default now()
);

create table if not exists public.paddle_events (
  event_id text primary key,
  event_type text not null,
  received_at timestamptz not null default now()
);

alter table public.paddle_payments add column if not exists payment_method text not null default '';

alter table public.paddle_payments enable row level security;
alter table public.paddle_events enable row level security;

create policy "admin reads paddle payments"
  on public.paddle_payments
  for select
  using (public.is_rgm_admin());

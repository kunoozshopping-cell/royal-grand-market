create table if not exists public.copyright_flagged_logs (
  id uuid primary key default gen_random_uuid(),
  user_id uuid,
  shop_name text,
  email text,
  attempted_title text not null,
  flagged_keywords text[] not null default '{}',
  source text not null default 'seller',
  created_at timestamptz not null default now()
);

create index if not exists copyright_flagged_logs_email_idx on public.copyright_flagged_logs (email);
create index if not exists copyright_flagged_logs_shop_idx on public.copyright_flagged_logs (shop_name);
create index if not exists copyright_flagged_logs_created_idx on public.copyright_flagged_logs (created_at desc);

alter table public.copyright_flagged_logs enable row level security;

drop policy if exists "anyone inserts copyright flags" on public.copyright_flagged_logs;
create policy "anyone inserts copyright flags"
on public.copyright_flagged_logs for insert
to anon, authenticated
with check (true);

drop policy if exists "admin reads copyright flags" on public.copyright_flagged_logs;
create policy "admin reads copyright flags"
on public.copyright_flagged_logs for select
to authenticated
using (public.is_rgm_admin());

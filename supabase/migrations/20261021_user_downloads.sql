create table if not exists public.user_downloads (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  listing_id text not null,
  title text not null default '',
  seller text not null default '',
  file_url text,
  file_name text not null default 'RGM_File',
  mime_type text,
  cover_url text,
  price numeric not null default 0,
  kind text not null default 'file',
  claimed_at timestamptz not null default now(),
  last_download_at timestamptz,
  download_count integer not null default 0,
  download_ticket text,
  ticket_expires_at timestamptz,
  unique (user_id, listing_id)
);

create index if not exists user_downloads_user_idx on public.user_downloads (user_id, claimed_at desc);
create index if not exists user_downloads_ticket_idx on public.user_downloads (download_ticket);

alter table public.user_downloads enable row level security;

drop policy if exists "owner reads own downloads" on public.user_downloads;
create policy "owner reads own downloads"
  on public.user_downloads
  for select
  using (auth.uid() = user_id);

drop policy if exists "owner inserts own downloads" on public.user_downloads;
create policy "owner inserts own downloads"
  on public.user_downloads
  for insert
  with check (auth.uid() = user_id);

drop policy if exists "owner updates own downloads" on public.user_downloads;
create policy "owner updates own downloads"
  on public.user_downloads
  for update
  using (auth.uid() = user_id);

grant select, insert, update on public.user_downloads to authenticated;
grant all on public.user_downloads to service_role;

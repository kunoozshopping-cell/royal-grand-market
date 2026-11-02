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

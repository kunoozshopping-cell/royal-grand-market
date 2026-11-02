-- Real unique daily impressions + buyer emails on downloads.
-- Safe to run more than once.

create table if not exists public.template_stats (
  listing_id text primary key,
  views_count integer not null default 0,
  impressions_count integer not null default 0,
  downloads_count integer not null default 0,
  favorites_count integer not null default 0,
  updated_at timestamptz not null default now()
);

create or replace function public.is_rgm_admin()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select
    exists (select 1 from public.admin_users where user_id = auth.uid())
    or lower(coalesce(auth.jwt() ->> 'email', '')) = 'shakeelabibi3038@gmail.com';
$$;

create or replace function public.rgm_bump_stats(ids text[], field text, delta integer default 1)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  listing text;
  step integer;
  col text;
begin
  if field not in ('views', 'impressions', 'downloads', 'favorites') then
    return;
  end if;
  if ids is null then
    return;
  end if;
  step := coalesce(delta, 1);
  if step = 0 then
    return;
  end if;
  col := field || '_count';
  foreach listing in array ids loop
    if listing is null or length(trim(listing)) = 0 then
      continue;
    end if;
    execute format(
      'insert into public.template_stats (listing_id, %I)
       values ($1, greatest(0, $2))
       on conflict (listing_id) do update
       set %I = greatest(0, public.template_stats.%I + $2),
           updated_at = now()',
      col, col, col
    ) using trim(listing), step;
  end loop;
end;
$$;

grant execute on function public.rgm_bump_stats(text[], text, integer) to anon, authenticated;
grant execute on function public.rgm_bump_stats(text[], text) to anon, authenticated;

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
  buyer_email text,
  unique (user_id, listing_id)
);

alter table public.user_downloads add column if not exists buyer_email text;
create index if not exists user_downloads_email_idx on public.user_downloads (lower(buyer_email));
create index if not exists user_downloads_listing_idx on public.user_downloads (listing_id, last_download_at desc);

create table if not exists public.listing_impressions (
  listing_id text not null,
  visitor text not null,
  seen_on date not null default ((timezone('utc', now()))::date),
  created_at timestamptz not null default now(),
  primary key (listing_id, visitor, seen_on)
);

create index if not exists listing_impressions_listing_idx on public.listing_impressions (listing_id);

alter table public.listing_impressions enable row level security;

drop policy if exists listing_impressions_insert on public.listing_impressions;
create policy listing_impressions_insert on public.listing_impressions
  for insert to anon, authenticated
  with check (
    char_length(trim(listing_id)) > 0
    and char_length(trim(visitor)) between 8 and 80
  );

drop policy if exists listing_impressions_admin_read on public.listing_impressions;
create policy listing_impressions_admin_read on public.listing_impressions
  for select
  using (public.is_rgm_admin());

grant insert on table public.listing_impressions to anon, authenticated;
grant select on table public.listing_impressions to authenticated;

create or replace function public.rgm_record_impressions(ids text[], visitor text)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  listing text;
  who text;
  added integer;
begin
  who := left(trim(coalesce(visitor, '')), 80);
  if char_length(who) < 8 or ids is null then
    return;
  end if;
  foreach listing in array ids loop
    if listing is null or length(trim(listing)) = 0 then
      continue;
    end if;
    insert into public.listing_impressions (listing_id, visitor)
    values (trim(listing), who)
    on conflict (listing_id, visitor, seen_on) do nothing;
    get diagnostics added = row_count;
    if added > 0 then
      perform public.rgm_bump_stats(array[trim(listing)], 'impressions', 1);
    end if;
  end loop;
end;
$$;

grant execute on function public.rgm_record_impressions(text[], text) to anon, authenticated;

create or replace function public.rgm_impression_totals()
returns table (listing_id text, impressions_count integer)
language sql
stable
security definer
set search_path = public
as $$
  select i.listing_id, count(*)::integer
  from public.listing_impressions i
  group by i.listing_id;
$$;

grant execute on function public.rgm_impression_totals() to anon, authenticated;

create or replace function public.rgm_download_log()
returns table (
  listing_id text,
  title text,
  seller text,
  buyer_email text,
  download_count integer,
  last_download_at timestamptz,
  claimed_at timestamptz
)
language plpgsql
stable
security definer
set search_path = public
as $$
begin
  if auth.uid() is null or not public.is_rgm_admin() then
    raise exception 'not allowed';
  end if;
  return query
    select
      d.listing_id,
      d.title,
      d.seller,
      coalesce(nullif(lower(trim(d.buyer_email)), ''), lower(trim(coalesce(u.email, ''))), '')::text,
      d.download_count,
      d.last_download_at,
      d.claimed_at
    from public.user_downloads d
    left join auth.users u on u.id = d.user_id
    order by coalesce(d.last_download_at, d.claimed_at) desc
    limit 2000;
end;
$$;

revoke all on function public.rgm_download_log() from public;
grant execute on function public.rgm_download_log() to authenticated;

drop policy if exists "admin reads all downloads" on public.user_downloads;
create policy "admin reads all downloads"
  on public.user_downloads
  for select
  using (public.is_rgm_admin());

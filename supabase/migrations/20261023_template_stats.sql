-- Listing activity for templates and faceless videos.
-- Safe to run more than once.

create table if not exists public.template_stats (
  listing_id text primary key,
  views_count integer not null default 0,
  impressions_count integer not null default 0,
  downloads_count integer not null default 0,
  favorites_count integer not null default 0,
  updated_at timestamptz not null default now()
);

alter table public.template_stats add column if not exists views_count integer not null default 0;
alter table public.template_stats add column if not exists impressions_count integer not null default 0;
alter table public.template_stats add column if not exists downloads_count integer not null default 0;
alter table public.template_stats add column if not exists favorites_count integer not null default 0;
alter table public.template_stats add column if not exists updated_at timestamptz not null default now();

alter table public.template_stats enable row level security;

drop policy if exists template_stats_read on public.template_stats;
create policy template_stats_read on public.template_stats
  for select using (true);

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
grant select on table public.template_stats to anon, authenticated;

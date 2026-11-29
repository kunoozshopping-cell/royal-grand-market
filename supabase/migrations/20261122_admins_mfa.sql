-- Phase 1: server-side admins table + MFA (aal2) for admin authorization.
-- Run in Supabase SQL editor (do not rely on client email allowlists).

create table if not exists public.admins (
  user_id uuid primary key references auth.users (id) on delete cascade,
  created_at timestamptz not null default now()
);

alter table public.admins enable row level security;

drop policy if exists "admins read self" on public.admins;
create policy "admins read self"
on public.admins for select
to authenticated
using (user_id = auth.uid());

-- No insert/update/delete from clients. Bootstrap rows only via SQL/service role.

create or replace function public.rgm_is_admin()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1 from public.admins where user_id = auth.uid()
  );
$$;

revoke all on function public.rgm_is_admin() from public;
grant execute on function public.rgm_is_admin() to authenticated;

-- Prefer aal2 (TOTP verified) for admin privileges where JWT includes aal.
create or replace function public.is_rgm_admin()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select
    exists (select 1 from public.admins where user_id = auth.uid())
    and coalesce(auth.jwt() ->> 'aal', 'aal1') = 'aal2';
$$;

-- Keep legacy admin_users in sync optionally (read-only bridge for older policies).
create or replace function public.rgm_sync_legacy_admin_users()
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.admin_users (user_id)
  select user_id from public.admins
  on conflict (user_id) do nothing;
end;
$$;

revoke all on function public.rgm_sync_legacy_admin_users() from public;

-- Disable email-based auto-claim (was a privilege escalation path).
create or replace function public.rgm_claim_owner_admin()
returns boolean
language plpgsql
security definer
set search_path = public
as $$
begin
  -- Claiming by email is removed. Insert into public.admins manually.
  return exists (select 1 from public.admins where user_id = auth.uid());
end;
$$;

revoke all on function public.rgm_claim_owner_admin() from public;
grant execute on function public.rgm_claim_owner_admin() to authenticated;

-- BOOTSTRAP (run once in SQL editor — replace the email):
-- insert into public.admins (user_id)
-- select id from auth.users where lower(email) = lower('YOUR-ADMIN-EMAIL@example.com')
-- on conflict (user_id) do nothing;
-- select public.rgm_sync_legacy_admin_users();
--
-- Dashboard (Authentication → Providers / MFA):
-- 1) Enable Email provider with password sign-in.
-- 2) Enable MFA → TOTP (authenticator apps).
-- 3) Do not rely on client env for admin allowlists.

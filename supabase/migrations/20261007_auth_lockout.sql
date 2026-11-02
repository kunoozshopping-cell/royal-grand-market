-- Royal Grand Market: password lockout. Run once in the Supabase SQL editor.
-- Anon and signed-in users cannot read or change these rows. Only the auth-security function can.
-- In Authentication > Email Templates > Magic Link, keep {{ .Token }} so the email shows a 6-digit code.
-- In Authentication > Hooks, add a Custom Access Token hook to:
--   https://ytuhvzfgfdreqzwtfndh.supabase.co/functions/v1/auth-security

create table if not exists public.user_security (
  email text primary key,
  failed_login_attempts integer not null default 0,
  lockout_until timestamptz,
  updated_at timestamptz not null default now(),
  constraint user_security_attempts_nonnegative check (failed_login_attempts >= 0)
);

alter table public.user_security add column if not exists last_active_at timestamptz;

alter table public.user_security enable row level security;

create or replace function public.rgm_auth_account(target text)
returns table (user_id uuid, email_confirmed_at timestamptz)
language sql
security definer
set search_path = auth, public
as $$
  select id, email_confirmed_at
  from auth.users
  where lower(email) = lower(target)
  limit 1;
$$;

revoke all on function public.rgm_auth_account(text) from public;
revoke all on function public.rgm_auth_account(text) from anon, authenticated;
grant execute on function public.rgm_auth_account(text) to service_role;

-- Likes and comments are stored with the account email. Run this with the lockout SQL above.
drop policy if exists "storefront reads video likes" on public.desk_documents;
create policy "storefront reads video likes"
on public.desk_documents for select
to anon, authenticated
using (key = 'rgm-video-likes');

drop policy if exists "storefront writes video likes" on public.desk_documents;
create policy "storefront writes video likes"
on public.desk_documents for all
to anon, authenticated
using (key = 'rgm-video-likes')
with check (key = 'rgm-video-likes');

drop policy if exists "storefront reads video comments" on public.desk_documents;
create policy "storefront reads video comments"
on public.desk_documents for select
to anon, authenticated
using (key = 'rgm-video-comments');

drop policy if exists "storefront writes video comments" on public.desk_documents;
create policy "storefront writes video comments"
on public.desk_documents for all
to anon, authenticated
using (key = 'rgm-video-comments')
with check (key = 'rgm-video-comments');

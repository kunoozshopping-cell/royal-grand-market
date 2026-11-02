-- Owner email is always RGM admin, so desk listings can write desk_documents.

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

create or replace function public.rgm_claim_owner_admin()
returns boolean
language plpgsql
security definer
set search_path = public
as $$
begin
  if auth.uid() is null then
    return false;
  end if;
  if lower(coalesce(auth.jwt() ->> 'email', '')) <> 'shakeelabibi3038@gmail.com' then
    return false;
  end if;
  insert into public.admin_users (user_id)
  values (auth.uid())
  on conflict (user_id) do nothing;
  return true;
end;
$$;

revoke all on function public.rgm_claim_owner_admin() from public;
grant execute on function public.rgm_claim_owner_admin() to authenticated;

-- Official house listings can also ride the same public storefront document
-- that seller shops already use, so Buy sees them even before admin_users exists.
drop policy if exists "storefront writes official shopfront" on public.desk_documents;
create policy "storefront writes official shopfront"
on public.desk_documents for all
to anon, authenticated
using (key in ('rgm-official-assets', 'rgm-official-films'))
with check (key in ('rgm-official-assets', 'rgm-official-films'));

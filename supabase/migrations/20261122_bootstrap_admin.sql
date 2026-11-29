-- Run once in Supabase SQL Editor (private). Paste YOUR admin Auth email below.
-- Do not commit a real email into app client code.

insert into public.admins (user_id)
select id
from auth.users
where lower(email) = lower('PASTE_ADMIN_EMAIL_HERE')
on conflict (user_id) do nothing;

select public.rgm_sync_legacy_admin_users();

-- Confirm:
-- select a.user_id, u.email from public.admins a join auth.users u on u.id = a.user_id;

-- Ensure private deliverable bucket exists (run in SQL editor if not already applied).
insert into storage.buckets (id, name, public, file_size_limit)
values ('rgm-private', 'rgm-private', false, 524288000)
on conflict (id) do update set public = false;

-- Owner uploads under {auth.uid()}/... ; admins (aal2) manage all.
drop policy if exists "rgm-private admin manage" on storage.objects;
create policy "rgm-private admin manage"
on storage.objects for all
to authenticated
using (bucket_id = 'rgm-private' and public.is_rgm_admin())
with check (bucket_id = 'rgm-private' and public.is_rgm_admin());

drop policy if exists "rgm-private owner folder write" on storage.objects;
create policy "rgm-private owner folder write"
on storage.objects for insert
to authenticated
with check (
  bucket_id = 'rgm-private'
  and (storage.foldername(name))[1] = auth.uid()::text
);

drop policy if exists "rgm-private owner folder update" on storage.objects;
create policy "rgm-private owner folder update"
on storage.objects for update
to authenticated
using (bucket_id = 'rgm-private' and (storage.foldername(name))[1] = auth.uid()::text)
with check (bucket_id = 'rgm-private' and (storage.foldername(name))[1] = auth.uid()::text);

drop policy if exists "rgm-private owner folder delete" on storage.objects;
create policy "rgm-private owner folder delete"
on storage.objects for delete
to authenticated
using (bucket_id = 'rgm-private' and (storage.foldername(name))[1] = auth.uid()::text);

-- No anon/public SELECT on rgm-private (signed/service downloads only).

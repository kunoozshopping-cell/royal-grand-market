drop policy if exists "anon deletes rgm media" on storage.objects;
create policy "anon deletes rgm media"
on storage.objects for delete
to anon, authenticated
using (bucket_id = 'rgm-media');

drop policy if exists "storefront reads support" on public.desk_documents;
create policy "storefront reads support"
on public.desk_documents for select
to anon, authenticated
using (key = 'rgm-support-threads');

drop policy if exists "storefront writes support" on public.desk_documents;
create policy "storefront writes support"
on public.desk_documents for all
to anon, authenticated
using (key = 'rgm-support-threads')
with check (key = 'rgm-support-threads');

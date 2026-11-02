drop policy if exists "storefront reads app updates" on public.desk_documents;
create policy "storefront reads app updates"
on public.desk_documents for select
to anon, authenticated
using (key = 'rgm-app-updates');

drop policy if exists "storefront writes app updates" on public.desk_documents;
create policy "storefront writes app updates"
on public.desk_documents for all
to anon, authenticated
using (key = 'rgm-app-updates')
with check (key = 'rgm-app-updates');

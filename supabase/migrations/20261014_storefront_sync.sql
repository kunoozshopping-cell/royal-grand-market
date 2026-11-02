drop policy if exists "storefront reads listing likes" on public.desk_documents;
create policy "storefront reads listing likes"
on public.desk_documents for select
to anon, authenticated
using (key in ('rgm-listing-likes', 'rgm-listing-reviews'));

drop policy if exists "storefront writes listing likes" on public.desk_documents;
create policy "storefront writes listing likes"
on public.desk_documents for all
to anon, authenticated
using (key in ('rgm-listing-likes', 'rgm-listing-reviews'))
with check (key in ('rgm-listing-likes', 'rgm-listing-reviews'));

drop policy if exists "storefront files reports" on public.desk_documents;
create policy "storefront files reports"
on public.desk_documents for all
to anon, authenticated
using (key in ('rgm-abuse-reports', 'rgm-copyright'))
with check (key in ('rgm-abuse-reports', 'rgm-copyright'));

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

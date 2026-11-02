drop policy if exists "storefront reads subscriptions" on public.desk_documents;
create policy "storefront reads subscriptions"
on public.desk_documents for select
to anon, authenticated
using (key = 'rgm-subscriptions');

drop policy if exists "storefront writes subscriptions" on public.desk_documents;
create policy "storefront writes subscriptions"
on public.desk_documents for all
to anon, authenticated
using (key = 'rgm-subscriptions')
with check (key = 'rgm-subscriptions');

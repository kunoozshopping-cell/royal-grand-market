insert into storage.buckets (id, name, public)
values ('rgm-media', 'rgm-media', true)
on conflict (id) do update set public = true;

drop policy if exists "public reads rgm media" on storage.objects;
create policy "public reads rgm media"
on storage.objects for select
to public
using (bucket_id = 'rgm-media');

drop policy if exists "anon uploads rgm media" on storage.objects;
create policy "anon uploads rgm media"
on storage.objects for insert
to anon, authenticated
with check (bucket_id = 'rgm-media');

drop policy if exists "anon updates rgm media" on storage.objects;
create policy "anon updates rgm media"
on storage.objects for update
to anon, authenticated
using (bucket_id = 'rgm-media');

drop policy if exists "storefront reads shared media" on public.desk_documents;
create policy "storefront reads shared media"
on public.desk_documents for select
to anon, authenticated
using (key in ('rgm-public-videos', 'rgm-seller-listings'));

drop policy if exists "storefront reads buyer chats" on public.desk_documents;
create policy "storefront reads buyer chats"
on public.desk_documents for select
to anon, authenticated
using (key = 'rgm-buyer-chats');

drop policy if exists "storefront writes buyer chats" on public.desk_documents;
create policy "storefront writes buyer chats"
on public.desk_documents for all
to anon, authenticated
using (key = 'rgm-buyer-chats')
with check (key = 'rgm-buyer-chats');

drop policy if exists "storefront reads seller mail" on public.desk_documents;
create policy "storefront reads seller mail"
on public.desk_documents for select
to anon, authenticated
using (key = 'rgm-seller-mail');

drop policy if exists "storefront writes seller mail" on public.desk_documents;
create policy "storefront writes seller mail"
on public.desk_documents for all
to anon, authenticated
using (key = 'rgm-seller-mail')
with check (key = 'rgm-seller-mail');

drop policy if exists "storefront reads copyright" on public.desk_documents;
create policy "storefront reads copyright"
on public.desk_documents for select
to anon, authenticated
using (key = 'rgm-copyright');

drop policy if exists "storefront reads feed rank" on public.desk_documents;
create policy "storefront reads feed rank"
on public.desk_documents for select
to anon, authenticated
using (key = 'rgm-feed-rank');

drop policy if exists "storefront reads home banners" on public.desk_documents;
create policy "storefront reads home banners"
on public.desk_documents for select
to anon, authenticated
using (key = 'rgm-home-banners');

drop policy if exists "storefront reads shops" on public.desk_documents;
create policy "storefront reads shops"
on public.desk_documents for select
to anon, authenticated
using (key = 'rgm-shops');

drop policy if exists "storefront writes shops" on public.desk_documents;
create policy "storefront writes shops"
on public.desk_documents for all
to anon, authenticated
using (key = 'rgm-shops')
with check (key = 'rgm-shops');

drop policy if exists "storefront writes home banners" on public.desk_documents;
create policy "storefront writes home banners"
on public.desk_documents for all
to anon, authenticated
using (key = 'rgm-home-banners')
with check (key = 'rgm-home-banners');

drop policy if exists "storefront writes shared media" on public.desk_documents;
create policy "storefront writes shared media"
on public.desk_documents for all
to anon, authenticated
using (key in ('rgm-public-videos', 'rgm-seller-listings'))
with check (key in ('rgm-public-videos', 'rgm-seller-listings'));

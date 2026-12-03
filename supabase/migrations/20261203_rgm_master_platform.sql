-- RGM Master Platform (Phase 2–8 schema)
-- REVIEW BEFORE APPLY. Additive only. Does not drop existing data.
-- Free library, creator websites, creator posts, saves, analytics, pinterest queue,
-- plus public desk reads for new JSON shelves used by the SPA/SSR.

-- ---------------------------------------------------------------------------
-- Desk public reads for new shelves (OR with existing storefront policy)
-- ---------------------------------------------------------------------------
drop policy if exists "desk public read master platform" on public.desk_documents;
create policy "desk public read master platform"
on public.desk_documents
for select
to anon, authenticated
using (
  key in (
    'rgm-free-resources',
    'rgm-creator-posts',
    'rgm-post-saves',
    'rgm-creator-websites',
    'rgm-analytics-events',
    'rgm-pinterest-queue',
    'rgm-listing-redirects'
  )
);

-- ---------------------------------------------------------------------------
-- Free Digital Library (SQL source of truth; desk shelf may mirror for SSR)
-- ---------------------------------------------------------------------------
create table if not exists public.free_resource_categories (
  id text primary key,
  name text not null unique,
  slug text not null unique,
  description text not null default '',
  sort_order integer not null default 0,
  created_at timestamptz not null default now()
);

create table if not exists public.free_resources (
  id text primary key,
  slug text not null unique,
  title text not null,
  description text not null default '',
  category_id text references public.free_resource_categories (id) on delete set null,
  category_name text not null default '',
  license text not null default 'Personal use only. Do not resell the file.',
  format text not null default '',
  size_label text not null default '',
  size_bytes bigint not null default 0,
  image_url text not null default '',
  file_url text not null default '',
  file_name text not null default '',
  seo_title text not null default '',
  seo_description text not null default '',
  active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists free_resources_active_idx on public.free_resources (active, category_name);
create index if not exists free_resources_slug_idx on public.free_resources (slug);

alter table public.free_resource_categories enable row level security;
alter table public.free_resources enable row level security;

drop policy if exists "public read free categories" on public.free_resource_categories;
create policy "public read free categories"
on public.free_resource_categories for select to anon, authenticated using (true);

drop policy if exists "admin write free categories" on public.free_resource_categories;
create policy "admin write free categories"
on public.free_resource_categories for all to authenticated
using (public.is_rgm_admin()) with check (public.is_rgm_admin());

drop policy if exists "public read active free resources" on public.free_resources;
create policy "public read active free resources"
on public.free_resources for select to anon, authenticated
using (active = true or public.is_rgm_admin());

drop policy if exists "admin write free resources" on public.free_resources;
create policy "admin write free resources"
on public.free_resources for all to authenticated
using (public.is_rgm_admin()) with check (public.is_rgm_admin());

-- ---------------------------------------------------------------------------
-- Creator websites
-- ---------------------------------------------------------------------------
create table if not exists public.creator_websites (
  id text primary key,
  owner_id uuid references auth.users (id) on delete cascade,
  owner_email text not null default '',
  name text not null,
  url text not null,
  category text not null default 'Creator site',
  description text not null default '',
  logo_url text not null default '',
  verify_method text not null default 'meta' check (verify_method in ('meta', 'dns')),
  verify_token text not null,
  verified_at timestamptz,
  created_at timestamptz not null default now()
);

create index if not exists creator_websites_owner_idx on public.creator_websites (owner_id);
alter table public.creator_websites enable row level security;

drop policy if exists "public read verified websites" on public.creator_websites;
create policy "public read verified websites"
on public.creator_websites for select to anon, authenticated
using (verified_at is not null or owner_id = auth.uid() or public.is_rgm_admin());

drop policy if exists "owner write websites" on public.creator_websites;
create policy "owner write websites"
on public.creator_websites for all to authenticated
using (owner_id = auth.uid() or public.is_rgm_admin())
with check (owner_id = auth.uid() or public.is_rgm_admin());

-- ---------------------------------------------------------------------------
-- Creator posts + saves
-- ---------------------------------------------------------------------------
create table if not exists public.creator_posts (
  id text primary key,
  title text not null,
  description text not null default '',
  category text not null default 'Templates',
  tags jsonb not null default '[]'::jsonb,
  image_url text not null,
  video_url text not null default '',
  creator_id uuid references auth.users (id) on delete set null,
  creator_name text not null default 'Creator',
  creator_handle text not null default '',
  product_id text not null default '',
  website_url text not null default '',
  label text not null default 'inspiration' check (label in ('free', 'premium', 'inspiration')),
  status text not null default 'pending' check (status in ('draft', 'pending', 'approved', 'rejected')),
  created_at timestamptz not null default now()
);

create index if not exists creator_posts_status_idx on public.creator_posts (status, created_at desc);
create index if not exists creator_posts_handle_idx on public.creator_posts (creator_handle);

alter table public.creator_posts enable row level security;

drop policy if exists "public read approved posts" on public.creator_posts;
create policy "public read approved posts"
on public.creator_posts for select to anon, authenticated
using (status = 'approved' or creator_id = auth.uid() or public.is_rgm_admin());

drop policy if exists "owner insert posts" on public.creator_posts;
create policy "owner insert posts"
on public.creator_posts for insert to authenticated
with check (creator_id = auth.uid() or public.is_rgm_admin());

drop policy if exists "owner update own posts" on public.creator_posts;
create policy "owner update own posts"
on public.creator_posts for update to authenticated
using (creator_id = auth.uid() or public.is_rgm_admin())
with check (creator_id = auth.uid() or public.is_rgm_admin());

create table if not exists public.post_saves (
  id text primary key,
  post_id text not null references public.creator_posts (id) on delete cascade,
  user_id uuid references auth.users (id) on delete cascade,
  email text not null default '',
  saved_at timestamptz not null default now(),
  unique (post_id, email)
);

alter table public.post_saves enable row level security;

drop policy if exists "owner read saves" on public.post_saves;
create policy "owner read saves"
on public.post_saves for select to authenticated
using (user_id = auth.uid() or public.is_rgm_admin());

drop policy if exists "owner write saves" on public.post_saves;
create policy "owner write saves"
on public.post_saves for all to authenticated
using (user_id = auth.uid() or public.is_rgm_admin())
with check (user_id = auth.uid() or public.is_rgm_admin());

-- ---------------------------------------------------------------------------
-- Analytics events
-- ---------------------------------------------------------------------------
create table if not exists public.analytics_events (
  id text primary key,
  event_type text not null,
  creator_id text not null default '',
  creator_handle text not null default '',
  post_id text not null default '',
  resource_id text not null default '',
  listing_id text not null default '',
  website_id text not null default '',
  visitor text not null default '',
  ua text not null default '',
  created_at timestamptz not null default now()
);

create index if not exists analytics_events_creator_idx
  on public.analytics_events (creator_handle, created_at desc);
create index if not exists analytics_events_type_idx
  on public.analytics_events (event_type, created_at desc);

alter table public.analytics_events enable row level security;

drop policy if exists "auth insert analytics" on public.analytics_events;
create policy "auth insert analytics"
on public.analytics_events for insert to anon, authenticated
with check (true);

drop policy if exists "admin read analytics" on public.analytics_events;
create policy "admin read analytics"
on public.analytics_events for select to authenticated
using (public.is_rgm_admin());

-- ---------------------------------------------------------------------------
-- Pinterest publish queue
-- ---------------------------------------------------------------------------
create table if not exists public.pinterest_publish_queue (
  id text primary key,
  creator_handle text not null default '',
  title text not null,
  description text not null default '',
  destination_url text not null,
  image_url text not null,
  suggested_keywords jsonb not null default '[]'::jsonb,
  status text not null default 'draft' check (status in ('draft', 'queued', 'published', 'failed')),
  published_at timestamptz,
  last_error text not null default '',
  created_at timestamptz not null default now()
);

alter table public.pinterest_publish_queue enable row level security;

drop policy if exists "owner read pin queue" on public.pinterest_publish_queue;
create policy "owner read pin queue"
on public.pinterest_publish_queue for select to authenticated
using (true);

drop policy if exists "auth write pin drafts" on public.pinterest_publish_queue;
create policy "auth write pin drafts"
on public.pinterest_publish_queue for all to authenticated
using (true) with check (true);

-- Note: tighten pin queue RLS to owner_handle match once creator handles are
-- stored on auth metadata; admin moderation remains via is_rgm_admin() desks.

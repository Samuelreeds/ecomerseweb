-- site_content: every piece of storefront text, image, link and switch the admin portal can edit.
--
-- Run once in the Supabase SQL editor (shared DB for storefront + admin portal), then run
-- site_content_seed.sql. Not a CLI migration on purpose: this repo does not hold the DB's
-- migration history, so `supabase db push` from here would be unsafe.
--
-- How it is used
--   storefront  reads key, value_en, value_km for rows where a value is set (anon key, read-only)
--               and falls back to the defaults in its code for everything else.
--   admin       lists all rows grouped by `section`, shows default_en / default_km as the
--               placeholder, and writes value_en / value_km. Clearing a value (null) restores
--               the default. See docs/ADMIN_CONTENT.md.

create table if not exists public.site_content (
  key          text primary key,                 -- e.g. 'home.hero.heading'
  section      text not null,                    -- admin grouping, e.g. 'Homepage'
  label        text,                             -- admin label (null: show the default text)
  type         text not null default 'text'
               check (type in ('text', 'textarea', 'markdown', 'image', 'url', 'boolean', 'number', 'list')),
  translatable boolean not null default true,    -- false: only value_en is used
  default_en   text,                             -- storefront's built-in value (written by the seed)
  default_km   text,
  value_en     text,                             -- admin override; null = use default
  value_km     text,
  help         text,                             -- hint shown under the field in the admin
  ordering     integer not null default 0,
  updated_at   timestamptz not null default now(),
  updated_by   uuid references auth.users (id) on delete set null
);

create index if not exists site_content_section_idx on public.site_content (section, ordering);

-- Keep updated_at / updated_by current on every admin edit.
create or replace function public.site_content_touch()
returns trigger
language plpgsql
as $$
begin
  new.updated_at := now();
  new.updated_by := coalesce(auth.uid(), new.updated_by);
  return new;
end;
$$;

drop trigger if exists site_content_touch on public.site_content;
create trigger site_content_touch
  before update on public.site_content
  for each row execute function public.site_content_touch();

-- ---------------------------------------------------------------------------
-- Access
-- ---------------------------------------------------------------------------
alter table public.site_content enable row level security;

-- Anyone (including signed-out shoppers) may read: this is public storefront copy.
drop policy if exists "site_content public read" on public.site_content;
create policy "site_content public read"
  on public.site_content for select
  to anon, authenticated
  using (true);

-- Staff who may edit store settings may edit storefront content: same check as
-- store_settings_staff_update (admin portal RBAC, has_permission()).
-- Only UPDATE: rows are created by site_content_seed.sql, never by the admin portal.
drop policy if exists "site_content_staff_update" on public.site_content;
create policy "site_content_staff_update"
  on public.site_content for update
  to authenticated
  using (has_permission('settings'::text, 'update'::text) is true)
  with check (has_permission('settings'::text, 'update'::text) is true);

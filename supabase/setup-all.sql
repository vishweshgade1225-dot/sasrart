-- =============================================================================
-- SASRART — ONE-TIME DATABASE SETUP (paste this whole file into Supabase SQL Editor → Run)
-- = schema + security (RLS) + storage bucket + starter content (categories, demo products, FAQs)
-- Run it once on a NEW project. Afterwards run supabase/create-admin.sql.
-- =============================================================================

-- =============================================================================
-- SASRART — database schema, security (RLS) and storage
-- Run this once on a new Supabase project (SQL Editor → paste → Run),
-- or apply it with `supabase db push`. It is safe to read top to bottom.
-- =============================================================================

create extension if not exists citext with schema extensions;

-- -----------------------------------------------------------------------------
-- Helpers
-- -----------------------------------------------------------------------------

create or replace function public.set_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

-- -----------------------------------------------------------------------------
-- Administrator profiles
-- A row here is what makes a Supabase Auth user an administrator.
-- There is NO insert policy: rows can only be added from the SQL editor
-- (or with the service-role key), so nobody can register as an admin.
-- -----------------------------------------------------------------------------

create table public.admin_profiles (
  id          uuid primary key references auth.users (id) on delete cascade,
  email       text not null,
  full_name   text check (full_name is null or char_length(full_name) <= 120),
  created_at  timestamptz not null default now()
);

comment on table public.admin_profiles is
  'Users listed here may manage the store. Add rows manually; never from the app.';

-- is_admin(): true when the signed-in user has an admin profile.
-- SECURITY DEFINER so it can read admin_profiles regardless of that table's RLS.
create or replace function public.is_admin()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.admin_profiles ap where ap.id = (select auth.uid())
  );
$$;

revoke all on function public.is_admin() from public;
grant execute on function public.is_admin() to anon, authenticated;

-- -----------------------------------------------------------------------------
-- Categories
-- -----------------------------------------------------------------------------

create table public.categories (
  id          uuid primary key default gen_random_uuid(),
  name        text not null check (char_length(btrim(name)) between 1 and 60),
  slug        text not null unique check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$' and char_length(slug) <= 80),
  description text check (description is null or char_length(description) <= 500),
  image_path  text check (image_path is null or char_length(image_path) <= 500),
  sort_order  integer not null default 0,
  is_visible  boolean not null default true,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);

create index categories_sort_idx on public.categories (sort_order, name);
create trigger categories_updated_at before update on public.categories
  for each row execute function public.set_updated_at();

-- -----------------------------------------------------------------------------
-- Products
-- price is nullable: a null price is shown as "Price on request".
-- status: available | sold_out | hidden (hidden = draft / not published).
-- -----------------------------------------------------------------------------

create table public.products (
  id              uuid primary key default gen_random_uuid(),
  name            text not null check (char_length(btrim(name)) between 1 and 120),
  slug            text not null unique check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$' and char_length(slug) <= 140),
  description     text check (description is null or char_length(description) <= 5000),
  price           numeric(10,2) check (price is null or (price >= 0 and price <= 10000000)),
  discount_price  numeric(10,2) check (discount_price is null or discount_price >= 0),
  effective_price numeric(10,2) generated always as (coalesce(discount_price, price)) stored,
  materials       text check (materials is null or char_length(materials) <= 300),
  dimensions      text check (dimensions is null or char_length(dimensions) <= 200),
  category_id     uuid references public.categories (id) on delete restrict,
  status          text not null default 'hidden' check (status in ('available', 'sold_out', 'hidden')),
  is_featured     boolean not null default false,
  is_demo         boolean not null default false,
  created_at      timestamptz not null default now(),
  updated_at      timestamptz not null default now(),
  constraint discount_below_price check (
    discount_price is null or (price is not null and discount_price < price)
  )
);

create index products_category_idx on public.products (category_id);
create index products_status_idx   on public.products (status);
create index products_created_idx  on public.products (created_at desc);
create index products_featured_idx on public.products (is_featured) where is_featured;
create trigger products_updated_at before update on public.products
  for each row execute function public.set_updated_at();

-- -----------------------------------------------------------------------------
-- Product images (ordered)
-- path is either a key inside the "media" storage bucket
-- (e.g. products/<uuid>/<file>.webp) or a site-relative URL for demo images.
-- -----------------------------------------------------------------------------

create table public.product_images (
  id          uuid primary key default gen_random_uuid(),
  product_id  uuid not null references public.products (id) on delete cascade,
  path        text not null check (char_length(path) between 1 and 500),
  alt         text check (alt is null or char_length(alt) <= 200),
  sort_order  integer not null default 0,
  created_at  timestamptz not null default now()
);

create index product_images_product_idx on public.product_images (product_id, sort_order);

-- -----------------------------------------------------------------------------
-- Website settings (exactly one row, id = 1)
-- -----------------------------------------------------------------------------

create table public.site_settings (
  id                     integer primary key default 1 check (id = 1),
  brand_name             text not null default 'SASRART' check (char_length(brand_name) between 1 and 60),
  tagline                text not null default 'Art to admire. Jewelry to treasure.' check (char_length(tagline) <= 160),
  hero_heading           text not null default 'Art to admire. Jewelry to treasure.' check (char_length(hero_heading) <= 160),
  hero_subheading        text check (hero_subheading is null or char_length(hero_subheading) <= 400),
  hero_images            text[] not null default '{}' check (cardinality(hero_images) <= 6),
  intro_heading          text check (intro_heading is null or char_length(intro_heading) <= 160),
  intro_body             text check (intro_body is null or char_length(intro_body) <= 1200),
  about_heading          text check (about_heading is null or char_length(about_heading) <= 160),
  about_body             text check (about_body is null or char_length(about_body) <= 5000),
  about_process          text check (about_process is null or char_length(about_process) <= 5000),
  about_image            text check (about_image is null or char_length(about_image) <= 500),
  featured_category_ids  uuid[] not null default '{}' check (cardinality(featured_category_ids) <= 8),
  instagram_url          text not null default 'https://www.instagram.com/sasrarts/'
                           check (instagram_url ~ '^https://(www\.)?instagram\.com/[A-Za-z0-9_.]+/?$'),
  whatsapp_number        text not null default '917386232511' check (whatsapp_number ~ '^[0-9]{10,15}$'),
  email                  text check (email is null or email ~ '^[^@\s]+@[^@\s]+\.[^@\s]+$'),
  location               text check (location is null or char_length(location) <= 160),
  business_hours         text check (business_hours is null or char_length(business_hours) <= 160),
  footer_note            text check (footer_note is null or char_length(footer_note) <= 400),
  updated_at             timestamptz not null default now()
);

create trigger site_settings_updated_at before update on public.site_settings
  for each row execute function public.set_updated_at();

-- -----------------------------------------------------------------------------
-- FAQs
-- -----------------------------------------------------------------------------

create table public.faqs (
  id          uuid primary key default gen_random_uuid(),
  question    text not null check (char_length(btrim(question)) between 1 and 300),
  answer      text not null check (char_length(btrim(answer)) between 1 and 2000),
  sort_order  integer not null default 0,
  is_visible  boolean not null default true,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);

create index faqs_sort_idx on public.faqs (sort_order);
create trigger faqs_updated_at before update on public.faqs
  for each row execute function public.set_updated_at();

-- =============================================================================
-- Row Level Security
-- Public visitors (anon) may only READ published content.
-- Only administrators (is_admin()) may create, change or delete anything.
-- =============================================================================

alter table public.admin_profiles  enable row level security;
alter table public.categories      enable row level security;
alter table public.products        enable row level security;
alter table public.product_images  enable row level security;
alter table public.site_settings   enable row level security;
alter table public.faqs            enable row level security;

-- Admin profiles: an admin can see their own row. No insert/update/delete policies.
create policy "admins read own profile" on public.admin_profiles
  for select to authenticated using (id = (select auth.uid()));

-- Categories
create policy "public reads visible categories" on public.categories
  for select to anon, authenticated using (is_visible or (select public.is_admin()));
create policy "admins insert categories" on public.categories
  for insert to authenticated with check ((select public.is_admin()));
create policy "admins update categories" on public.categories
  for update to authenticated using ((select public.is_admin())) with check ((select public.is_admin()));
create policy "admins delete categories" on public.categories
  for delete to authenticated using ((select public.is_admin()));

-- Products: published = not hidden AND (no category OR category visible)
create or replace function public.product_is_public(p public.products)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select p.status in ('available', 'sold_out')
     and (p.category_id is null or exists (
           select 1 from public.categories c where c.id = p.category_id and c.is_visible));
$$;

create policy "public reads published products" on public.products
  for select to anon, authenticated
  using ((select public.is_admin()) or public.product_is_public(products));
create policy "admins insert products" on public.products
  for insert to authenticated with check ((select public.is_admin()));
create policy "admins update products" on public.products
  for update to authenticated using ((select public.is_admin())) with check ((select public.is_admin()));
create policy "admins delete products" on public.products
  for delete to authenticated using ((select public.is_admin()));

-- Product images follow their product's visibility
create policy "public reads images of published products" on public.product_images
  for select to anon, authenticated
  using (
    (select public.is_admin())
    or exists (select 1 from public.products p
               where p.id = product_images.product_id and public.product_is_public(p))
  );
create policy "admins insert product images" on public.product_images
  for insert to authenticated with check ((select public.is_admin()));
create policy "admins update product images" on public.product_images
  for update to authenticated using ((select public.is_admin())) with check ((select public.is_admin()));
create policy "admins delete product images" on public.product_images
  for delete to authenticated using ((select public.is_admin()));

-- Site settings: everyone reads; only admins update. No insert/delete from the app.
create policy "public reads settings" on public.site_settings
  for select to anon, authenticated using (true);
create policy "admins update settings" on public.site_settings
  for update to authenticated using ((select public.is_admin())) with check ((select public.is_admin()));

-- FAQs
create policy "public reads visible faqs" on public.faqs
  for select to anon, authenticated using (is_visible or (select public.is_admin()));
create policy "admins insert faqs" on public.faqs
  for insert to authenticated with check ((select public.is_admin()));
create policy "admins update faqs" on public.faqs
  for update to authenticated using ((select public.is_admin())) with check ((select public.is_admin()));
create policy "admins delete faqs" on public.faqs
  for delete to authenticated using ((select public.is_admin()));

-- Table privileges (RLS still applies on top of these)
revoke all on public.admin_profiles, public.categories, public.products,
              public.product_images, public.site_settings, public.faqs from anon, authenticated;
grant select on public.categories, public.products, public.product_images,
                public.site_settings, public.faqs to anon, authenticated;
grant insert, update, delete on public.categories, public.products,
                public.product_images, public.faqs to authenticated;
grant update on public.site_settings to authenticated;
grant select on public.admin_profiles to authenticated;

-- The one settings row
insert into public.site_settings (id) values (1) on conflict (id) do nothing;

-- =============================================================================
-- Storage: one public-read "media" bucket for product, category and site images.
-- Only administrators can upload, replace or delete files.
-- Limits: 5 MB per file, JPEG / PNG / WebP / AVIF only.
-- =============================================================================

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('media', 'media', true, 5242880, array['image/jpeg', 'image/png', 'image/webp', 'image/avif'])
on conflict (id) do update
  set public = excluded.public,
      file_size_limit = excluded.file_size_limit,
      allowed_mime_types = excluded.allowed_mime_types;

create policy "admins upload media" on storage.objects
  for insert to authenticated
  with check (bucket_id = 'media' and (select public.is_admin()));
create policy "admins update media" on storage.objects
  for update to authenticated
  using (bucket_id = 'media' and (select public.is_admin()))
  with check (bucket_id = 'media' and (select public.is_admin()));
create policy "admins delete media" on storage.objects
  for delete to authenticated
  using (bucket_id = 'media' and (select public.is_admin()));
-- Listing files is admin-only; public image URLs still work because the bucket is public.
create policy "admins list media" on storage.objects
  for select to authenticated
  using (bucket_id = 'media' and (select public.is_admin()));


-- =============================================================================
-- SASRART — starter content
-- Categories, starter FAQs, homepage text and DEMO products.
-- Every demo product has is_demo = true, a "Demo" badge on the website,
-- no price ("Price on request") and a grey PLACEHOLDER image.
-- Delete them from the admin dashboard once real products are added.
-- =============================================================================

insert into public.categories (name, slug, description, image_path, sort_order) values
  ('Earrings',          'earrings',          'Handmade earrings.',                       '/placeholders/earrings-1.svg',  1),
  ('Necklaces',         'necklaces',         'Handmade necklaces and pendants.',         '/placeholders/necklaces-1.svg', 2),
  ('Bracelets',         'bracelets',         'Handmade bracelets.',                      '/placeholders/bracelets-1.svg', 3),
  ('Rings',             'rings',             'Handmade rings.',                          '/placeholders/rings-1.svg',     4),
  ('Paintings',         'paintings',         'Original paintings.',                      '/placeholders/paintings-1.svg', 5),
  ('Artwork',           'artwork',           'Original artwork.',                        '/placeholders/artwork-1.svg',   6),
  ('Handmade Gifts',    'handmade-gifts',    'Handmade pieces for gifting.',             '/placeholders/gifts-1.svg',     7),
  ('Custom Creations',  'custom-creations',  'Pieces made to order. Request yours on WhatsApp.', '/placeholders/custom-1.svg', 8)
on conflict (slug) do nothing;

-- Demo products: two per category
with c as (select id, slug from public.categories),
d(slug, cat, n, featured, img) as (values
  ('demo-earrings-01',  'earrings',         'Demo Earrings 01',  true,  'earrings'),
  ('demo-earrings-02',  'earrings',         'Demo Earrings 02',  false, 'earrings'),
  ('demo-necklace-01',  'necklaces',        'Demo Necklace 01',  true,  'necklaces'),
  ('demo-necklace-02',  'necklaces',        'Demo Necklace 02',  false, 'necklaces'),
  ('demo-bracelet-01',  'bracelets',        'Demo Bracelet 01',  false, 'bracelets'),
  ('demo-bracelet-02',  'bracelets',        'Demo Bracelet 02',  false, 'bracelets'),
  ('demo-ring-01',      'rings',            'Demo Ring 01',      true,  'rings'),
  ('demo-ring-02',      'rings',            'Demo Ring 02',      false, 'rings'),
  ('demo-painting-01',  'paintings',        'Demo Painting 01',  true,  'paintings'),
  ('demo-painting-02',  'paintings',        'Demo Painting 02',  false, 'paintings'),
  ('demo-artwork-01',   'artwork',          'Demo Artwork 01',   false, 'artwork'),
  ('demo-artwork-02',   'artwork',          'Demo Artwork 02',   true,  'artwork'),
  ('demo-gift-01',      'handmade-gifts',   'Demo Gift 01',      true, 'gifts'),
  ('demo-gift-02',      'handmade-gifts',   'Demo Gift 02',      false, 'gifts'),
  ('demo-custom-01',    'custom-creations', 'Demo Custom Piece 01', false, 'custom'),
  ('demo-custom-02',    'custom-creations', 'Demo Custom Piece 02', false, 'custom')
),
ins as (
  insert into public.products (name, slug, description, category_id, status, is_featured, is_demo, created_at)
  select d.n, d.slug,
         'Demo product shown with a placeholder image. Replace it with your own photos, description, price, materials and dimensions from the admin dashboard.',
         c.id, 'available', d.featured, true,
         now() - (row_number() over ()) * interval '1 hour'
  from d join c on c.slug = d.cat
  on conflict (slug) do nothing
  returning id, slug
)
insert into public.product_images (product_id, path, alt, sort_order)
select ins.id, '/placeholders/' || d.img || '-' || g.i || '.svg', 'Placeholder image for ' || d.n, g.i - 1
from ins
join d on d.slug = ins.slug
cross join (values (1), (2), (3)) as g(i);

-- One demo piece marked sold out so the status can be seen on the site
update public.products set status = 'sold_out' where slug = 'demo-bracelet-02';

-- Starter FAQs (based only on how the business works: enquiries over WhatsApp, no online checkout)
insert into public.faqs (question, answer, sort_order) values
  ('How do I buy a piece?',
   'Tap “Enquire on WhatsApp” on any product. A message with the product name and price opens in WhatsApp, and we will reply with details.', 1),
  ('Can I pay online on the website?',
   'No. There is no online checkout. Purchases and payments are arranged directly over WhatsApp.', 2),
  ('Do you make custom art or jewelry?',
   'Yes. Use the Custom Order page to describe what you would like and your budget; it is sent to us on WhatsApp.', 3),
  ('Do I need an account?',
   'No account is needed. You can save favourites on your device with the heart icon.', 4),
  ('How do I ask about delivery?',
   'Send us a message on WhatsApp and we will share the details for your location.', 5);

-- Homepage and About text. A starting draft: the owner should review and edit it.
update public.site_settings set
  hero_heading    = 'Art to admire. Jewelry to treasure.',
  hero_subheading = 'Original art and handmade jewelry by Sahasra Upparapally.',
  hero_images     = array['/placeholders/hero-1.svg', '/placeholders/hero-2.svg', '/placeholders/hero-3.svg'],
  intro_heading   = 'Made by hand, one piece at a time.',
  intro_body      = 'SASRART brings together original artwork and handmade jewelry. Browse the collections, save your favourites, and message us on WhatsApp to enquire or to request something made just for you.',
  about_heading   = 'Sahasra Upparapally',
  about_body      = 'Sahasra Upparapally is the artist behind SASRART, where she creates original art and handmade jewelry.

[Placeholder: add your own story here from the admin dashboard → Website content → About the artist.]',
  about_process   = 'Idea — A piece begins with an idea: a colour, a shape, or a request from you.
Making — Each piece is made by hand.
Finishing — The finished piece is photographed and shared here and on Instagram.',
  about_image     = '/placeholders/about.svg',
  featured_category_ids = (select coalesce(array_agg(id order by sort_order), '{}') from public.categories
                           where slug in ('earrings', 'necklaces', 'paintings')),
  footer_note     = 'Every piece is handmade. Enquiries and orders are handled on WhatsApp.'
where id = 1;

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

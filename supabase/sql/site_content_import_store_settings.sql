-- OPTIONAL, one-time: copy the storefront copy that the admin portal currently keeps in
-- store_settings (row id = 1) into site_content, so the new content editor starts from
-- what is live today.
--
-- Run after site_content.sql and site_content_seed.sql, and only when the admin portal
-- edits these fields through site_content. After this, edits to the old store_settings
-- columns no longer show on the storefront for these keys (site_content wins).
-- Until then the storefront already falls back to store_settings by itself.
--
-- Only fills keys that have no value yet, so it is safe to run more than once.

with s as (
  select to_jsonb(ss) as j from public.store_settings ss where ss.id = 1
),
map(key, col) as (
  values
    ('home.hero.heading',            'hero_heading'),
    ('home.hero.subheading',         'hero_subheading'),
    ('home.hero.button_text',        'hero_button_text'),
    ('home.hero.button_link',        'hero_button_link'),
    ('home.promo.heading',           'promo_heading'),
    ('home.promo.subheading',        'promo_subheading'),
    ('home.promo.button_text',       'promo_button_text'),
    ('home.promo.button_link',       'promo_button_link'),
    ('home.promo.image',             'promo_image'),
    ('about.heading',                'about_heading'),
    ('about.text',                   'about_text'),
    ('about.image',                  'about_image'),
    ('about.principles.heading',     'about_principles_heading'),
    ('about.principles.1_title',     'about_p1_title'),
    ('about.principles.1_text',      'about_p1_desc'),
    ('about.principles.2_title',     'about_p2_title'),
    ('about.principles.2_text',      'about_p2_desc'),
    ('about.principles.3_title',     'about_p3_title'),
    ('about.principles.3_text',      'about_p3_desc'),
    ('about.cta.heading',            'about_cta_heading'),
    ('about.cta.button_text',        'about_cta_button_text'),
    ('about.cta.button_link',        'about_cta_button_link'),
    ('product.trust_1',              'product_trust_1'),
    ('product.trust_2',              'product_trust_2'),
    ('product.trust_3',              'product_trust_3'),
    ('social.instagram',             'social_instagram')
)
update public.site_content c
set value_en = nullif(trim(s.j ->> map.col), '')
from map, s
where c.key = map.key
  and c.value_en is null
  and nullif(trim(s.j ->> map.col), '') is not null;

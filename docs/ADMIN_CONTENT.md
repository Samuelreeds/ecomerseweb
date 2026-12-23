# Storefront content editor: what the admin portal needs

The storefront reads all of its editable text, images, links and switches from one table,
`public.site_content`, in the shared Supabase database. The admin portal edits that table.
Nothing else is needed on the storefront side: a change shows up on the live site within
5 minutes, or right away after a page reload for visitors who have no cached copy.

## Setup (once, in the Supabase SQL editor)

1. `supabase/sql/site_content.sql`: creates the table, the read policy and the `updated_at` trigger.
2. Editing is allowed for staff with `has_permission('settings', 'update')`, the same rule as
   `store_settings` (policy `site_content_staff_update` in `site_content.sql`).
3. `supabase/sql/site_content_seed.sql`: adds one row per editable item (433 at the moment).
4. Optional: `supabase/sql/site_content_import_store_settings.sql` copies today's hero, promo,
   About and trust-badge text from `store_settings`. Run it when the admin portal switches
   to this editor (see "Older store_settings fields" below).

## Ready-made editor

[admin-portal/ContentEditor.jsx](admin-portal/ContentEditor.jsx) is a complete editor page
that does everything below. Copy it into the admin project, fix the `supabase` import path if
needed, add a route and a menu item, and limit the route to staff with the settings permission.

It is installed in the Noir admin portal as `src/pages/admin/StorefrontContent.jsx`
(Web Setting → Storefront Content, route `/storefront-content`), adapted to the portal's
layout, WebP image compression and `useAdminAccess` permission checks. Change that copy when
the editor needs new features; this one is only a reference.

## Table

| column | meaning |
|---|---|
| `key` | fixed id used by the storefront, e.g. `home.hero.heading`. Never rename or edit it. |
| `section` | group to show it under, e.g. `Homepage`, `Checkout`, `Footer` |
| `label` | admin label. Null for plain UI text: show `default_en` as the label instead. |
| `type` | which input to show (see below) |
| `translatable` | `true`: edit English and Khmer. `false`: only `value_en` is used. |
| `default_en`, `default_km` | the storefront's built-in value. Show it as the placeholder. Read-only. |
| `value_en`, `value_km` | **the admin's edit.** `null` means "use the default". |
| `help` | hint to show under the input |
| `ordering` | sort order within the section |

## Editor behaviour

- List rows grouped by `section`, sorted by `ordering`, with a search box over `key`,
  `label`, `default_en` and `value_en`.
- For each row, show `default_en` / `default_km` as placeholders and save to `value_en` / `value_km`.
- **Reset to default** = set the value to `null`. Do not save an empty string unless the admin
  wants the item blank. For optional text (trust badges, About principles) an empty string hides it.
- Inputs by `type`:

| type | input | stored as |
|---|---|---|
| `text` | single line | text |
| `textarea` | multi-line; line breaks are kept | text |
| `markdown` | multi-line with preview (`## heading`, `**bold**`, `- item`) | text |
| `image` | upload to the bucket the portal already uses for sliders and categories, then store the **public URL** | text |
| `url` | single line. Store paths (`/shop?filter=new`) or full `https://` links. | text |
| `boolean` | switch | `'true'` / `'false'` |
| `number` | number input | text, e.g. `'8'` |
| `list` | multi-line, **one item per line** | text with `\n` |

- Placeholders in braces such as `{count}`, `{query}`, `{shipping_pp}` are filled in by the
  storefront. Keep them in both languages; show a warning if an edit removes one that is in
  the default.

## Notable settings

| key | what it does |
|---|---|
| `home.sections.order` | homepage section order, one per line: `hero`, `marquee`, `featured`, `categories`, `new_arrivals`, `promo`, `best_sellers`. Leaving one out hides it. |
| `home.<section>.enabled` | show or hide each homepage section |
| `announcement.enabled` / `.text` / `.link` | bar above the header on every store page |
| `checkout.khqr_image` | **the payment QR customers scan.** Only upload the store's real merchant KHQR. |
| `store.exchange_rate` | KHR per USD for riel prices |
| `store.name`, `store.logo` | header logo, footer, browser tab and SEO |
| `legal.*.body` | the four policy pages, in markdown |
| `social.*` | footer icons; an empty URL hides the icon |
| `store.support_telegram_url` | the forgot-password page's "Contact via Telegram" button |

## Older `store_settings` fields

The hero, promo, About, trust-badge and Instagram fields that the portal edits today in
`store_settings` still work: for those keys the storefront uses
`site_content` value → `store_settings` column → built-in default.
Once the portal edits them through `site_content`, run the import script and remove the old fields from the portal's settings page.
Shipping fees, tax, contact details, the ad popup switch and Telegram-only checkout stay
in `store_settings`.

## When the storefront adds new text

Storefront developers write UI text as `t('English', 'Khmer', 'section.key')`, run
`npm run content:seed`, and re-run `supabase/sql/site_content_seed.sql`. The seed only
updates defaults, labels and sections. It never touches `value_en` / `value_km`.
New keys appear in the editor automatically.

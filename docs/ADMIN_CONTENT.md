# Storefront content editor: what the admin portal needs

The storefront reads all of its editable text, images, links and switches from one table,
`public.site_content`, in the shared Supabase database. The admin portal edits that table.
Nothing else is needed on the storefront side: a change shows up on the live site within
5 minutes, or right away after a page reload for visitors who have no cached copy.

## Setup (once, in the Supabase SQL editor)

1. `supabase/sql/site_content.sql`: creates the table, the read policy and the `updated_at` trigger.
2. Editing is allowed for staff with `has_permission('settings', 'update')`, the same rule as
   `store_settings` (policy `site_content_staff_update` in `site_content.sql`).
3. `supabase/sql/site_content_seed.sql`: adds one row per editable item (see the generated file for the current count).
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
| `home.scents.enabled` | `true` (default): the scent homepage (`NoirCollection`). `false`: the original homepage sections below. |
| `home.scents.extra_sections` | also show the original homepage sections below the scents |
| `home.scents.*` | scent homepage text, plus pictures: `hero_image`, `story_image`, `trade_image`, and per scent (`apple`, `lemon`, `lychee`, `passion`) `<scent>_photo`, `<scent>_splash`, `<scent>_bottle`. An empty `_photo` or `_splash` keeps the built-in illustration. `collection_title`: in English the last word is set in italics. |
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

The hero, promo, About, trust-badge and Instagram text used to be edited in `store_settings`.
It was copied into `site_content` (`site_content_import_store_settings.sql`), the admin portal's
Web Setup page no longer edits it, and the storefront no longer reads those columns: an empty
`site_content` value now means the built-in default. The old columns can be dropped later.
Shipping fees, tax, contact details (email, phone, address), the ad popup switch and
Telegram-only checkout stay in `store_settings`; the Storefront Content page edits the
contact details there directly. The `genders` column (old "Store Filters") is not read by the
storefront and is no longer edited.

## Where things are edited in the admin portal (Web Setting)

| Menu item | What it edits |
|---|---|
| Storefront Content | `site_content` texts, pictures and switches; contact details; the About page's past events (`events` table) |
| Homepage Slider | `sliders` table (the original homepage only; the scent homepage uses `home.scents.hero_image`) |
| Popup Advertisement | `advertisements` table, the popup on/off switch (`store_settings.ad_modal_enabled`) and its delay (`home.ad_popup.delay_seconds`) |
| Shipping & Checkout | shipping fees, tax and Telegram-only checkout (`store_settings`) |

Checkout and the shipping policy page read these through `useStoreSettings` / `checkoutRules`
(`src/hooks/useStoreSettings.js`), which also holds the default fees ($1.50 Phnom Penh,
$2.50 provinces) used when a value is missing.

## Wholesale page

`/wholesale` (linked from the footer) is where customers apply for a wholesale (B2B) account. It
replaces the "Business Account" box that used to be on the account Profile page. Its texts are the
`wholesale.*` keys.

How it works (database release 10, `sql/release10-wholesale.sql`):

- **Applying.** A signed-in customer fills in the form. `submit_wholesale_application()` creates
  the `b2b_companies` row and links it to their profile. A rejected application can be updated
  and sent again.
- **Reviewing.** Staff review in the admin portal under B2B Portal → Companies. Approving puts the
  company in a tier; rejecting can include a reason the customer sees. The customer gets a
  notification either way.
- **Pricing.** Tiers are set under B2B Portal → Tiers. An approved company in an **Active** tier
  gets the tier's discount off the shop price (sale prices included) once an order meets the
  tier's minimum packs and minimum USD. `create_checkout_order()` applies it on the server;
  `src/lib/wholesale.js` shows the same numbers on the product page, in the cart and at checkout.
  Draft or Suspended tiers give no discount.
- **Tier cards.** The Wholesale page shows a card for each Active tier: its description and
  benefits (English and Khmer, edited under "Shown to customers" in the tier editor; release 10b),
  the discount, and the order terms (minimum order, minimum per product, case size, deposit,
  payment days). Margins and costs are never sent to the storefront. Since release 12 checkout
  enforces all of these terms; see "Wholesale terms (release 12)" below.

## Campaigns (release 11)

Admin → **Campaigns** (permission `promotions:read` to view, `promotions:manage` to edit).

- **Types.** Sale (% or $ off products, categories or everything), order discount, buy more
  save (N or more), buy X get Y, free gift and free shipping. Every type except Sale can have a
  promo code; without one it applies automatically. Codes can be limited (total uses, uses per
  customer, first order only; the last two need a signed-in customer).
- **How they combine.** Each item gets its best sale. Each order gets its best order discount
  (order discount / buy more save / buy X get Y), one free gift and free shipping. A customer
  types one code; when an automatic deal is worth more, the code is not used and the customer is
  told. Approved wholesale customers keep their wholesale price and get no campaigns.
- **Where prices are decided.** `_price_cart()` in the database. The cart and checkout show its
  quote (`price_cart()`, `src/lib/cart-quote.js`) and `create_checkout_order_v3()` charges it, so
  they always agree. Orders keep `discount_total`, the campaigns applied (`orders.promotions`) and
  the code (`orders.promo_code`); `promotion_redemptions` counts uses.
- **What the storefront shows.** Sale prices on product cards and pages (`src/lib/promotions.js`
  mirrors the server's sale rule), the announcement bar (campaigns marked "Announce it", with an
  optional countdown, take turns with the message under Announcement bar), and the homepage promo
  banner (a campaign marked "Feature on the homepage banner" sets its button link and countdown).
  Promo codes are never sent to the storefront.
- **Khmer names (release 12).** A campaign can have a Khmer name (`promotions.name_km`). The
  cart, checkout and product page show it to Khmer shoppers. When it is empty they see the English
  name.
- **Uses (release 12).** A code use is given back when its order is cancelled or the payment fails
  or expires. It is counted again if the order is re-opened. "First order only" ignores cancelled
  orders.

## Wholesale terms (release 12)

Database release 12 (`sql/release12-wholesale-terms.sql`) makes checkout enforce every tier term.

- **Pack rules.** The wholesale price applies only when every product meets the tier's minimum
  per product (`min_packs_per_sku`) in whole cases (`case_multiple`), and the order meets the tier
  minimum. Until then the shop price applies. The cart lists each product to change, with a
  **Round up quantities** button (capped by stock). The server rule is in `_price_cart()`;
  `src/lib/wholesale.js` mirrors it for the cart.
- **Deposit and credit.** When a tier has a deposit (`deposit_pct` below 1) or credit days, the
  order keeps its terms in `orders.payment_terms`:
  - The customer transfers only the deposit at checkout.
  - With credit days and no deposit, nothing is paid at checkout.
  - The balance is due on delivery (credit days = 0) or within the credit days after delivery.
  - Customers see the deposit, the balance, the due date and any overdue balance under My Orders.
    They upload the balance receipt there. `src/lib/order-payment.js` works this out.
- **Admin order steps.**
  - **Approve Deposit** sets the payment to *Deposit Paid*. Packing can start then; with credit
    only, packing can start straight away.
  - **Approve Balance** or **Mark Balance Paid** sets the payment to *Paid*.
  - Rejecting a balance receipt puts the order back to *Deposit Paid* (or *Unpaid* for credit
    only). The order is not cancelled.
  - An order that is delivered but still has a balance stays *Open* until it is paid. Sales
    exports count only *Paid* orders.
- **Quotations.** A new quote starts at the company's tier price. Staff can still edit each price.
  **Convert to Order** creates the order for the company's customer at the quoted prices, with
  the company address, the tier's payment terms and reserved stock. The customer is notified and
  pays it under My Orders. Only staff with `b2b:manage` can convert.
- **Packages.** Each tier editor has a **Packages** list (`b2b_packages`): ready-made pack mixes
  with an optional extra discount and costs. They are internal and customers do not see them.

## When the storefront adds new text

Storefront developers write UI text as `t('English', 'Khmer', 'section.key')`, run
`npm run content:seed`, and re-run `supabase/sql/site_content_seed.sql`. The seed only
updates defaults, labels and sections. It never touches `value_en` / `value_km`.
New keys appear in the editor automatically.

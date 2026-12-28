# NOIR MTD · Storefront release

27 December 2026

This is the complete React storefront source. The separate HTML file is a local demonstration with example prices and inventory. Use the source project for deployment.

## What changed

- The homepage introduces Green Apple, Lemon, Lychee and Passion with swipeable artwork, a two-question scent finder, a product gallery and saved scents. Customers can also visit `/#scent-finder` directly.
- The finder links to the matching variant in the existing shop. The product page uses its current price, photo and stock. A sold-out variant keeps its own restock form. An unavailable or ambiguous SKU never silently selects another scent.
- The updated header, footer and About page include English and Khmer content. The company profile opens from the homepage, About and footer. The PDF is in `public/noir-home/`.
- The existing account, checkout, payments and admin services remain in place. No database changes or live orders were made during development.

## Build and preview

Use the existing hosting project for noirmtd.com. The project root is the folder containing `package.json` and `vercel.json`. Keep its current domain, environment settings and routing rules. Keep the previous deployment available for rollback.

1. Unzip the project. Merge the changes in a preview branch, preserving any later work on the hosted repository.
2. Use the existing public Supabase project URL, public anonymous key and site URL in the host's settings. The variable names are `VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY` and `VITE_SITE_URL`. For local work, copy `.env.example` to an untracked `.env`. Keep private credentials out of the frontend.
3. Use the following commands with a supported Node version. The local checks used Node 24. The build script reads the product list to generate the sitemap, so its Supabase connection must work at build time.

```sh
npm ci
npm run content:check
npm run lint
node --test tests/*.test.mjs
npm run build
npm run preview
```

The static output directory is `dist`. For development, run `npm run dev`. The storefront content editor changes text and settings. Deploying the React code requires the hosting project.

## Check before publishing

| Scent | Active variant SKU | Expected result |
| --- | --- | --- |
| Green Apple | NOIR-DW50-1 | Green Apple selected |
| Lemon | NOIR-DW50-2 | Lemon selected |
| Lychee | NOIR-DW50-3 | Lychee selected |
| Passion | NOIR-DW50-4 | Passion selected |

Confirm each SKU appears once in the catalog and the variant image, price and quantity match the admin record. The product ID is resolved dynamically. If you change these SKUs, update `src/lib/noir-catalog.js` and the tests. A missing match leads to the shop without a guessed price.

Check the preview on mobile and desktop. Switch between English and Khmer, compare USD and KHR, add a scent to the bag, change quantity, and verify checkout totals in a test environment. Check the company profile, contact details, wholesale link and any active promotions. Review existing admin content overrides, especially the logo, About text and images. These override the built-in defaults. Promote the verified preview through the host.

## Editing and rollback

The updated homepage works with built-in defaults. If the existing admin editor needs the new fields, review the generated `supabase/sql/site_content_seed.sql` with the database owner and apply it through the usual release process after testing. It updates defaults and labels while preserving existing English and Khmer overrides. No schema change is required for an existing content table.

In **Web Setting → Storefront Content → Homepage**, edit the scent homepage's bilingual text and pictures, section by section, with a preview. The original sections are under **Original homepage**; every key is also under **All settings → Scent collection**. Set `home.scents.extra_sections` to true to add the previous homepage sections below the illustrated collection. Set `home.scents.enabled` to false for the previous homepage layout. The navigation still opens the finder. For a full rollback, restore the previous deployment.

## Verification

The build passed with an isolated sitemap response matching the product in the supplied sitemap. Lint, content validation and eight unit tests passed. Browser tests covered all four results in English and Khmer, SKU selection, sold-out controls, saved scents, cart persistence, currency switching and keyboard focus. Stock and prices were simulated. Live account, payment and order processing still require staging verification.

The command `npm run typecheck -- --noEmit` returned the same 43 diagnostics on the original and updated sources. They relate to existing UI component types, authentication context, environment declarations, error logging, Telegram and password reset. No new diagnostics were introduced.

For an optional repeatable browser check use a clean development copy with no Supabase variables, so the client uses its placeholder host. Install Playwright separately and provide Chromium. Run `npm run dev -- --host 127.0.0.1 --port 5178 --strictPort` and then `node tests/storefront.smoke.cjs` in a second terminal. This test uses local sample data, intercepts external requests, and never submits orders.

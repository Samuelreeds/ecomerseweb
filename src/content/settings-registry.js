import { SCENT_SETTINGS } from "./scent-settings.js";

/**
 * Typed storefront settings the admin portal can change (site_content table).
 *
 * Plain UI text is not listed here: it is written inline as t('English', 'Khmer', '<key>')
 * and collected by scripts/generate-content-seed.js. This file holds everything else:
 * images, links, on/off switches, numbers, lists and long markdown text.
 *
 * Fields:
 *   section       group shown in the admin portal
 *   label         what the admin sees
 *   type          text | textarea | markdown | image | url | boolean | number | list
 *                 (list = one item per line)
 *   translatable  true when English and Khmer values are kept separately
 *   en, km        defaults used while the admin has not set a value
 *   help          optional hint for the admin
 *
 * After adding or changing an entry, run `npm run content:seed` and apply
 * supabase/sql/site_content_seed.sql so the admin portal lists it.
 */

const TERMS_EN = `_Last updated: August 2026_

## 1. Introduction
Welcome to NOIR MTD. These Terms & Conditions govern your use of our website and the purchase of products from us. By accessing our website, you agree to be bound by these terms.

## 2. Intellectual Property
All content published and made available on our site, including images, text, logos, and documents, is the property of NOIR MTD and the site's creators.

## 3. Sales and Goods
These terms govern the sale of cleaning and fragrance products available on our site. We are under a legal duty to supply goods that match the description provided, meet quality standards, and are fit for purpose.

## 4. Payments
We accept local bank transfers (KHQR) and Cash on Delivery (where applicable). All payments must be verified by our team before orders are confirmed and fulfilled. NOIR MTD reserves the right to cancel any order if fraudulent activity is suspected.`;

const PRIVACY_EN = `_Last updated: August 2026_

## 1. Data Collection
We collect personal information necessary to fulfill your orders and provide a personalized shopping experience. This includes your name, email address, phone number, and shipping address.

## 2. Use of Information
Your data is strictly used for order processing, delivery, and internal operational analytics. We do not sell your personal data to third-party marketing agencies.

## 3. Security
We utilize industry-standard encryption and secure database infrastructure (Supabase) to protect your personal information. Payment processing via KHQR occurs outside our servers, ensuring your banking credentials remain private.

## 4. Cookies & Analytics
We use essential cookies to maintain your shopping cart and session. We may utilize privacy-friendly analytics to understand storefront performance and improve our services.`;

const SHIPPING_EN = `_Last updated: August 2026_

## 1. Delivery Zones & Fees
We proudly deliver across Cambodia. Standard shipping rates apply based on your location:

- **Phnom Penh:** {shipping_pp}
- **Provinces:** {shipping_province}

## 2. Processing Times
Orders are processed within 1-2 business days after payment verification. You will receive tracking updates in your Account Dashboard as your order moves from Packed to Shipped.

## 3. Failed Deliveries
If our courier cannot reach you after multiple attempts, the package will be returned to our facility. A re-delivery fee may apply for subsequent attempts.`;

const RETURNS_EN = `_Last updated: August 2026_

## 1. Return Eligibility
Due to the nature of our cleaning and fragrance products, we only accept returns for items that are defective, damaged upon arrival, or incorrect. Returns must be requested within 7 days of delivery.

## 2. Process
To initiate a return, please contact our support team via Telegram or email with your Order Reference Number (e.g., MA-1A2B3C4D) and photographic proof of the issue.

## 3. Refunds
Approved refunds will be processed back to your original payment method (bank transfer) within 3-5 business days. Delivery fees are non-refundable unless the error was on our part.`;

const LEGAL_HELP = "Markdown: ## heading, **bold**, - list item. {shipping_pp} and {shipping_province} are replaced with the shipping fees from store settings.";

/** @type {Record<string, { section: string, label: string, type: string, translatable?: boolean, en?: any, km?: any, help?: string }>} */
export const CONTENT_SETTINGS = {
  // ---- Store / brand ----
  "store.name": { section: "Store", label: "Store name (browser tab, SEO, footer)", type: "text", en: "NOIR MTD" },
  "store.logo": { section: "Store", label: "Logo image", type: "image", en: "/logo.png" },
  "store.exchange_rate": { section: "Store", label: "KHR per 1 USD (prices in riel)", type: "number", en: 4100 },
  "store.seo_description": { section: "Store", label: "Homepage description for Google and link previews", type: "textarea", translatable: true, en: "NOIR MTD: premium household essentials from Phnom Penh, with delivery across Cambodia.", km: "NOIR MTD៖ ផលិតផលប្រើប្រាស់ក្នុងផ្ទះគុណភាពខ្ពស់ពីភ្នំពេញ ដឹកជញ្ជូនទូទាំងប្រទេសកម្ពុជា។" },
  "store.support_telegram_url": { section: "Store", label: "Support Telegram link (forgot password page)", type: "url", en: "", help: "e.g. https://t.me/yourname. Empty: the page points customers to the Contact page." },

  // ---- Announcement bar (top of every store page) ----
  "announcement.enabled": { section: "Announcement bar", label: "Show announcement bar", type: "boolean", en: false },
  "announcement.text": { section: "Announcement bar", label: "Announcement text", type: "text", translatable: true, en: "", km: "" },
  "announcement.link": { section: "Announcement bar", label: "Announcement link (optional)", type: "url", en: "" },

  // ---- Social links (footer). Empty hides the icon. ----
  "social.instagram": { section: "Social links", label: "Instagram URL", type: "url", en: "" },
  "social.facebook": { section: "Social links", label: "Facebook URL", type: "url", en: "https://www.facebook.com/profile.php?id=61592560277118" },
  "social.telegram": { section: "Social links", label: "Telegram URL", type: "url", en: "https://t.me/jyongwang" },
  "social.tiktok": { section: "Social links", label: "TikTok URL", type: "url", en: "" },

  // ---- Homepage layout ----
  ...SCENT_SETTINGS,
  "home.scents.enabled": { section: "Scent collection", label: "Use the illustrated NOIR homepage", type: "boolean", en: true, help: "Turn off to restore the original home layout. The finder stays accessible from navigation." },
  "home.scents.extra_sections": { section: "Scent collection", label: "Show the original shop sections below the collection", type: "boolean", en: false, help: "Uses Homepage section order. The original slider remains available in the classic layout." },
  "home.sections.order": {
    section: "Homepage", label: "Section order (one per line)", type: "list",
    en: "hero\nmarquee\nfeatured\ncategories\nnew_arrivals\npromo\nbest_sellers",
    help: "Allowed: hero, marquee, featured, categories, new_arrivals, promo, best_sellers. Leave a name out to hide that section.",
  },
  "home.hero.enabled": { section: "Homepage", label: "Show hero slider", type: "boolean", en: true },
  "home.hero.interval_seconds": { section: "Homepage", label: "Slider: seconds per slide", type: "number", en: 5 },
  "home.hero.button_link": { section: "Homepage", label: "Hero button link (when the slide has none)", type: "url", en: "/shop" },
  "home.marquee.enabled": { section: "Homepage", label: "Show scrolling text strip", type: "boolean", en: true },
  "home.marquee.words": { section: "Homepage", label: "Scrolling text strip (one item per line)", type: "list", translatable: true, en: "NOIR MTD\nHome Care\nDishwashing Liquid\nOfficial Store", km: "NOIR MTD\nផលិតផលថែទាំគេហដ្ឋាន\nទឹកលាងចាន\nហាងផ្លូវការ" },
  "home.featured.enabled": { section: "Homepage", label: "Show Featured products", type: "boolean", en: true },
  "home.featured.limit": { section: "Homepage", label: "Featured: number of products", type: "number", en: 8 },
  "home.categories.enabled": { section: "Homepage", label: "Show Categories", type: "boolean", en: true },
  "home.new_arrivals.enabled": { section: "Homepage", label: "Show New Arrivals", type: "boolean", en: true },
  "home.new_arrivals.limit": { section: "Homepage", label: "New Arrivals: number of products", type: "number", en: 6 },
  "home.promo.enabled": { section: "Homepage", label: "Show promo banner", type: "boolean", en: true },
  "home.promo.image": { section: "Homepage", label: "Promo banner image", type: "image", en: "/noir-home/assets/fruit.jpg" },
  "home.promo.button_link": { section: "Homepage", label: "Promo button link", type: "url", en: "/shop" },
  "home.best_sellers.enabled": { section: "Homepage", label: "Show Best Sellers", type: "boolean", en: true },
  "home.best_sellers.limit": { section: "Homepage", label: "Best Sellers: number of products", type: "number", en: 6 },
  "home.ad_popup.delay_seconds": { section: "Homepage", label: "Ad popup: delay before it opens (seconds)", type: "number", en: 2 },

  // ---- About page ----
  "about.image": { section: "About page", label: "Hero image", type: "image", en: "/noir-home/assets/green-apple-kitchen.jpg" },
  "about.principles.enabled": { section: "About page", label: "Show Principles section", type: "boolean", en: true },
  "about.archive.enabled": { section: "About page", label: "Show Events archive", type: "boolean", en: true },
  "about.cta.enabled": { section: "About page", label: "Show closing call-to-action", type: "boolean", en: true },
  "about.cta.button_link": { section: "About page", label: "Call-to-action link", type: "url", en: "/shop" },

  // ---- Footer ----
  "footer.newsletter.enabled": { section: "Footer", label: "Show newsletter block", type: "boolean", en: true },

  // ---- Product page ----
  "product.low_stock_threshold": { section: "Product page", label: "Show “Low stock” at or below this quantity", type: "number", en: 5 },
  "product.related.enabled": { section: "Product page", label: "Show related products", type: "boolean", en: true },

  // ---- Checkout ----
  "checkout.khqr_image": {
    section: "Checkout", label: "Merchant KHQR image (payment QR)", type: "image", en: "",
    help: "Must be the store's real merchant KHQR: customers scan it to pay. Empty: checkout tells customers payment details will be sent to them.",
  },

  // ---- Legal pages ----
  "legal.terms.body": { section: "Legal pages", label: "Terms & Conditions", type: "markdown", translatable: true, en: TERMS_EN, km: "", help: LEGAL_HELP },
  "legal.privacy.body": { section: "Legal pages", label: "Privacy Policy", type: "markdown", translatable: true, en: PRIVACY_EN, km: "", help: LEGAL_HELP },
  "legal.shipping.body": { section: "Legal pages", label: "Shipping Policy", type: "markdown", translatable: true, en: SHIPPING_EN, km: "", help: LEGAL_HELP },
  "legal.returns.body": { section: "Legal pages", label: "Returns & Refunds", type: "markdown", translatable: true, en: RETURNS_EN, km: "", help: LEGAL_HELP },
};

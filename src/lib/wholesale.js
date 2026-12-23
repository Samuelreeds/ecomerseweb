// @ts-nocheck
// Wholesale (B2B) pricing on the storefront. Mirrors _price_cart() (release 12):
//   * the customer's company is approved and its tier is Active
//   * every product meets the tier's pack rules: at least min_packs_per_sku of it, in
//     whole cases of case_multiple (all lines of the same product count together)
//   * the order meets the tier minimum: total packs >= min_order_packs and shop-price
//     subtotal >= min_order_usd
//   * then every line costs round(shop price × (1 − discount), 2)
// The server is the source of truth; this only lets the cart show the same numbers.
import { formatVariantLabel } from "@/lib/product-pricing";

const round2 = (n) => Math.round((Number(n) + Number.EPSILON) * 100) / 100;

/** The approved, Active tier of the signed-in customer, or null. `user.wholesale` comes from my_wholesale(). */
export function wholesaleTier(user) {
  const w = user?.wholesale;
  if (!w || w.status !== "approved" || !w.tier?.active) return null;
  const discount = Math.min(Math.max(Number(w.tier.discount_pct) || 0, 0), 0.9);
  if (discount <= 0) return null;
  return {
    name: w.tier.name,
    discount,
    minPacks: Number(w.tier.min_order_packs) || 0,
    minUsd: Number(w.tier.min_order_usd) || 0,
    minPerProduct: Math.max(Number(w.tier.min_packs_per_sku) || 0, 0),
    caseSize: Math.max(Number(w.tier.case_multiple) || 1, 1),
    depositPct: Math.min(Math.max(Number(w.tier.deposit_pct) || 0, 0), 1),
    creditDays: Math.max(Number(w.tier.credit_days) || 0, 0),
  };
}

/** Wholesale unit price for a shop price. */
export const wholesaleUnitPrice = (shopPrice, tier) => round2(Number(shopPrice) * (1 - tier.discount));

/** The smallest quantity at or above `qty` that meets the tier's pack rules. */
export function packRuleQuantity(qty, tier) {
  const base = Math.max(Number(qty) || 0, tier.minPerProduct);
  return Math.ceil(base / tier.caseSize) * tier.caseSize;
}

const productKey = (i) => i.variant_id || i.key;

/**
 * Prices a cart for a wholesale customer.
 * @param {{key:string, variant_id?:string, price:number, quantity:number, max_stock?:number}[]} items  price = shop price
 * @returns {null | { tier, eligible, packs, shopSubtotal, packsNeeded, usdNeeded, fixes, savings, unitPrice:(p:number)=>number }}
 *   fixes: one entry per product that breaks the pack rules, on its first cart line:
 *   { key, name, label, quantity, suggested, maxStock } where suggested is that line's quantity after fixing.
 */
export function priceCartWholesale(items, tier) {
  if (!tier) return null;
  const packs = items.reduce((s, i) => s + i.quantity, 0);
  const shopSubtotal = items.reduce((s, i) => s + Number(i.price) * i.quantity, 0);
  const packsNeeded = Math.max(0, tier.minPacks - packs);
  const usdNeeded = Math.max(0, round2(tier.minUsd - shopSubtotal));

  const totals = new Map();
  items.forEach((i) => totals.set(productKey(i), (totals.get(productKey(i)) || 0) + i.quantity));
  const seen = new Set();
  const fixes = [];
  items.forEach((i) => {
    const k = productKey(i);
    if (seen.has(k)) return;
    seen.add(k);
    const total = totals.get(k);
    const need = packRuleQuantity(total, tier);
    if (need !== total) fixes.push({ key: i.key, name: i.name, label: formatVariantLabel(i), quantity: i.quantity, suggested: i.quantity + (need - total), maxStock: i.max_stock });
  });

  const eligible = packs > 0 && packsNeeded === 0 && usdNeeded === 0 && fixes.length === 0;
  const wholesaleSubtotal = items.reduce((s, i) => s + wholesaleUnitPrice(i.price, tier) * i.quantity, 0);
  return {
    tier,
    eligible,
    packs,
    shopSubtotal: round2(shopSubtotal),
    packsNeeded,
    usdNeeded,
    fixes,
    savings: eligible ? round2(shopSubtotal - wholesaleSubtotal) : 0,
    unitPrice: (p) => (eligible ? wholesaleUnitPrice(p, tier) : Number(p)),
  };
}

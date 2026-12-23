// @ts-nocheck
// Wholesale (B2B) pricing on the storefront. Mirrors create_checkout_order() (release 10):
//   * the customer's company is approved and its tier is Active
//   * the order meets the tier minimum: total packs >= min_order_packs and shop-price
//     subtotal >= min_order_usd
//   * then every line costs round(shop price × (1 − discount), 2)
// The server is the source of truth; this only lets the cart show the same numbers.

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
  };
}

/** Wholesale unit price for a shop price. */
export const wholesaleUnitPrice = (shopPrice, tier) => round2(Number(shopPrice) * (1 - tier.discount));

/**
 * Prices a cart for a wholesale customer.
 * @param {{price:number, quantity:number}[]} items  price = shop price (sale price included)
 * @returns {null | { tier, eligible, packs, shopSubtotal, packsNeeded, usdNeeded, savings, unitPrice:(p:number)=>number }}
 */
export function priceCartWholesale(items, tier) {
  if (!tier) return null;
  const packs = items.reduce((s, i) => s + i.quantity, 0);
  const shopSubtotal = items.reduce((s, i) => s + Number(i.price) * i.quantity, 0);
  const packsNeeded = Math.max(0, tier.minPacks - packs);
  const usdNeeded = Math.max(0, round2(tier.minUsd - shopSubtotal));
  const eligible = packs > 0 && packsNeeded === 0 && usdNeeded === 0;
  const wholesaleSubtotal = items.reduce((s, i) => s + wholesaleUnitPrice(i.price, tier) * i.quantity, 0);
  return {
    tier,
    eligible,
    packs,
    shopSubtotal: round2(shopSubtotal),
    packsNeeded,
    usdNeeded,
    savings: eligible ? round2(shopSubtotal - wholesaleSubtotal) : 0,
    unitPrice: (p) => (eligible ? wholesaleUnitPrice(p, tier) : Number(p)),
  };
}

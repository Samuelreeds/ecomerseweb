// The four scents use SKU identity, independent of the display name, language
// and the order in which the store returns products and variants.
export const NOIR_SKUS = Object.freeze([
  "NOIR-DW50-1", // Green Apple
  "NOIR-DW50-2", // Lemon
  "NOIR-DW50-3", // Lychee
  "NOIR-DW50-4", // Passion
]);

export const normalizeSku = (value) => String(value || "").trim().toUpperCase();

/**
 * Pass the result of enrichProducts(), useSalePricing().variant and
 * useLocalization().formatPrice. This keeps each scent in sync with the shop
 * as promotions or currency change. Conditional wholesale pricing belongs to
 * the product and cart pages, where the shopper can see the order minimum.
 * @returns {Record<string, { href: string, available?: boolean, priceText?: string }>}
 */
export function buildNoirCatalog(products, priceVariant, formatPrice) {
  const matches = new Map();
  for (const product of products ?? []) {
    if (product?.status === "archived") continue;
    for (const variant of product?.variants ?? []) {
      const sku = normalizeSku(variant?.sku);
      if (!variant?.is_active || !NOIR_SKUS.includes(sku)) continue;
      // A duplicate active SKU is ambiguous, even across separate products.
      matches.set(sku, matches.has(sku) ? null : { product, variant });
    }
  }

  return Object.fromEntries(NOIR_SKUS.map((sku) => {
    const match = matches.get(sku);
    if (!match?.variant.id || !/^[a-zA-Z0-9_-]+$/.test(match.product.id ?? "")) {
      // Do not imply a price or stock state while loading, or guess a variant.
      return [sku, { href: "/shop" }];
    }

    const { product, variant } = match;
    const item = {
      href: `/product/${product.id}?scent=${sku}`,
      available: Number(variant.available) > 0,
    };
    // The pricing hook normalizes missing prices to zero. Only show zero
    // when it comes from a real price or an applicable campaign.
    const base = typeof variant.price === "string" && variant.price.trim()
      ? Number(variant.price) : variant.price;
    if (Number.isFinite(base) && base >= 0) {
      const { final } = priceVariant(product, variant);
      if (Number.isFinite(final) && final >= 0) {
        item.priceText = formatPrice(final);
        // Show the regular price struck through, as the shop cards do.
        if (final < base) item.wasText = formatPrice(base);
      }
    }
    return [sku, item];
  }));
}

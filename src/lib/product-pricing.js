// @ts-nocheck
import { supabase } from "@/lib/supabase";

/**
 * Shared storefront product mapping.
 *
 * Product listing pages (Shop, Home, Wishlist, Related, Search) all show the same
 * card, so they must derive price, sale price and stock from the same data:
 * active `product_variants` + `variant_stock_balances` (+ B2B price list when the
 * user's company is approved). This logic was previously only in Shop.jsx.
 */

/** Select string for products with their variants embedded. */
export const PRODUCT_WITH_VARIANTS_SELECT = "*, product_variants(*)";

const getActiveB2B = (user) =>
  user?.b2b_companies?.status === "approved" ? user.b2b_companies : null;

const toNumber = (v) => (v === null || v === undefined || v === "" ? null : Number(v));

/**
 * Fetch stock balances and (if applicable) B2B prices for the given variant IDs.
 * @param {string[]} variantIds
 * @param {any} user
 */
export async function fetchVariantLookups(variantIds, user) {
  const balancesMap = {};
  const b2bMap = {};
  if (!variantIds || variantIds.length === 0) return { balancesMap, b2bMap };

  const activeB2B = getActiveB2B(user);

  const [balRes, b2bRes] = await Promise.all([
    supabase.from("variant_stock_balances").select("variant_id, available").in("variant_id", variantIds),
    activeB2B?.price_list_id
      ? supabase
          .from("b2b_price_list_items")
          .select("variant_id, b2b_price")
          .eq("price_list_id", activeB2B.price_list_id)
          .in("variant_id", variantIds)
      : Promise.resolve({ data: null }),
  ]);

  balRes?.data?.forEach((b) => { balancesMap[b.variant_id] = b.available; });
  b2bRes?.data?.forEach((i) => { b2bMap[i.variant_id] = i.b2b_price; });

  return { balancesMap, b2bMap };
}

/**
 * Map one product (with embedded `product_variants`) to the fields ProductCard uses.
 *
 * - `price`          base price of the cheapest active variant (or B2B price)
 * - `discount_price` that variant's sale price, only when it is below its base price
 * - `stock`          sum of `available` across active variants (missing balance = 0)
 * - `variants`       active variants with `available` and `effective_price`
 *
 * Products without active variants keep their legacy price fields and are treated as
 * out of stock (same as the previous Shop behavior).
 */
export function mapProductForCard(p, balancesMap = {}, b2bMap = {}) {
  const activeVariants = (p.product_variants || []).filter((v) => v.is_active);
  if (activeVariants.length === 0) return { ...p, stock: 0, variants: [] };

  const variants = activeVariants
    .map((v) => {
      const base = toNumber(v.price);
      const discount = toNumber(v.discount_price);
      const sale = discount !== null && base !== null && discount < base ? discount : null;
      const b2b = b2bMap[v.id];
      return {
        ...v,
        available: Number(balancesMap[v.id]) || 0,
        b2b_price: b2b,
        sale_price: sale,
        effective_price: b2b ?? sale ?? base ?? 0,
      };
    })
    .sort((a, b) => (a.ordering || 0) - (b.ordering || 0));

  const stock = variants.reduce((sum, v) => sum + v.available, 0);
  const cheapest = variants.reduce((min, v) => (v.effective_price < min.effective_price ? v : min), variants[0]);
  const b2bApplied = variants.some((v) => v.b2b_price !== undefined);

  if (b2bApplied) {
    // Same as the previous Shop rule: when a B2B price applies, show it with no sale price.
    return { ...p, price: cheapest.effective_price, discount_price: null, b2b_applied: true, stock, variants };
  }

  return {
    ...p,
    price: toNumber(cheapest.price) ?? cheapest.effective_price,
    discount_price: cheapest.sale_price,
    b2b_applied: false,
    stock,
    variants,
  };
}

/**
 * Fetch lookups and map a list of products (each with embedded `product_variants`).
 * @param {any[]} products
 * @param {any} user
 */
export async function enrichProducts(products, user) {
  if (!products || products.length === 0) return [];
  const variantIds = products.flatMap((p) =>
    (p.product_variants || []).filter((v) => v.is_active).map((v) => v.id)
  );
  const { balancesMap, b2bMap } = await fetchVariantLookups(variantIds, user);
  return products.map((p) => mapProductForCard(p, balancesMap, b2bMap));
}

/**
 * Human-readable variant label for cart lines and orders, e.g. "500ml · Rose".
 * Skips empty values and the "Default" placeholder.
 */
export function formatVariantLabel(item) {
  const parts = [item?.size, item?.scent ?? item?.color].filter(
    (v) => v !== null && v !== undefined && v !== "" && v !== "Default"
  );
  return parts.join(" · ");
}

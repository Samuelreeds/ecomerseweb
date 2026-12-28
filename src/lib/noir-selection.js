import { NOIR_SKUS, normalizeSku } from "./noir-catalog.js";

// null is an ordinary product link. Empty, unknown and repeated parameters
// are explicit requests that cannot safely be matched.
export function requestedScent(search) {
  const values = new URLSearchParams(search).getAll("scent");
  if (values.length === 0) return null;
  const sku = normalizeSku(values[0]);
  return values.length === 1 && NOIR_SKUS.includes(sku) ? sku : "";
}

export function selectProductVariant(variants, requestedSku, choice) {
  const active = (variants || []).filter((v) => v?.is_active);
  // Resolve against current data so a stock or price refresh never leaves
  // a stale copy of a variant in the purchase controls.
  if (choice) {
    return active.find((v) => v.id === choice.id && normalizeSku(v.sku) === choice.sku);
  }
  if (requestedSku == null) {
    return active.find((v) => v.balances?.available > 0) || active[0];
  }
  if (!NOIR_SKUS.includes(requestedSku)) return undefined;
  const matched = active.filter((v) => normalizeSku(v.sku) === requestedSku);
  // A sold-out match still has its own gallery and restock form. A missing,
  // ambiguous or synthetic variant must never default to a different scent.
  return matched.length === 1 && matched[0].id ? matched[0] : undefined;
}

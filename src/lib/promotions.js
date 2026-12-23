// @ts-nocheck
// Campaigns (release 11). The server prices every cart (price_cart) and every order, so the
// helpers here only decide what to *show* before that: sale prices on product cards and pages,
// the announcement bar and the homepage countdown. bestSale() mirrors _price_cart step 3b.
import { useCallback, useEffect, useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/lib/supabase";
import { useAuth } from "@/lib/AuthContext";

const round2 = (n) => Math.round((n + Number.EPSILON) * 100) / 100;

/** Re-render every `ms` milliseconds (for countdowns and campaigns that end while the page is open). */
export function useNow(ms = 60000) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), ms);
    return () => clearInterval(id);
  }, [ms]);
  return now;
}

/** Live campaigns the storefront may know about (never promo codes). Empty before release 11. */
export function usePromotions() {
  const { data = [] } = useQuery({
    queryKey: ["active-promotions"],
    queryFn: async () => {
      const { data, error } = await supabase.rpc("active_promotions_public");
      if (error) return [];
      return Array.isArray(data) ? data : [];
    },
    staleTime: 2 * 60 * 1000,
    refetchInterval: 5 * 60 * 1000,
  });
  const now = useNow(30000);
  return useMemo(() => data.filter((p) => !p.ends_at || new Date(p.ends_at).getTime() > now), [data, now]);
}

/** A campaign's name in the shopper's language: name_km (release 12) in Khmer when set, else name. */
export const promoName = (p, language) =>
  (language === "KH" && String(p?.name_km || "").trim() ? p.name_km : p?.name) || "";

/** Approved wholesale customers keep their wholesale price and get no campaigns (same as checkout). */
export const isWholesaleMember = (user) => user?.wholesale?.status === "approved" && !!user?.wholesale?.tier?.active;

/** The best live sale for one variant, or null when none beats its shop price. */
export function bestSale(base, shop, productId, categoryId, promos) {
  let best = null;
  for (const p of promos) {
    if (p.type !== "sale") continue;
    const match = p.applies_to === "all"
      || (p.applies_to === "products" && (p.product_ids || []).includes(productId))
      || (p.applies_to === "categories" && !!categoryId && (p.category_ids || []).includes(categoryId));
    if (!match) continue;
    const value = Number(p.value) || 0;
    const price = p.value_type === "percent" ? round2(base * (1 - value / 100)) : Math.max(round2(base - value), 0);
    if (!best || price < best.price) best = { price, promo: p };
  }
  return best && best.price < shop ? best : null;
}

/**
 * Prices for display. `variant(product, v)` gives one variant's base, shop and final price;
 * `card(product)` gives the card's price and sale price (cheapest variant).
 */
export function useSalePricing() {
  const promos = usePromotions();
  const { user } = useAuth();
  const member = isWholesaleMember(user);

  const variant = useCallback((product, v) => {
    if (!v) return { base: 0, shop: 0, final: 0, sale: null };
    const base = Number(v.price) || 0;
    const raw = v.discount_price == null || v.discount_price === "" ? null : Number(v.discount_price);
    const shop = raw != null && raw < base ? raw : base;
    const sale = member ? null : bestSale(base, shop, product?.id, product?.category_id, promos);
    return { base, shop, final: sale ? sale.price : shop, sale: sale?.promo || null };
  }, [promos, member]);

  const card = useCallback((product) => {
    const variants = Array.isArray(product?.variants) ? product.variants : [];
    if (variants.length === 0) {
      return { price: product?.price, discount_price: product?.discount_price, sale: null };
    }
    let best = null;
    for (const v of variants) {
      const p = variant(product, v);
      if (!best || p.final < best.final) best = p;
    }
    return { price: best.base, discount_price: best.final < best.base ? best.final : null, sale: best.sale };
  }, [variant]);

  return useMemo(() => ({ promos, variant, card }), [promos, variant, card]);
}

/** "2d 04h", "3h 12m", "12m 05s"; null once ended. */
export function formatCountdown(endsAt, now, t) {
  if (!endsAt) return null;
  const ms = new Date(endsAt).getTime() - now;
  if (!(ms > 0)) return null;
  const s = Math.floor(ms / 1000);
  const d = Math.floor(s / 86400);
  const h = Math.floor((s % 86400) / 3600);
  const m = Math.floor((s % 3600) / 60);
  const sec = s % 60;
  const pad = (n) => String(n).padStart(2, "0");
  const D = t("d", "ថ្ងៃ", "promo.unit_day");
  const H = t("h", "ម៉ោង", "promo.unit_hour");
  const M = t("m", "នាទី", "promo.unit_minute");
  const S = t("s", "វិនាទី", "promo.unit_second");
  if (d > 0) return `${d}${D} ${pad(h)}${H}`;
  if (h > 0) return `${h}${H} ${pad(m)}${M}`;
  return `${m}${M} ${pad(sec)}${S}`;
}

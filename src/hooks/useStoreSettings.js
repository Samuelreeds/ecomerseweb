// @ts-nocheck
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/lib/supabase";

/** Used when store_settings has no value (or the row cannot be read). */
export const DEFAULT_SHIPPING_PP = 1.5;
export const DEFAULT_SHIPPING_PROVINCE = 2.5;

/**
 * Shipping, tax and checkout rules from the store_settings row, with the defaults filled in.
 * Shared by Checkout (the amounts charged) and Legal (the fees quoted in the shipping policy).
 */
export function checkoutRules(settings) {
  const s = settings || {};
  const num = (v, fallback) => (v === null || v === undefined || v === "" || Number.isNaN(Number(v)) ? fallback : Number(v));
  return {
    shippingPP: num(s.shipping_pp_price, DEFAULT_SHIPPING_PP),
    shippingProvince: num(s.shipping_province_price, DEFAULT_SHIPPING_PROVINCE),
    enableTax: !!s.enable_tax,
    taxRate: num(s.tax_rate, 0),
    requireTelegram: !!s.require_telegram_checkout,
  };
}

/**
 * Shared, cached read of the single `store_settings` row (id = 1).
 * Pass { fresh: true } where the values must be current (Checkout): it refetches on every visit.
 *
 * @param {{ fresh?: boolean }} [options]
 * @returns {{ settings: any, isLoading: boolean }}
 */
export function useStoreSettings({ fresh = false } = {}) {
  const { data, isLoading } = useQuery({
    queryKey: ["store-settings"],
    queryFn: async () => {
      const { data, error } = await supabase.from("store_settings").select("*").eq("id", 1).maybeSingle();
      if (error) throw error;
      return data || {};
    },
    staleTime: 5 * 60 * 1000,
    ...(fresh ? { refetchOnMount: "always" } : {}),
  });
  return { settings: data, isLoading };
}

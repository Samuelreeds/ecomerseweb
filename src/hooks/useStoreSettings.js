// @ts-nocheck
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/lib/supabase";

/**
 * Shared, cached read of the single `store_settings` row (id = 1).
 * Replaces separate fetches in Home, Footer, About, Contact and ProductDetail.
 * Checkout intentionally keeps its own fresh fetch for shipping/tax values.
 *
 * @returns {{ settings: any, isLoading: boolean }}
 */
export function useStoreSettings() {
  const { data, isLoading } = useQuery({
    queryKey: ["store-settings"],
    queryFn: async () => {
      const { data, error } = await supabase.from("store_settings").select("*").eq("id", 1).maybeSingle();
      if (error) throw error;
      return data || {};
    },
    staleTime: 5 * 60 * 1000,
  });
  return { settings: data, isLoading };
}

// @ts-nocheck
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/lib/supabase";

/**
 * Shared, cached list of active categories (status = true, by `ordering`).
 * Same query Navbar already used; now also used by Home and Shop.
 *
 * @returns {{ categories: any[], isLoading: boolean }}
 */
export function useCategories() {
  const { data, isLoading } = useQuery({
    queryKey: ["categories"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("categories")
        .select("*")
        .eq("status", true)
        .order("ordering", { ascending: true });
      if (error) throw error;
      return data || [];
    },
    staleTime: 5 * 60 * 1000,
  });
  return { categories: data || [], isLoading };
}

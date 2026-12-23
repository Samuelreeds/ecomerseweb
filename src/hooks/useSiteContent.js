// @ts-nocheck
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/lib/supabase";

const CACHE_KEY = "noir_site_content";

const readCache = () => {
  try {
    const raw = localStorage.getItem(CACHE_KEY);
    return raw ? JSON.parse(raw) : undefined;
  } catch {
    return undefined;
  }
};

/**
 * Admin-edited storefront content from the `site_content` table, as
 * { [key]: { en, km } }. Only rows the admin has actually changed are loaded;
 * everything else falls back to the defaults written in the code.
 *
 * The last copy is kept in localStorage so returning visitors see the edited
 * text on first paint instead of a flash of the defaults. If the table does
 * not exist yet the map is empty and the storefront shows its defaults.
 *
 * @returns {{ content: Record<string, { en: string|null, km: string|null }>, isLoading: boolean }}
 */
export function useSiteContent() {
  const { data, isLoading } = useQuery({
    queryKey: ["site-content"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("site_content")
        .select("key, value_en, value_km")
        .or("value_en.not.is.null,value_km.not.is.null");
      if (error) {
        // Table missing or not readable: keep the storefront working on defaults.
        console.warn("site_content unavailable, using built-in defaults:", error.message);
        return {};
      }
      const map = {};
      for (const row of data || []) map[row.key] = { en: row.value_en, km: row.value_km };
      try { localStorage.setItem(CACHE_KEY, JSON.stringify(map)); } catch { /* storage full or blocked */ }
      return map;
    },
    initialData: readCache,
    // Cached copy is shown at once but always refreshed on load.
    initialDataUpdatedAt: 0,
    staleTime: 5 * 60 * 1000,
  });
  return { content: data || {}, isLoading };
}

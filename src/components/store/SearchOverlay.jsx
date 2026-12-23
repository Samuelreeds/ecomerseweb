import React, { useState, useEffect, useRef } from "react";
import { Link, useNavigate } from "react-router-dom";
import { Search, X, ArrowRight } from "lucide-react";
import { supabase } from "@/lib/supabase";
import { Image as BaseImage } from "@/components/ui/image";
import { useAuth } from "@/lib/AuthContext";
import { useLocalization } from "@/lib/localization-context";
import { PRODUCT_WITH_VARIANTS_SELECT, enrichProducts } from "@/lib/product-pricing";

/** @type {any} */
const Image = BaseImage;

export default function SearchOverlay(/** @type {{ open: boolean, onClose: () => void }} */ { open, onClose }) {
  const [q, setQ] = useState("");
  const [results, setResults] = useState(/** @type {any[]} */ ([]));
  const [loading, setLoading] = useState(false);
  const navigate = useNavigate();
  const { user } = /** @type {any} */ (useAuth());
  const { formatPrice, t } = /** @type {any} */ (useLocalization());

  // Catalog is fetched once per overlay opening and reused for every keystroke
  // (previously re-downloaded up to 200 products on each search). Stock/prices are still
  // looked up fresh for the shown results.
  const catalogRef = useRef(/** @type {any[] | null} */ (null));

  useEffect(() => {
    if (!open) { setQ(""); setResults([]); catalogRef.current = null; return; }
    const onKey = (/** @type {KeyboardEvent} */ e) => { if (e.key === "Escape") onClose(); };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, onClose]);

  useEffect(() => {
    if (!q.trim()) { setResults([]); return; }
    setLoading(true);
    const timer = setTimeout(async () => {
      try {
        // Fetch the catalog once per opening, then filter locally (same matching as before).
        let all = catalogRef.current;
        if (!all) {
          const { data } = await supabase
            .from('products')
            .select(PRODUCT_WITH_VARIANTS_SELECT)
            .neq('status', 'archived')
            .limit(200);
          all = data || null;
          catalogRef.current = all;
        }

        if (all) {
          const ql = q.toLowerCase();
          const filtered = all.filter((/** @type {any} */ p) =>
            p.name?.toLowerCase().includes(ql) ||
            p.sku?.toLowerCase().includes(ql) ||
            p.barcode?.includes(ql) ||
            p.material?.toLowerCase().includes(ql)
          ).slice(0, 6);
          // Same price/stock mapping as Shop and product cards.
          setResults(await enrichProducts(filtered, user));
        } else {
          setResults([]);
        }
      } catch { setResults([]); }
      setLoading(false);
    }, 250);
    return () => clearTimeout(timer);
  }, [q, user]);

  const seeAll = () => {
    onClose();
    navigate(`/shop?q=${encodeURIComponent(q.trim())}`);
  };

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-[90]">
      <div className="absolute inset-0 bg-black/40" onClick={onClose} />
      <div className="absolute top-0 left-0 right-0 bg-background inertia-up">
        <div className="max-w-[1400px] mx-auto px-4 md:px-8 py-6">
          {/* Enter opens the full results page in Shop (?q=) */}
          <form
            role="search"
            onSubmit={(e) => { e.preventDefault(); if (q.trim()) seeAll(); }}
            className="flex items-center gap-4 border-b hairline pb-4"
          >
            <Search size={20} strokeWidth={1.5} className="text-muted-foreground" />
            <input
              autoFocus
              type="search"
              value={q}
              onChange={(e) => setQ(e.target.value)}
              placeholder={t("Search products…", "ស្វែងរកផលិតផល…", "search.search_products")}
              aria-label={t("Search products", "ស្វែងរកផលិតផល", "search.search_products_2")}
              className="flex-1 bg-transparent outline-none font-display text-2xl md:text-4xl tracking-[-0.04em] placeholder:text-muted-foreground/50"
            />
            <button type="button" onClick={onClose} aria-label={t("Close search", "បិទការស្វែងរក", "search.close_search")}><X size={20} strokeWidth={1.5} /></button>
          </form>

          {q.trim() && (
            <div className="py-6">
              {loading ? (
                <p className="label-mono text-muted-foreground">{t("Searching…", "កំពុងស្វែងរក…", "search.searching")}</p>
              ) : results.length === 0 ? (
                <p className="label-mono text-muted-foreground">{t('No products found for "{query}".', 'រកមិនឃើញផលិតផលសម្រាប់ "{query}" ទេ។', "search.no_results", { query: q })}</p>
              ) : (
                <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-4">
                  {results.map((/** @type {any} */ p) => (
                    <Link key={p.id} to={`/product/${p.id}`} onClick={onClose} className="group block">
                      <div className="aspect-[4/5] bg-muted overflow-hidden">
                        {p.images?.[0] && <Image src={p.images[0]} alt={p.name} className="w-full h-full group-hover:scale-105 transition-transform duration-700" fittingType="fill" />}
                      </div>
                      <p className="text-xs mt-2 truncate">{t(p.name, p.name_khmer)}</p>
                      {p.discount_price != null && p.discount_price < p.price ? (
                        <p className="font-mono text-xs">
                          <span className="line-through text-muted-foreground mr-1.5">{formatPrice(p.price)}</span>
                          {formatPrice(p.discount_price)}
                        </p>
                      ) : (
                        <p className="font-mono text-xs text-muted-foreground">{formatPrice(p.price)}</p>
                      )}
                    </Link>
                  ))}
                </div>
              )}
              {!loading && results.length > 0 && (
                <button
                  type="button"
                  onClick={seeAll}
                  className="mt-6 inline-flex items-center gap-2 label-mono border-b border-foreground pb-1 hover:opacity-60 transition-opacity"
                >
                  {t("See all results", "មើលលទ្ធផលទាំងអស់", "search.see_all_results")} <ArrowRight size={14} />
                </button>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
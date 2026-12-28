// @ts-nocheck
import React, { useEffect, useState, useMemo, useCallback } from "react";
import { useSearchParams } from "react-router-dom";
import { SlidersHorizontal, X, ChevronDown, Check } from "lucide-react";
import { supabase } from "@/lib/supabase";
import { useLocalization } from "@/lib/localization-context";
import ProductCard from "@/components/store/ProductCard";
import Reveal from "@/components/store/Reveal";
import { useSEO } from "@/hooks/useSEO";
import { useAuth } from "@/lib/AuthContext";
import { PRODUCT_WITH_VARIANTS_SELECT, enrichProducts } from "@/lib/product-pricing";
import { useCategories } from "@/hooks/useCategories";
import { useSalePricing } from "@/lib/promotions";


// Labels are edited in the admin portal (Shop page → sort_*); see sortLabel() in the component.
const SORTS = [
  { value: "newest" },
  { value: "popular" },
  { value: "price_asc" },
  { value: "price_desc" },
  { value: "name_asc" },
  { value: "name_desc" },
];

const norm = (/** @type {any} */ v) => String(v ?? "").trim().toLowerCase();
// Categories may expose `name` or `title` (Navbar/Home use `title || name`); use the same key everywhere.
const catKey = (/** @type {any} */ c) => c?.name || c?.title || "";

// Defined at module level so React keeps them mounted between renders.
const FilterSection = (/** @type {any} */ { title, children }) => (
  <div className="border-b hairline py-5">
    <p className="label-mono text-muted-foreground mb-3">{title}</p>
    {children}
  </div>
);

const CheckRow = (/** @type {any} */ { active, onClick, label }) => (
  <button onClick={onClick} aria-pressed={!!active} className="flex items-center gap-2.5 py-1.5 w-full text-left text-sm hover:opacity-70 transition-opacity">
    <span className={`w-4 h-4 border hairline flex items-center justify-center ${active ? "bg-foreground" : ""}`}>
      {active && <Check size={11} className="text-background" strokeWidth={3} />}
    </span>
    {label}
  </button>
);

export default function Shop() {
  const { t, currency, exchangeRate } = /** @type {any} */ (useLocalization());
  useSEO({
    title: t("Shop The Collection", "ទិញទំនិញ", "shop.seo_title"),
    description: t("Shop NOIR home care and explore four fruit scents for your kitchen.", "ស្វែងរកផលិតផលថែទាំគេហដ្ឋាន NOIR និងក្លិនផ្លែឈើបួនជម្រើសសម្រាប់ផ្ទះបាយរបស់អ្នក។", "shop.seo_description"),
    canonicalUrl: `${window.location.origin}/shop`,
    breadcrumbSchema: {
      "@context": "https://schema.org",
      "@type": "BreadcrumbList",
      "itemListElement": [
        { "@type": "ListItem", "position": 1, "name": "Home", "item": window.location.origin },
        { "@type": "ListItem", "position": 2, "name": "Shop", "item": `${window.location.origin}/shop` }
      ]
    }
  });

  const [params, setParams] = useSearchParams();
  const sortLabel = (/** @type {string} */ value) => ({
    newest: t("Newest", "ថ្មីបំផុត", "shop.sort_newest"),
    popular: t("Popular", "ពេញនិយម", "shop.sort_popular"),
    price_asc: t("Lowest Price", "តម្លៃទាបបំផុត", "shop.sort_price_low"),
    price_desc: t("Highest Price", "តម្លៃខ្ពស់បំផុត", "shop.sort_price_high"),
    name_asc: t("Name A-Z", "ឈ្មោះ A-Z", "shop.sort_name_az"),
    name_desc: t("Name Z-A", "ឈ្មោះ Z-A", "shop.sort_name_za"),
  })[value];
  // Prices are stored in USD; the price filter inputs use the currency the shopper selected.
  const rate = currency === "KHR" ? (exchangeRate || 1) : 1;
  const toDisplay = (/** @type {number|null} */ usd) => (usd == null ? "" : String(Math.round(usd * rate * 100) / 100));
  const toUsd = (/** @type {string} */ v) => (v === "" || isNaN(Number(v)) ? "" : String(Number(v) / rate));
  const { user } = useAuth(); 

  const [all, setAll] = useState(/** @type {any[]} */ ([]));
  const [loading, setLoading] = useState(true);
  const [filterOpen, setFilterOpen] = useState(false);
  const [page, setPage] = useState(1);
  const PAGE_SIZE = 12;

  const filters = {
    category: params.getAll("category"),
    color: params.getAll("color"),
    size: params.getAll("size"),
    minPrice: params.get("minPrice") ? Number(params.get("minPrice")) : null,
    maxPrice: params.get("maxPrice") ? Number(params.get("maxPrice")) : null,
    discount: params.get("discount") === "1",
    filter: params.get("filter"),
    q: (params.get("q") || "").trim(),
  };
  const sort = params.get("sort") || "newest";

  // Shared cached query (same as Navbar/Home): active categories in admin order.
  const { categories } = useCategories();
  const [colors, setColors] = useState(/** @type {any[]} */ ([]));
  const [sizes, setSizes] = useState(/** @type {any[]} */ ([]));

  useEffect(() => {
    const loadData = async () => {
      try {
        const fetchSafe = async (/** @type {string} */ table) => {
          try {
            const { data } = await supabase.from(table).select("*").order("created_at", { ascending: false }).limit(50);
            return data || [];
          } catch (err) {
            return [];
          }
        };

        // Fetch products with their variants; price/stock/B2B mapping is shared (lib/product-pricing).
        const { data: prodData, error } = await supabase
          .from("products")
          .select(PRODUCT_WITH_VARIANTS_SELECT)
          .neq("status", "archived")
          .order("created_at", { ascending: false })
          .limit(200);

        if (error) console.error("Error fetching products:", error);

        if (prodData) {
          setAll(await enrichProducts(prodData, user));
        }

        const [colorData, sizeData] = await Promise.all([
          fetchSafe("colors"),
          fetchSafe("sizes")
        ]);

        setColors(colorData);
        setSizes(sizeData);
      } catch (e) {
        console.error("Error loading shop data:", e);
      }
      setLoading(false);
    };

    loadData();
  }, [user]);

  const toggleMulti = useCallback((/** @type {string} */ key, /** @type {string} */ value) => {
    const current = params.getAll(key);
    const next = current.includes(value) ? current.filter((/** @type {string} */ v) => v !== value) : [...current, value];
    const newParams = new URLSearchParams(params);
    newParams.delete(key);
    next.forEach((/** @type {string} */ v) => newParams.append(key, v));
    setPage(1);
    setParams(newParams);
  }, [params, setParams]);

  const setSingle = useCallback((/** @type {string} */ key, /** @type {string} */ value) => {
    const newParams = new URLSearchParams(params);
    if (value) newParams.set(key, value); else newParams.delete(key);
    setPage(1);
    setParams(newParams);
  }, [params, setParams]);

  const clearAll = () => { setParams(new URLSearchParams()); setPage(1); };

  // Price filters, "On sale" and price sorting use the shown price, campaign sales included
  const pricing = useSalePricing();
  const filtered = useMemo(() => {
    let r = all.map((/** @type {any} */ p) => {
      const view = pricing.card(p);
      return { ...p, price: view.price, discount_price: view.discount_price };
    });
    // Text search (?q=), same fields as the search overlay.
    if (filters.q) {
      const ql = filters.q.toLowerCase();
      r = r.filter((/** @type {any} */ p) =>
        p.name?.toLowerCase().includes(ql) ||
        p.name_khmer?.toLowerCase?.().includes(ql) ||
        p.sku?.toLowerCase().includes(ql) ||
        p.barcode?.includes(ql) ||
        p.material?.toLowerCase().includes(ql)
      );
    }
    // Category: exact (case-insensitive) match against each comma-separated value of product.category.
    if (filters.category.length) {
      const wanted = filters.category.map(norm);
      r = r.filter((/** @type {any} */ p) => String(p.category || "").split(",").map(norm).some((c) => wanted.includes(c)));
    }
    // Color / size: match the legacy product arrays OR the active variants (scent / size).
    if (filters.color.length) {
      const wanted = filters.color.map(norm);
      r = r.filter((/** @type {any} */ p) => [...(p.colors || []), ...(p.variants || []).map((/** @type {any} */ v) => v.scent)].some((c) => wanted.includes(norm(c))));
    }
    if (filters.size.length) {
      const wanted = filters.size.map(norm);
      r = r.filter((/** @type {any} */ p) => [...(p.sizes || []), ...(p.variants || []).map((/** @type {any} */ v) => v.size)].some((s) => wanted.includes(norm(s))));
    }
    if (filters.minPrice != null) r = r.filter((/** @type {any} */ p) => (p.discount_price ?? p.price) >= filters.minPrice);
    if (filters.maxPrice != null) r = r.filter((/** @type {any} */ p) => (p.discount_price ?? p.price) <= filters.maxPrice);
    if (filters.discount) r = r.filter((/** @type {any} */ p) => p.discount_price != null && p.discount_price < p.price);
    if (filters.filter === "new") r = r.filter((/** @type {any} */ p) => p.is_new);
    if (filters.filter === "best") r = r.filter((/** @type {any} */ p) => p.is_best_seller);

    switch (sort) {
      case "price_asc": r.sort((/** @type {any} */ a, /** @type {any} */ b) => (a.discount_price ?? a.price) - (b.discount_price ?? b.price)); break;
      case "price_desc": r.sort((/** @type {any} */ a, /** @type {any} */ b) => (b.discount_price ?? b.price) - (a.discount_price ?? a.price)); break;
      case "name_asc": r.sort((/** @type {any} */ a, /** @type {any} */ b) => a.name.localeCompare(b.name)); break;
      case "name_desc": r.sort((/** @type {any} */ a, /** @type {any} */ b) => b.name.localeCompare(a.name)); break;
      case "popular": r.sort((/** @type {any} */ a, /** @type {any} */ b) => (b.is_best_seller ? 1 : 0) - (a.is_best_seller ? 1 : 0)); break;
      default: r.sort((/** @type {any} */ a, /** @type {any} */ b) => new Date(b.created_at || b.created_date).getTime() - new Date(a.created_at || a.created_date).getTime());
    }
    return r;
  }, [all, filters, sort, pricing]);

  const paged = filtered.slice(0, page * PAGE_SIZE);
  const activeCount = filters.category.length + filters.color.length + filters.size.length + (filters.minPrice != null ? 1 : 0) + (filters.maxPrice != null ? 1 : 0) + (filters.discount ? 1 : 0)
    + (filters.filter === "new" || filters.filter === "best" ? 1 : 0) + (filters.q ? 1 : 0);

  // Heading: show the selected category (or search) instead of the generic "Shop."
  const selectedCategory = filters.category.length === 1
    ? categories.find((/** @type {any} */ c) => norm(catKey(c)) === norm(filters.category[0]))
    : null;
  const heading = filters.q
    ? t('Results for "{query}"', 'លទ្ធផលសម្រាប់ "{query}"', "shop.results_for", { query: filters.q })
    : filters.category.length === 1
      ? (selectedCategory ? t(catKey(selectedCategory), selectedCategory.name_khmer) : filters.category[0])
      : t("Shop.", "ទិញទំនិញ.", "shop.shop");

  // Removable chips for filters that have no checkbox in the panel (arrive via links / search).
  const quickChips = [
    filters.filter === "new" && { key: "filter", label: t("New Arrivals", "ផលិតផលថ្មី", "shop.new_arrivals") },
    filters.filter === "best" && { key: "filter", label: t("Best Sellers", "លក់ដាច់បំផុត", "shop.best_sellers") },
    filters.q && { key: "q", label: `“${filters.q}”` },
  ].filter(Boolean);

  // Rendered as an element (not an inner component) so it does not remount on every render.
  const filterPanel = (
    <div>
      {categories.length > 0 && (
        <FilterSection title={t("Category", "ប្រភេទ", "shop.category")}>
          {categories.map((/** @type {any} */ c) => (
            <CheckRow key={c.id} active={filters.category.some((v) => v === c.id || norm(v) === norm(catKey(c)))} onClick={() => toggleMulti("category", catKey(c))} label={t(catKey(c), c.name_khmer || catKey(c))} />
          ))}
        </FilterSection>
      )}
      {colors.length > 0 && (
        <FilterSection title={t("Color", "ពណ៌", "shop.color")}>
          <div className="flex flex-wrap gap-2">
            {colors.map((/** @type {any} */ c) => (
              <button key={c.id || c.name} onClick={() => toggleMulti("color", c.name)} className={`px-3 py-1.5 border hairline label-mono text-[10px] ${filters.color.includes(c.name) ? "bg-foreground text-background" : ""}`}>{t(c.name, c.name_khmer || c.name)}</button>
            ))}
          </div>
        </FilterSection>
      )}
      {sizes.length > 0 && (
        <FilterSection title={t("Size", "ទំហំ", "shop.size")}>
          <div className="flex flex-wrap gap-2">
            {sizes.map((/** @type {any} */ s) => (
              <button key={s.id || s.name} onClick={() => toggleMulti("size", s.name)} className={`px-3 py-1.5 border hairline label-mono text-[10px] ${filters.size.includes(s.name) ? "bg-foreground text-background" : ""}`}>{s.name}</button>
            ))}
          </div>
        </FilterSection>
      )}
      <FilterSection title={t("Price Range", "ជួរតម្លៃ", "shop.price_range")}>
        <div className="flex items-center gap-2">
          <input key={`min-${currency}-${filters.minPrice ?? ""}`} type="number" min="0" aria-label={t("Minimum price", "តម្លៃអប្បបរមា", "shop.minimum_price")} placeholder={`${t("Min", "អប្បបរមា", "shop.min")} (${currency === "KHR" ? "៛" : "$"})`} defaultValue={toDisplay(filters.minPrice)} onBlur={(e) => setSingle("minPrice", toUsd(e.target.value))} className="w-full border hairline px-3 py-2 font-mono text-xs outline-none bg-background" />
          <span className="text-muted-foreground">—</span>
          <input key={`max-${currency}-${filters.maxPrice ?? ""}`} type="number" min="0" aria-label={t("Maximum price", "តម្លៃអតិបរមា", "shop.maximum_price")} placeholder={`${t("Max", "អតិបរមា", "shop.max")} (${currency === "KHR" ? "៛" : "$"})`} defaultValue={toDisplay(filters.maxPrice)} onBlur={(e) => setSingle("maxPrice", toUsd(e.target.value))} className="w-full border hairline px-3 py-2 font-mono text-xs outline-none bg-background" />
        </div>
      </FilterSection>
      <FilterSection title={t("Offers", "ការផ្តល់ជូន", "shop.offers")}>
        <CheckRow active={filters.discount} onClick={() => setSingle("discount", filters.discount ? "" : "1")} label={t("On Sale Only", "កំពុងបញ្ចុះតម្លៃប៉ុណ្ណោះ", "shop.on_sale_only")} />
      </FilterSection>
      {activeCount > 0 && (
        <button onClick={clearAll} className="label-mono text-muted-foreground hover:text-foreground mt-4 underline underline-offset-4">
          {t("Clear all filters", "លុបចោលតម្រងទាំងអស់", "shop.clear_all_filters")}
        </button>
      )}
    </div>
  );
  return (
    <div className="bg-background min-h-screen">
      <div className="border-b hairline">
        <div className="max-w-[1400px] mx-auto px-4 md:px-8 py-10 md:py-14">
          <p className="label-mono text-muted-foreground mb-3">— {t("The Collection", "បណ្តុំផលិតផល", "shop.the_collection")}</p>
          <h1 className="font-display text-5xl md:text-7xl tracking-[-0.05em] break-words">{heading}</h1>
          <p className="text-muted-foreground mt-3 text-sm">
            {filtered.length === 1
              ? t("{count} product", "ផលិតផល {count}", "shop.product_count_one", { count: 1 })
              : t("{count} products", "ផលិតផល {count}", "shop.product_count", { count: filtered.length })}
            {activeCount > 0 ? ` · ${t("{count} filters active", "តម្រងសកម្ម {count}", "shop.filters_active_count", { count: activeCount })}` : ""}
          </p>
          {(quickChips.length > 0 || activeCount > 0) && (
            <div className="flex flex-wrap items-center gap-2 mt-4">
              {quickChips.map((chip) => (
                <button
                  key={chip.key}
                  onClick={() => setSingle(chip.key, "")}
                  className="inline-flex items-center gap-1.5 border hairline px-3 py-1.5 label-mono text-[10px] hover:bg-foreground hover:text-background transition-colors"
                  aria-label={`${t("Remove filter", "ដកតម្រងចេញ", "shop.remove_filter")}: ${chip.label}`}
                >
                  {chip.label} <X size={11} />
                </button>
              ))}
              {activeCount > 0 && (
                <button onClick={clearAll} className="label-mono text-[10px] text-muted-foreground hover:text-foreground underline underline-offset-4">
                  {t("Clear all", "លុបទាំងអស់", "shop.clear_all")}
                </button>
              )}
            </div>
          )}
        </div>
      </div>

      <div className="max-w-[1400px] mx-auto px-4 md:px-8 grid md:grid-cols-[230px_1fr] gap-10 py-10">
        <aside className="hidden md:block sticky top-24 self-start max-h-[calc(100vh-7rem)] overflow-y-auto no-scrollbar">
          {filterPanel}
        </aside>

        <div>
          <div className="flex items-center justify-between mb-8 pb-4 border-b hairline">
            <button onClick={() => setFilterOpen(true)} className="flex items-center gap-2 label-mono md:hidden">
              <SlidersHorizontal size={14} /> {t("Filters", "តម្រង", "shop.filters")} {activeCount > 0 && `(${activeCount})`}
            </button>
            <span className="hidden md:block label-mono text-muted-foreground">
              {t("Showing {shown} of {total}", "បង្ហាញ {shown} នៃ {total}", "shop.showing_count", { shown: paged.length, total: filtered.length })}
            </span>
            <div className="relative">
              <select aria-label={t("Sort products", "តម្រៀបផលិតផល", "shop.sort_products")} value={sort} onChange={(e) => setSingle("sort", e.target.value)} className="appearance-none border hairline pl-3 pr-9 py-2 label-mono bg-background outline-none cursor-pointer">
                {SORTS.map((s) => <option key={s.value} value={s.value}>{sortLabel(s.value)}</option>)}
              </select>
              <ChevronDown size={14} className="absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            </div>
          </div>

          {loading ? (
            <div className="grid grid-cols-2 md:grid-cols-3 gap-x-5 gap-y-10">
              {[...Array(6)].map((_, i) => <div key={i} className="aspect-[4/5] bg-muted animate-pulse border hairline" />)}
            </div>
          ) : paged.length === 0 ? (
            <div className="py-24 text-center">
              <p className="font-display text-3xl tracking-[-0.04em]">{t("No products found.", "រកមិនឃើញផលិតផលទេ។", "shop.no_products_found")}</p>
              <p className="text-muted-foreground mt-2 text-sm">{t("Adjust your filters to broaden the collection.", "កែសម្រួលតម្រងរបស់អ្នកដើម្បីពង្រីកការស្វែងរក។", "shop.adjust_your_filters_to_broaden_the")}</p>
              {activeCount > 0 && <button onClick={clearAll} className="label-mono underline underline-offset-4 mt-4">{t("Clear filters", "លុបចោលតម្រង", "shop.clear_filters")}</button>}
            </div>
          ) : (
            <div className="grid grid-cols-2 md:grid-cols-3 gap-x-5 gap-y-10">
              {paged.map((/** @type {any} */ p, /** @type {number} */ i) => (
                <Reveal key={p.id} delay={(i % 3) * 60}>
                  <ProductCard product={p} index={i} />
                </Reveal>
              ))}
            </div>
          )}

          {!loading && paged.length < filtered.length && (
            <div className="flex justify-center mt-14">
              <button onClick={() => setPage((p) => p + 1)} className="border hairline px-8 py-4 label-mono hover:bg-foreground hover:text-background transition-colors">
                {t("Load More", "ផ្ទុកបន្ថែម", "shop.load_more")} ({filtered.length - paged.length})
              </button>
            </div>
          )}
        </div>
      </div>

      {filterOpen && (
        <div className="fixed inset-0 z-[70] md:hidden">
          <div className="absolute inset-0 bg-black/40" onClick={() => setFilterOpen(false)} />
          <div className="absolute left-0 top-0 bottom-0 w-[85%] max-w-sm bg-background p-6 overflow-y-auto inertia-up border-r hairline">
            <div className="flex items-center justify-between mb-6">
              <span className="font-display text-lg tracking-[-0.04em]">{t("Filters", "តម្រង", "shop.filters")}</span>
              <button onClick={() => setFilterOpen(false)}><X size={18} /></button>
            </div>
            {filterPanel}
            <button onClick={() => setFilterOpen(false)} className="w-full bg-foreground text-background py-4 label-mono mt-6">
              {t("Show {count} Results", "បង្ហាញលទ្ធផល {count}", "shop.show_results_count", { count: filtered.length })}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
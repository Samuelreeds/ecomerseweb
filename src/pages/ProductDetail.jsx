// @ts-nocheck
import React, { useState, useEffect, useMemo, useRef } from "react";
import { useParams, useLocation, Link, useNavigate } from "react-router-dom";
import { Heart, Minus, Plus, ShoppingBag, ChevronRight, Truck, RotateCcw, Shield, Check, Bell, Loader2 } from "lucide-react";
import { supabase } from "@/lib/supabase";
import { Image as BaseImage } from "@/components/ui/image";
import { useCart } from "@/lib/cart-context";
import { useLocalization } from "@/lib/localization-context";
import ProductCard from "@/components/store/ProductCard";
import Reveal from "@/components/store/Reveal";
import { trackEvent } from "@/lib/analytics";
import { sendContactRequest } from "@/lib/contact-requests";
import { useSEO } from "@/hooks/useSEO";
import { useAuth } from "@/lib/AuthContext";
import { useQuery } from '@tanstack/react-query';
import { PRODUCT_WITH_VARIANTS_SELECT, enrichProducts, formatVariantLabel } from "@/lib/product-pricing";
import { useStoreSettings } from "@/hooks/useStoreSettings";
import { requestedScent, selectProductVariant } from "@/lib/noir-selection";
import { normalizeSku } from "@/lib/noir-catalog";
import { wholesaleTier, wholesaleUnitPrice, packRuleQuantity } from "@/lib/wholesale";
import { useSalePricing, promoName } from "@/lib/promotions";
import CampaignCountdown from "@/components/store/CampaignCountdown";
import Spinner from "@/components/store/Spinner";

/** @type {any} */
const Image = BaseImage;

export default function ProductDetail() {
  const { id } = useParams();
  const { search } = useLocation();
  const requestedSku = requestedScent(search);
  // Reset the choice, gallery, form and quantity on product or scent navigation.
  // A language switch or a data refresh keeps the shopper's manual selection.
  return <ProductView key={JSON.stringify([id, requestedSku])} id={id} requestedSku={requestedSku} />;
}

function ProductView({ id, requestedSku }) {
  const navigate = useNavigate();
  const { addItem, toggleWishlist, isInWishlist, closeDrawer } = /** @type {any} */ (useCart());
  const { formatPrice, t, setting, language } = /** @type {any} */ (useLocalization());
  const { user } = useAuth(); 

  const [choice, setChoice] = useState(null);
  const viewed = useRef(false);
  const [activeImg, setActiveImg] = useState(0);
  const [qty, setQty] = useState(1);
  const [descOpen, setDescOpen] = useState(true);
  // "Notify me" on a sold-out scent: 'idle' | 'sending' | 'done' | 'error'
  const [notifyEmail, setNotifyEmail] = useState("");
  const [notifyState, setNotifyState] = useState("idle");

  // Fetch Global Settings for Trust Badges
  const { settings: storeSettings } = useStoreSettings();

  // Cached Product Fetching
  const { data: productData, isLoading: loading } = useQuery({
    queryKey: ['product-detail', id],
    queryFn: async () => {
      if (!id) return null;
      
      const { data: p, error } = await supabase
        .from('products')
        .select('*, product_variants(*)')
        .eq('id', id)
        .maybeSingle();
        
      // Archived products are no longer sold: treat them as not found.
      if (error || !p || p.status === 'archived') throw new Error("Product not found");

      const variantIds = p.product_variants?.map((/** @type {any} */ v) => v.id) || [];
      let balancesMap = /** @type {Record<string, any>} */ ({});
      
      if (variantIds.length > 0) {
        const { data: balances } = await supabase.from('variant_stock_balances').select('*').in('variant_id', variantIds);
        balances?.forEach(b => { balancesMap[b.variant_id] = b; });
      }

      let activeVariants = (p.product_variants || [])
        .filter((/** @type {any} */ v) => v.is_active)
        .map((/** @type {any} */ v) => ({ ...v, balances: balancesMap[v.id] || { available: 0, on_hand: 0 } }));

      if (activeVariants.length === 0) {
        activeVariants = [{
          id: null, sku: p.code || `SKU-${p.id.slice(0, 8).toUpperCase()}`, size: Array.isArray(p.sizes) ? p.sizes[0] : (p.sizes || "500ml"),
          scent: p.color || null, price: Number(p.price) || 0, discount_price: p.discount ? Number(p.discount) : (p.discount_price ? Number(p.discount_price) : null),
          balances: { available: 0, on_hand: 0 }, is_active: true, images: []
        }];
      }

      // Sort variants by ordering if it exists
      p.variants = activeVariants.sort((a, b) => (a.ordering || 0) - (b.ordering || 0));
      
      // Related products: query the same category first, then the same product type, instead of
      // filtering only the 20 newest products (which often left this section empty).
      const relatedQuery = (/** @type {string} */ column, /** @type {any} */ value) => supabase
        .from('products').select(PRODUCT_WITH_VARIANTS_SELECT)
        .eq(column, value).neq('id', id).neq('status', 'archived')
        .order('created_at', { ascending: false }).limit(4);
      let relatedRaw = [];
      if (p.category) {
        const { data } = await relatedQuery('category', p.category);
        relatedRaw = data || [];
      }
      if (relatedRaw.length < 4 && p.product_type) {
        const { data } = await relatedQuery('product_type', p.product_type);
        const seen = new Set(relatedRaw.map((/** @type {any} */ x) => x.id));
        relatedRaw = [...relatedRaw, ...(data || []).filter((/** @type {any} */ x) => !seen.has(x.id))].slice(0, 4);
      }
      // Same price/stock mapping as Shop and other product cards.
      const related = await enrichProducts(relatedRaw, user);

      return { product: p, related };
    },
    staleTime: 2 * 60 * 1000, 
  });

  const product = productData?.product;
  const related = productData?.related || [];

  const selectedVariant = selectProductVariant(product?.variants, requestedSku, choice);
  const chooseVariant = (variant) => {
    setChoice({ id: variant.id, sku: normalizeSku(variant.sku) });
    setQty(1);
  };

  useEffect(() => {
    if (!selectedVariant || viewed.current) return;
    viewed.current = true;
    // Keep even an automatically chosen scent fixed if stock changes.
    if (!choice) setChoice({ id: selectedVariant.id, sku: normalizeSku(selectedVariant.sku) });
    trackEvent('product_view', { product_id: product.id, variant_id: selectedVariant.id, metadata: { sku: selectedVariant.sku } });
  }, [product, selectedVariant, choice]);

  // VARIANT IMAGE SYNC LOGIC
  const activeGalleryImages = useMemo(() => {
    if (!product || !selectedVariant) return [];
    
    // 1. If the selected variant has its own images array, use those exclusively
    if (selectedVariant.images && selectedVariant.images.length > 0) {
      return selectedVariant.images;
    }
    
    // 2. Fallback to the master product gallery
    if (product.images && product.images.length > 0) {
      return product.images;
    }
    if (product.image) {
      return [product.image];
    }
    
    return [];
  }, [product, selectedVariant]);

  // Reset gallery to index 0 (and the "Notify me" form) whenever the selected variant changes
  useEffect(() => {
    setActiveImg(0);
    setNotifyState("idle");
  }, [selectedVariant]);

  // Wholesale members see their tier price; it applies once the order meets the tier minimum
  const tier = wholesaleTier(user);

  // Shop price, the variant's own sale price and any live campaign sale (lib/promotions.js)
  const pricing = useSalePricing();
  const priced = pricing.variant(product, selectedVariant);
  const currentPrice = priced.final;
  const basePrice = priced.base;
  const available = Number(selectedVariant?.balances?.available);
  const stockAvailable = Number.isFinite(available) ? Math.max(0, Math.floor(available)) : 0;
  useEffect(() => {
    setQty((current) => Math.max(1, Math.min(current, stockAvailable)));
  }, [stockAvailable]);
  const hasDiscount = currentPrice < basePrice;
  const discountPct = hasDiscount ? Math.round((1 - currentPrice / basePrice) * 100) : 0;
  
  const canonicalUrl = `${window.location.origin}/product/${product?.id}`;
  const localizedTitle = product ? t(product.name, product.name_khmer) : t("Product", "ផលិតផល", "product.title_fallback");

  useSEO({
    title: localizedTitle,
    description: product?.overview || product?.description || "",
    canonicalUrl: product ? canonicalUrl : undefined,
    ogType: "product",
    ogImage: activeGalleryImages[0],
    schema: product && selectedVariant ? {
      "@context": "https://schema.org/",
      "@type": "Product",
      "name": product.name,
      "image": activeGalleryImages,
      "description": product.overview || product.description,
      "sku": selectedVariant.sku || undefined,
      "brand": { "@type": "Brand", "name": setting("store.name") },
      "offers": { "@type": "Offer", "url": canonicalUrl, "priceCurrency": "USD", "price": currentPrice, "availability": stockAvailable > 0 ? "https://schema.org/InStock" : "https://schema.org/OutOfStock" }
    } : null
  });

  if (loading) {
    return <div className="min-h-[60vh] flex items-center justify-center bg-background"><Spinner /></div>;
  }
  if (!product) {
    return <div className="min-h-[60vh] flex flex-col items-center justify-center gap-4 bg-background"><p className="font-display text-3xl tracking-[-0.04em]">{t("Product not found.", "រកមិនឃើញផលិតផលទេ។", "product.product_not_found")}</p><Link to="/shop" className="label-mono border-b border-foreground pb-1">{t("Return to Shop", "ត្រឡប់ទៅហាងវិញ", "product.return_to_shop")}</Link></div>;
  }

  if (!selectedVariant) {
    const alternatives = product.variants.filter((variant) => variant.id);
    return (
      <section className="min-h-[60vh] max-w-2xl mx-auto text-center px-6 py-20">
        <h1 className="font-display text-3xl">{localizedTitle}</h1>
        <p role="status" className="mt-5 text-muted-foreground">
          {t("That scent is unavailable.", "ក្លិននេះមិនមានទេ។", "product.scent_unavailable")}
        </p>
        {alternatives.length > 0 && (
          <div className="my-6">
            <h2 className="label-mono mb-4">{t("Choose another scent", "ជ្រើសរើសក្លិនផ្សេង", "product.choose_another_scent")}</h2>
            <div className="flex flex-wrap gap-3 justify-center">
              {alternatives.map((variant) => (
                <button key={variant.id} type="button" onClick={() => chooseVariant(variant)} className="py-3 px-4 border hairline hover:border-foreground">
                  {formatVariantLabel(variant) || variant.sku}
                  {!(variant.balances?.available > 0) && <> · {t("Sold Out", "អស់ពីស្តុក", "product.sold_out")}</>}
                </button>
              ))}
            </div>
          </div>
        )}
        <Link to="/shop" className="inline-block mt-6 label-mono border-b border-foreground pb-1">
          {t("Return to Shop", "ត្រឡប់ទៅហាងវិញ", "product.return_to_shop")}
        </Link>
      </section>
    );
  }

  const trust1 = t("", undefined, "product.trust_1");
  const trust2 = t("", undefined, "product.trust_2");
  const trust3 = t("Authenticated & quality assured", "ធានាគុណភាពពិតប្រាកដ", "product.trust_3");

  const liked = isInWishlist(product.id);
  const soldOut = stockAvailable <= 0;
  const lowStock = stockAvailable > 0 && stockAvailable <= (setting("product.low_stock_threshold") ?? 5);

  // The request reaches the store's Telegram contact thread (lib/contact-requests.js).
  const requestRestock = async (/** @type {React.FormEvent} */ e) => {
    e.preventDefault();
    const option = formatVariantLabel(selectedVariant) || selectedVariant.sku || "";
    setNotifyState("sending");
    try {
      await sendContactRequest({
        name: "Restock request",
        email: notifyEmail.trim(),
        subject: `Restock request: ${product.name}${option ? ` (${option})` : ""}`,
        message: `Please email me when ${product.name}${option ? ` (${option})` : ""} is back in stock.\nSKU: ${selectedVariant.sku || "-"}\nPage: ${canonicalUrl}`,
      });
      setNotifyState("done");
    } catch (err) {
      console.error("Restock request failed:", err);
      setNotifyState("error");
    }
  };

  const hasDescription = Boolean(product.description || product.overview || product.overview_khmer);

  const handleAdd = () => {
    if (soldOut) return; 
    addItem({ ...product, images: activeGalleryImages, stock: stockAvailable }, {
      variant_id: selectedVariant.id, sku: selectedVariant.sku,
      size: selectedVariant.size || "Default", scent: selectedVariant.scent || "Default",
      price: currentPrice, quantity: qty, max_stock: stockAvailable,
    });
  };

  return (
    <div className="bg-background min-h-screen">
      <div className="border-b hairline">
        <div className="max-w-[1400px] mx-auto px-4 md:px-8 py-4 flex items-center gap-2 label-mono text-muted-foreground text-[10px]">
          <Link to="/" className="hover:text-foreground">{t("Home", "ទំព័រដើម", "product.home")}</Link><ChevronRight size={11} />
          <Link to="/shop" className="hover:text-foreground">{t("Shop", "ទិញទំនិញ", "product.shop")}</Link><ChevronRight size={11} />
          <span className="text-foreground truncate">{localizedTitle}</span>
        </div>
      </div>

      {/* 3fr/2fr instead of 60%/40%: percentages plus the gap made the page wider than the screen. */}
      <div className="max-w-[1400px] mx-auto px-4 md:px-8 grid grid-cols-1 md:grid-cols-[minmax(0,3fr)_minmax(0,2fr)] gap-0 md:gap-10 py-8 md:py-12">
        
        {/* LEFT COLUMN: DYNAMIC VARIANT GALLERY */}
        <div className="flex flex-col-reverse md:flex-row gap-4 md:sticky md:top-24 md:self-start md:max-h-[calc(100vh-7rem)] md:overflow-y-auto no-scrollbar">
          {activeGalleryImages.length > 1 && (
            <div className="flex md:flex-col gap-3 md:max-h-[60vh] md:overflow-y-auto no-scrollbar">
              {activeGalleryImages.map((/** @type {string} */ img, /** @type {number} */ i) => (
                <button key={i} onClick={() => setActiveImg(i)} className={`w-16 md:w-20 aspect-[4/5] shrink-0 overflow-hidden border ${activeImg === i ? "border-foreground" : "hairline"}`}>
                  <Image src={img} alt={`${product.name} Variant ${i + 1}`} className="w-full h-full" fittingType="fill" />
                </button>
              ))}
            </div>
          )}
          <div className="flex-1 min-w-0">
            {/* Never taller than the screen, so the whole photo shows without scrolling inside it. */}
            <div className="aspect-[4/5] md:max-w-[calc((100vh-8rem)*0.8)] md:mx-auto bg-muted overflow-hidden border hairline">
              {activeGalleryImages[activeImg] && <Image src={activeGalleryImages[activeImg]} alt={product.name} className="w-full h-full" fittingType="fill" />}
            </div>
          </div>
        </div>

        {/* RIGHT COLUMN: DETAILS & SWATCH SELECTOR */}
        <div className="md:py-2">
          <div className="flex items-center gap-2 mb-3">
            {product.is_new && <span className="label-mono border hairline px-2 py-1 bg-background">{t("New", "ថ្មី", "product.new")}</span>}
            {product.is_best_seller && <span className="label-mono border hairline px-2 py-1 bg-background">{t("Best Seller", "លក់ដាច់បំផុត", "product.best_seller")}</span>}
            {hasDiscount && <span className="label-mono bg-foreground text-background px-2 py-1">−{discountPct}%</span>}
          </div>

          <h1 className="font-display text-3xl md:text-5xl tracking-[-0.04em] leading-[0.95]">{localizedTitle}</h1>
          <p className="label-mono text-muted-foreground mt-4">{t("SKU", "SKU", "product.sku")}: {selectedVariant.sku || "—"}</p>

          <div className="flex items-baseline gap-3 mt-6">
            <span className="font-mono text-3xl tracking-tight text-foreground">{formatPrice(currentPrice)}</span>
            {hasDiscount && <span className="font-mono text-lg text-muted-foreground line-through">{formatPrice(basePrice)}</span>}
          </div>
          {hasDiscount && <p className="label-mono text-destructive mt-1">{t("You save", "អ្នកសន្សំបាន", "product.you_save")} {formatPrice(basePrice - currentPrice)} ({discountPct}%)</p>}
          {priced.sale && (
            <p className="label-mono text-muted-foreground mt-1">
              {promoName(priced.sale, language)}
              {priced.sale.show_countdown && priced.sale.ends_at && <> · <CampaignCountdown endsAt={priced.sale.ends_at} /></>}
            </p>
          )}
          {tier && (
            <p className="mt-3 inline-flex flex-wrap items-center gap-2 text-sm">
              <span className="label-mono bg-emerald-700 text-white px-2 py-1 uppercase">{t("Wholesale", "លក់ដុំ", "product.wholesale_badge")}</span>
              <span className="font-mono">{formatPrice(wholesaleUnitPrice(currentPrice, tier))}</span>
              <span className="text-muted-foreground text-xs">
                {tier.minPacks > 0 || tier.minUsd > 0
                  ? t("{tier} price on orders of {packs}+ packs", "តម្លៃ {tier} សម្រាប់ការបញ្ជាទិញ {packs}+ កញ្ចប់", "product.wholesale_min", { tier: tier.name, packs: tier.minPacks })
                  : t("{tier} price", "តម្លៃ {tier}", "product.wholesale_tier_price", { tier: tier.name })}
              </span>
              {(tier.minPerProduct > 0 || tier.caseSize > 1) && (
                <span className="basis-full text-muted-foreground text-xs">
                  {tier.caseSize > 1
                    ? t("Order at least {min} of this product, in cases of {case}.", "បញ្ជាទិញផលិតផលនេះយ៉ាងហោចណាស់ {min} ជាកេសនៃ {case}។", "product.wholesale_pack_rule_case", { min: packRuleQuantity(1, tier), case: tier.caseSize })
                    : t("Order at least {min} of this product.", "បញ្ជាទិញផលិតផលនេះយ៉ាងហោចណាស់ {min}។", "product.wholesale_pack_rule_min", { min: tier.minPerProduct })}
                </span>
              )}
            </p>
          )}

          <div className="mt-4 flex items-center gap-2 label-mono">
            <span className={`w-2 h-2 rounded-full ${soldOut ? "bg-destructive" : lowStock ? "bg-amber-500" : "bg-emerald-500"}`} />
            <span className={soldOut ? "text-destructive" : "text-muted-foreground"}>
              {soldOut ? t("Sold Out", "អស់ពីស្តុក", "product.sold_out") : lowStock ? t("Low Stock — {count} left", "ស្តុកជិតអស់ — នៅសល់ {count}", "product.low_stock_left", { count: stockAvailable }) : t("In Stock", "មានក្នុងស្តុក", "product.in_stock")}
            </span>
          </div>

          {/* UPGRADED THUMBNAIL / SWATCH CARD VARIANT SELECTOR */}
          {product.variants?.length > 1 && (
            <div className="mt-8 border-t hairline pt-6">
              <p className="label-mono text-foreground mb-3 font-bold uppercase tracking-wider">
                {product.variant_label || t("Scent / Option", "ក្លិន / ជម្រើស", "product.shade_option")}: <span className="text-muted-foreground font-normal">{formatVariantLabel(selectedVariant) || selectedVariant.sku}</span>
              </p>
              
              <div className="flex flex-wrap gap-3">
                {product.variants.map((/** @type {any} */ v, /** @type {number} */ idx) => {
                  const isSelected = selectedVariant?.id === v.id;
                  const isVariantSoldOut = (v.balances?.available || 0) <= 0;
                  
                  // Extract the best thumbnail for this specific variant
                  const variantThumb = (v.images && v.images.length > 0) 
                    ? v.images[0] 
                    : (product.images?.[0] || product.image);

                  const variantText = formatVariantLabel(v) || v.sku;

                  return (
                    <div key={v.id || idx} className="flex flex-col items-center gap-1.5 w-16">
                    <button
                      onClick={() => chooseVariant(v)}
                      aria-label={variantText}
                      aria-pressed={isSelected}
                      className={`relative w-16 h-20 rounded-lg overflow-hidden border-2 transition-all p-0.5 bg-background group cursor-pointer ${
                        isSelected 
                          ? "border-foreground ring-2 ring-foreground ring-offset-2 scale-105 shadow-md z-10" 
                          : "border-border hover:border-foreground/50 opacity-80 hover:opacity-100"
                      } ${isVariantSoldOut ? "opacity-40 bg-muted" : ""}`}
                      title={v.size || v.scent}
                    >
                      <Image src={variantThumb} alt={v.size || v.sku} className="w-full h-full object-cover rounded-md" fittingType="fill" />
                      
                      {/* Checkmark overlay when selected */}
                      {isSelected && (
                        <div className="absolute inset-0 bg-foreground/20 flex items-center justify-center">
                          <div className="w-5 h-5 bg-foreground text-background rounded-full flex items-center justify-center shadow">
                            <Check size={12} strokeWidth={3} />
                          </div>
                        </div>
                      )}

                      {/* Out of Stock Badge */}
                      {isVariantSoldOut && (
                        <div className="absolute inset-0 bg-foreground/60 flex items-center justify-center">
                          <span className="text-[9px] font-bold text-background uppercase tracking-wider bg-destructive px-1 py-0.5 rounded">{t("Out", "អស់", "product.variant_out")}</span>
                        </div>
                      )}
                    </button>
                    {/* Visible variant text so options are distinguishable without hover (e.g. on mobile) */}
                    <span className={`text-[10px] font-mono leading-tight text-center w-full break-words ${isSelected ? "text-foreground" : "text-muted-foreground"}`}>
                      {variantText}
                    </span>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          <div className="mt-6">
            <p className="label-mono text-muted-foreground mb-3">{t("Quantity", "បរិមាណ", "product.quantity")}</p>
            <div className="inline-flex items-center border hairline bg-background">
              <button onClick={() => setQty((q) => Math.max(1, q - 1))} disabled={soldOut} className="px-4 py-3 hover:bg-muted disabled:opacity-50" aria-label={t("Decrease", "បន្ថយ", "product.decrease")}><Minus size={14} /></button>
              <span className="px-6 font-mono text-sm text-foreground">{qty}</span>
              <button onClick={() => setQty((q) => Math.min(Math.max(1, stockAvailable), q + 1))} disabled={soldOut} className="px-4 py-3 hover:bg-muted disabled:opacity-50" aria-label={t("Increase", "បន្ថែម", "product.increase")}><Plus size={14} /></button>
            </div>
          </div>

          <div className="mt-8 space-y-3">
            <button onClick={handleAdd} disabled={soldOut} className="w-full bg-foreground text-background py-4 label-mono flex items-center justify-center gap-2 hover:opacity-90 transition-opacity disabled:opacity-40">
              <ShoppingBag size={15} /> {soldOut ? t("Out of Stock", "អស់ពីស្តុក", "product.out_of_stock") : t("Add to Bag", "បន្ថែមទៅកាបូប", "product.add_to_bag")}
            </button>
            <div className="grid grid-cols-[1fr_auto] gap-3">
              <button onClick={() => { handleAdd(); closeDrawer(); navigate("/checkout"); }} disabled={soldOut} className="border border-foreground bg-background text-foreground py-4 label-mono hover:bg-foreground hover:text-background transition-colors disabled:opacity-40">
                {t("Buy Now", "ទិញឥឡូវនេះ", "product.buy_now")}
              </button>
              <button onClick={() => toggleWishlist(product.id)} aria-label={t("Save to wishlist", "រក្សាទុកក្នុងបញ្ជីប្រាថ្នា", "product.save_to_wishlist")} className="border hairline bg-background px-5 flex items-center justify-center hover:border-foreground transition-colors">
                <Heart size={16} fill={liked ? "currentColor" : "none"} className="text-foreground" />
              </button>
            </div>
          </div>

          {soldOut && (
            <div className="mt-6 border hairline p-5">
              {notifyState === "done" ? (
                <p role="status" className="label-mono text-foreground flex items-center gap-2"><Check size={14} /> {t("Thank you. We will email you when it is back.", "សូមអរគុណ។ យើងនឹងផ្ញើអ៊ីមែលទៅអ្នកនៅពេលមានស្តុកវិញ។", "product.notify_thanks")}</p>
              ) : (
                <form onSubmit={requestRestock}>
                  <label htmlFor="notify-email" className="label-mono text-foreground flex items-center gap-2 mb-3"><Bell size={14} /> {t("Notify me when it is back", "ជូនដំណឹងខ្ញុំនៅពេលមានស្តុកវិញ", "product.notify_me")}</label>
                  <div className="flex gap-2">
                    <input id="notify-email" type="email" required autoComplete="email" value={notifyEmail} onChange={(e) => setNotifyEmail(e.target.value)} disabled={notifyState === "sending"} placeholder={t("your@email.com", "your@email.com", "product.notify_placeholder")} className="flex-1 min-w-0 border hairline px-4 py-3 text-sm outline-none focus:border-foreground bg-background" />
                    <button type="submit" disabled={notifyState === "sending"} className="bg-foreground text-background px-5 label-mono hover:opacity-90 transition-opacity disabled:opacity-50 flex items-center justify-center">
                      {notifyState === "sending" ? <Loader2 size={14} className="animate-spin" /> : t("Notify Me", "ជូនដំណឹង", "product.notify_submit")}
                    </button>
                  </div>
                  {notifyState === "error" && <p role="alert" className="text-xs text-destructive mt-2">{t("Could not send. Please try again.", "មិនអាចផ្ញើបានទេ។ សូមព្យាយាមម្តងទៀត។", "product.notify_failed")}</p>}
                </form>
              )}
            </div>
          )}

          {/* Hidden until the product has a description (admin: Products → Overview), instead of an empty panel. */}
          {hasDescription && (
          <div className="mt-8 border-t hairline pt-6">
            <button onClick={() => setDescOpen((o) => !o)} aria-expanded={descOpen} className="flex items-center justify-between w-full label-mono text-foreground">
              <span>{t("Description", "ការពិពណ៌នា", "product.description")}</span><Plus size={14} className={`transition-transform ${descOpen ? "rotate-45" : ""}`} />
            </button>
            {descOpen && (
              <p className="text-sm text-muted-foreground leading-relaxed mt-4 inertia-fade whitespace-pre-line">
                {t(product.description || product.overview, product.overview_khmer || product.description)}
              </p>
            )}
          </div>
          )}

          {/* TASK 4: Editable Trust Badges */}
          <div className="mt-8 space-y-3 border-t hairline pt-6">
            {/* Shipping / returns lines only show when set in admin (no invented policy fallbacks). */}
            {/* Admin: Storefront Content → All settings → Product page (trust lines). Empty lines are hidden. */}
            {trust1 && <div className="flex items-center gap-3 text-sm text-muted-foreground"><Truck size={16} /> {trust1}</div>}
            {trust2 && <div className="flex items-center gap-3 text-sm text-muted-foreground"><RotateCcw size={16} /> {trust2}</div>}
            {trust3 && <div className="flex items-center gap-3 text-sm text-muted-foreground"><Shield size={16} /> {trust3}</div>}
          </div>
        </div>
      </div>

      {setting("product.related.enabled") !== false && related.length > 0 && (
        <section className="border-t hairline py-16 md:py-24">
          <div className="max-w-[1400px] mx-auto px-4 md:px-8">
            <Reveal className="mb-10">
              <p className="label-mono text-muted-foreground mb-3">— {t("Continue", "បន្ត", "product.continue")}</p>
              <h2 className="font-display text-4xl md:text-6xl tracking-[-0.04em]">{t("You May Also Covet.", "អ្នកប្រហែលជាចូលចិត្តផងដែរ។", "product.you_may_also_covet")}</h2>
            </Reveal>
            <div className="grid grid-cols-2 md:grid-cols-4 gap-x-5 gap-y-10">
              {related.map((/** @type {any} */ p, /** @type {number} */ i) => (
                <Reveal key={p.id} delay={(i % 4) * 70}>
                  <ProductCard product={p} index={i} />
                </Reveal>
              ))}
            </div>
          </div>
        </section>
      )}
    </div>
  );
}
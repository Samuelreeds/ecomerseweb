// @ts-nocheck
import React, { useEffect, useState, useRef } from "react";
import { Link } from "react-router-dom";
import { ArrowRight, ArrowUpRight, X } from "lucide-react";
import { supabase } from "@/lib/supabase";
import { Image as BaseImage } from "@/components/ui/image";
import Reveal from "@/components/store/Reveal";
import ProductCard from "@/components/store/ProductCard";
import { useSEO } from "@/hooks/useSEO";
import { useAuth } from "@/lib/AuthContext";
import { useLocalization } from "@/lib/localization-context";
import { PRODUCT_WITH_VARIANTS_SELECT, enrichProducts } from "@/lib/product-pricing";
import { useStoreSettings } from "@/hooks/useStoreSettings";
import { useCategories } from "@/hooks/useCategories";
import Spinner from "@/components/store/Spinner";
import SmartLink from "@/components/store/SmartLink";
import CampaignCountdown from "@/components/store/CampaignCountdown";
import { usePromotions, promoName } from "@/lib/promotions";
import NoirCollection from "@/components/store/noir/NoirCollection";
import { NOIR_SKUS } from "@/lib/noir-catalog";

/** @type {any} */
const Image = BaseImage;

const FALLBACK_SLIDER_IMAGES = [
  { image_url: "/noir-home/assets/splash.webp" }
];


export default function Home() {
  const { user } = /** @type {any} */ (useAuth());
  const { t, setting, language } = /** @type {any} */ (useLocalization());
  const storeName = setting("store.name");
  const logo = setting("store.logo");
  const illustrated = setting("home.scents.enabled") !== false;
  const legacySections = !illustrated || setting("home.scents.extra_sections") === true;

  // --- SEO & STRUCTURED DATA ---
  useSEO({
    title: t("Home Care in Cambodia", "ផលិតផលថែទាំគេហដ្ឋាននៅកម្ពុជា", "home.seo_title"),
    description: setting("store.seo_description"),
    canonicalUrl: window.location.origin,
    schema: {
      "@context": "https://schema.org",
      "@type": "Organization",
      "name": storeName,
      "url": window.location.origin,
      "logo": /^https?:\/\//i.test(logo) ? logo : `${window.location.origin}${logo}`
    }
  });
  const [products, setProducts] = useState(/** @type {any[]} */ ([]));
  const { settings } = useStoreSettings();
  const [sliders, setSliders] = useState(/** @type {any[]} */ ([]));
  const { categories: dbCategories } = useCategories();
  const [loading, setLoading] = useState(true);
  const rackRef = useRef(/** @type {any} */ (null));
  
  const [currentSlide, setCurrentSlide] = useState(0);
  const [sliderPaused, setSliderPaused] = useState(false);
  const touchStartX = useRef(/** @type {number|null} */ (null));
  
  // AD MODAL STATES
  const [activeAd, setActiveAd] = useState(/** @type {any} */ (null));
  const [showAdModal, setShowAdModal] = useState(false);

  useEffect(() => {
    let disposed = false;
    setLoading(true);
    // Keep this collection available even when newer products fill the classic feed.
    const loadProducts = async () => {
      const query = legacySections
        ? supabase.from("products").select(PRODUCT_WITH_VARIANTS_SELECT)
            .neq("status", "archived").order("created_at", { ascending: false }).limit(60)
        : supabase.from("products").select("*, product_variants!inner(*)")
            .neq("status", "archived").in("product_variants.sku", NOIR_SKUS);
      const { data, error } = await query;
      if (error) throw error;
      const enriched = await enrichProducts(data, user);
      if (!disposed) setProducts(enriched);
    };
    loadProducts().catch(error => {
      if (!disposed) {
        setProducts([]);
        console.error("Home catalog unavailable", error);
      }
    }).finally(() => { if (!disposed) setLoading(false); });
    return () => { disposed = true; };
  }, [legacySections, user]);

  useEffect(() => {
    let disposed = false;
    if (!illustrated) {
      supabase.from("sliders").select("*").eq("status", true).order("ordering", { ascending: true })
        .then(({ data }) => { if (!disposed && data) setSliders(data); });
    }
    if (settings?.ad_modal_enabled) {
      supabase.from("advertisements").select("*").eq("status", "active")
        .order("ordering", { ascending: true }).limit(1)
        .then(({ data }) => { if (!disposed) setActiveAd(data?.[0] || null); });
    }
    return () => { disposed = true; };
  }, [illustrated, settings?.ad_modal_enabled]);

  // Ad popup: once per session, a few seconds after load, when enabled in settings.
  const adDelayMs = Math.max(0, setting("home.ad_popup.delay_seconds") ?? 2) * 1000;
  useEffect(() => {
    if (!settings?.ad_modal_enabled || !activeAd || sessionStorage.getItem('noir_ad_seen')) return;
    const timer = setTimeout(() => {
      if (!document.querySelector("dialog[open]")) setShowAdModal(true);
    }, adDelayMs);
    return () => clearTimeout(timer);
  }, [settings?.ad_modal_enabled, activeAd, adDelayMs]);

  const closeAdModal = () => {
    setShowAdModal(false);
    sessionStorage.setItem('noir_ad_seen', 'true');
  };

  const featured = products.filter((/** @type {any} */ p) => p.featured).slice(0, setting("home.featured.limit") ?? 8);
  const newArrivals = products.filter((/** @type {any} */ p) => p.is_new).slice(0, setting("home.new_arrivals.limit") ?? 6);
  const bestSellers = products.filter((/** @type {any} */ p) => p.is_best_seller).slice(0, setting("home.best_sellers.limit") ?? 6);

  // Text: admin override (site_content) → built-in default.
  const heroHeading = t("WELCOME TO NOIR", undefined, "home.hero.heading");
  const heroSubheading = t("DISCOVER OUR LATEST COLLECTION.", undefined, "home.hero.subheading");

  const promoHeading = t("Explore the collection", "ស្វែងរកផលិតផលរបស់យើង", "home.promo.heading");
  const promoSubheading = t("NOIR Home Care", "ផលិតផលថែទាំគេហដ្ឋាន NOIR", "home.promo.subheading");
  const promoImage = setting("home.promo.image");
  const promoBtnText = t("Discover", undefined, "home.promo.button_text");
  // A live campaign marked "Feature on the homepage banner" (admin → Campaigns) sets the button
  // link and shows its countdown; the image and text stay under Storefront Content.
  const featuredCampaign = usePromotions().find((p) => p.home_banner);
  const promoBtnLink = featuredCampaign?.announce_link || setting("home.promo.button_link") || "/shop";

  // Section order and visibility (admin: Homepage → Section order / Show …).
  const marqueeWords = setting("home.marquee.words") || [];

  const classicOrder = (setting("home.sections.order") || []).filter(
    (/** @type {string} */ name, /** @type {number} */ i, /** @type {string[]} */ all) => all.indexOf(name) === i && setting(`home.${name}.enabled`) !== false
  );

  const sectionOrder = !illustrated ? classicOrder
    : legacySections ? classicOrder.filter(name => name !== "hero")
    : featuredCampaign && setting("home.promo.enabled") !== false ? ["promo"] : [];

  const activeSliders = sliders.length > 0 ? sliders : FALLBACK_SLIDER_IMAGES;
  // Only real categories from the database (no stock-photo placeholders linking to categories that may not exist).
  const activeCategories = dbCategories;
  
  const currentSliderData = activeSliders[currentSlide] || {};
  // Slide text comes from the slider record; otherwise the editable default.
  const heroBtnText = currentSliderData.cta_text_en
    ? t(currentSliderData.cta_text_en, currentSliderData.cta_text_km)
    : t("SHOP NOW", undefined, "home.hero.button_text");
  const heroBtnLink = currentSliderData.cta_link || setting("home.hero.button_link") || "/shop";
  const slideIntervalMs = Math.max(2, setting("home.hero.interval_seconds") ?? 5) * 1000;
  const ctaEnabled = currentSliderData.cta_enabled !== false;

  useEffect(() => {
    if (illustrated || activeSliders.length <= 1 || sliderPaused) return;
    const timer = setInterval(() => setCurrentSlide((prev) => (prev + 1) % activeSliders.length), slideIntervalMs);
    return () => clearInterval(timer);
  }, [illustrated, activeSliders.length, sliderPaused, slideIntervalMs]);

  // Touch swipe for the hero slider
  const onSlideTouchStart = (/** @type {React.TouchEvent} */ e) => { touchStartX.current = e.touches[0].clientX; setSliderPaused(true); };
  const onSlideTouchEnd = (/** @type {React.TouchEvent} */ e) => {
    const start = touchStartX.current;
    touchStartX.current = null;
    setSliderPaused(false);
    if (start == null || activeSliders.length <= 1) return;
    const dx = e.changedTouches[0].clientX - start;
    if (Math.abs(dx) < 40) return;
    setCurrentSlide((prev) => (prev + (dx < 0 ? 1 : -1) + activeSliders.length) % activeSliders.length);
  };

  const scrollRack = (/** @type {number} */ dir) => {
    const el = rackRef.current;
    if (!el) return;
    el.scrollBy({ left: dir * (el.clientWidth * 0.8), behavior: "smooth" });
  };

  const firstProductSection = sectionOrder.find((/** @type {string} */ n) => ["featured", "new_arrivals", "best_sellers"].includes(n));

  // Each homepage section; rendered in the admin-chosen order below.
  const sections = {
    hero: (
      <section className="flex flex-col border-b hairline">
        <div
          className="relative w-full aspect-[2/1] md:aspect-[4/1] overflow-hidden bg-slate-100"
          onMouseEnter={() => setSliderPaused(true)}
          onMouseLeave={() => setSliderPaused(false)}
          onFocus={() => setSliderPaused(true)}
          onBlur={() => setSliderPaused(false)}
          onTouchStart={onSlideTouchStart}
          onTouchEnd={onSlideTouchEnd}
        >
          <div 
            className="flex h-full w-full transition-transform duration-700 ease-in-out"
            style={{ transform: `translateX(-${currentSlide * 100}%)` }}
          >
            {activeSliders.map((slide, idx) => (
              <div key={slide.id || idx} className="w-full h-full shrink-0 relative">
                <Image src={slide.image_url} alt={`Hero Slider Image ${idx + 1}`} className="w-full h-full object-cover object-center" fittingType="cover" />
              </div>
            ))}
          </div>
          
          <div className="absolute inset-0 bg-gradient-to-t from-black/15 to-transparent pointer-events-none z-20" />
          
          {activeSliders.length > 1 && (
            <div className="absolute bottom-4 left-1/2 -translate-x-1/2 flex gap-2 z-30">
               {activeSliders.map((_, idx) => (
                 <button 
                   key={idx} 
                   onClick={() => setCurrentSlide(idx)}
                   className={`h-1.5 rounded-full transition-all duration-300 ${idx === currentSlide ? 'bg-black w-8' : 'bg-black/30 w-2 hover:bg-black/50'}`}
                   aria-label={`Go to slide ${idx + 1}`}
                 />
               ))}
            </div>
          )}
        </div>

        {/* --- FIXED: Removed uppercase class from heading and subheading --- */}
        <div className="flex flex-col items-center justify-center text-center py-12 md:py-16 px-6 bg-background">
          <h1 className="font-display text-2xl md:text-4xl tracking-[-0.03em] max-w-4xl text-balance whitespace-pre-wrap">
            {heroHeading}
          </h1>
          <p className="text-muted-foreground mt-3 text-xs md:text-sm tracking-wider whitespace-pre-wrap">
            {heroSubheading}
          </p>
          
          {ctaEnabled && (
            <div className="mt-8">
              <SmartLink to={heroBtnLink} className="inline-block bg-black text-white px-8 py-3.5 label-mono text-xs uppercase tracking-widest transition-transform duration-300 hover:scale-105">
                {heroBtnText}
              </SmartLink>
            </div>
          )}
        </div>
      </section>
    ),
    marquee: (
      <div className="overflow-hidden border-b hairline py-4 bg-foreground text-background">
        <div className="flex marquee-track whitespace-nowrap">
          {[...Array(2)].map((_, k) => (
            <div key={k} className="flex items-center shrink-0">
              {marqueeWords.flatMap((/** @type {string} */ word, /** @type {number} */ i) => [
                <span key={`w${i}`} className="label-mono mx-6 opacity-80">{word}</span>,
                <span key={`d${i}`} className="label-mono mx-6 opacity-80">—</span>,
              ])}
            </div>
          ))}
        </div>
      </div>
    ),
    featured: featured.length > 0 && (
        <section className="py-16 md:py-24">
          <div className="max-w-[1400px] mx-auto px-4 md:px-8">
            <Reveal className="flex items-end justify-between mb-10">
              <div>
                <p className="label-mono text-muted-foreground mb-3">— {t("Featured", "ពិសេស", "home.featured")}</p>
                <h2 className="font-display text-4xl md:text-6xl tracking-[-0.04em]">{t("The Edit.", "ជម្រើសពិសេស។", "home.the_edit")}</h2>
              </div>
              <div className="hidden md:flex items-center gap-2">
                <button onClick={() => scrollRack(-1)} className="w-11 h-11 border hairline flex items-center justify-center hover:bg-foreground hover:text-background transition-colors" aria-label={t("Scroll left", "រំកិលទៅឆ្វេង", "home.scroll_left")}>←</button>
                <button onClick={() => scrollRack(1)} className="w-11 h-11 border hairline flex items-center justify-center hover:bg-foreground hover:text-background transition-colors" aria-label={t("Scroll right", "រំកិលទៅស្តាំ", "home.scroll_right")}>→</button>
              </div>
            </Reveal>
          </div>
          <div ref={rackRef} className="flex gap-5 overflow-x-auto no-scrollbar px-4 md:px-8 pb-4 snap-x">
            {featured.map((/** @type {any} */ p, /** @type {number} */ i) => (
              <div key={p.id} className="w-[78vw] sm:w-[46vw] md:w-[30vw] lg:w-[22vw] shrink-0 snap-start">
                <ProductCard product={p} index={i} />
              </div>
            ))}
          </div>
        </section>
      ),
    categories: activeCategories.length > 0 && (
      <section className="border-y hairline py-16 md:py-24">
        <div className="max-w-[1400px] mx-auto px-4 md:px-8">
          <Reveal className="mb-10">
            <p className="label-mono text-muted-foreground mb-3">— {t("Departments", "ប្រភេទ", "home.departments")}</p>
            <h2 className="font-display text-4xl md:text-6xl tracking-[-0.04em]">{t("Browse by Category.", "ស្វែងរកតាមប្រភេទ។", "home.browse_by_category")}</h2>
          </Reveal>
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 md:gap-5">
            {activeCategories.map((/** @type {any} */ cat, /** @type {number} */ i) => {
              const catTitle = cat.title || cat.name;
              return (
                <Reveal key={cat.id || catTitle} delay={i * 80}>
                  <Link to={`/shop?category=${encodeURIComponent(catTitle)}`} className="group relative block aspect-[4/5] overflow-hidden bg-muted">
                    <Image src={cat.image} alt={catTitle} className="w-full h-full group-hover:scale-105 transition-transform duration-[1.2s]" fittingType="cover" />
                    <div className="absolute inset-0 bg-gradient-to-t from-black/60 to-transparent" />
                    <div className="absolute bottom-0 left-0 right-0 p-4 md:p-6 text-white flex items-end justify-between">
                      <span className="font-display text-xl md:text-2xl tracking-[-0.04em]">{t(catTitle, cat.name_khmer)}</span>
                      <ArrowUpRight size={18} strokeWidth={1.5} className="group-hover:translate-x-1 group-hover:-translate-y-1 transition-transform" />
                    </div>
                  </Link>
                </Reveal>
              );
            })}
          </div>
        </div>
      </section>
      ),
    new_arrivals: newArrivals.length > 0 && (
        <section className="py-16 md:py-24">
          <div className="max-w-[1400px] mx-auto px-4 md:px-8">
            <Reveal className="flex items-end justify-between mb-10">
              <div>
                <p className="label-mono text-muted-foreground mb-3">— {t("Just Arrived", "ទើបមកដល់", "home.just_arrived")}</p>
                <h2 className="font-display text-4xl md:text-6xl tracking-[-0.04em]">{t("New Formulas.", "ផលិតផលថ្មី។", "home.new_formulas")}</h2>
              </div>
              <Link to="/shop?filter=new" className="label-mono border-b border-foreground pb-1 hover:opacity-60 transition-opacity shrink-0">{t("View All", "មើលទាំងអស់", "home.view_all")}</Link>
            </Reveal>
            <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-3 gap-x-5 gap-y-10">
              {newArrivals.map((/** @type {any} */ p, /** @type {number} */ i) => (
                <Reveal key={p.id} delay={(i % 3) * 80}>
                  <ProductCard product={p} index={i} />
                </Reveal>
              ))}
            </div>
          </div>
        </section>
      ),
    promo: (
      <section className="relative overflow-hidden border-y hairline">
        <div className="relative h-[60vh] md:h-[70vh]">
          <Image src={promoImage} alt={promoHeading} className="w-full h-full object-cover object-center" fittingType="cover" />
          <div className="absolute inset-0 bg-black/40" />
          <div className="absolute inset-0 flex flex-col items-center justify-center text-center text-white px-6">
            <Reveal>
              <p className="label-mono text-white/80 mb-4">— {promoSubheading}</p>
              <h2 className="font-display text-5xl md:text-7xl lg:text-8xl tracking-[-0.05em] leading-[0.9] whitespace-pre-line">{promoName(featuredCampaign, language) || promoHeading}</h2>
              {featuredCampaign?.show_countdown && featuredCampaign.ends_at && (
                <p className="mt-6"><CampaignCountdown endsAt={featuredCampaign.ends_at} className="label-mono bg-white text-black px-3 py-1.5 inline-block" /></p>
              )}
              <SmartLink to={promoBtnLink} className="inline-flex items-center gap-2 mt-8 label-mono border border-white/50 px-6 py-3 text-white transition-transform duration-300 hover:scale-105">
                {promoBtnText} <ArrowRight size={14} />
              </SmartLink>
            </Reveal>
          </div>
        </div>
      </section>
    ),
    best_sellers: bestSellers.length > 0 && (
        <section className="py-16 md:py-24">
          <div className="max-w-[1400px] mx-auto px-4 md:px-8">
            <Reveal className="flex items-end justify-between mb-10">
              <div>
                <p className="label-mono text-muted-foreground mb-3">— {t("Most Coveted", "ពេញនិយមបំផុត", "home.most_coveted")}</p>
                <h2 className="font-display text-4xl md:text-6xl tracking-[-0.04em]">{t("Cult Favorites.", "លក់ដាច់បំផុត។", "home.cult_favorites")}</h2>
              </div>
              <Link to="/shop?filter=best" className="label-mono border-b border-foreground pb-1 hover:opacity-60 transition-opacity shrink-0">{t("View All", "មើលទាំងអស់", "home.view_all")}</Link>
            </Reveal>
            <div className="grid grid-cols-2 md:grid-cols-3 gap-x-5 gap-y-10">
              {bestSellers.map((/** @type {any} */ p, /** @type {number} */ i) => (
                <Reveal key={p.id} delay={(i % 3) * 80}>
                  <ProductCard product={p} index={i} />
                </Reveal>
              ))}
            </div>
          </div>
        </section>
      ),
  };

  return (
    <div className="bg-background">
      <NoirCollection enabled={illustrated} products={products} loading={loading} />
      {sectionOrder.map((/** @type {string} */ name) => (
        <React.Fragment key={name}>
          {/* While products load, the spinner takes the place of the first product section. */}
          {loading && name === firstProductSection && (
            <div className="py-32 flex items-center justify-center">
              <Spinner />
            </div>
          )}
          {sections[name] || null}
        </React.Fragment>
      ))}

      {showAdModal && activeAd && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center p-4">
          <div 
            className="absolute inset-0 bg-black/60 backdrop-blur-sm transition-opacity" 
            onClick={closeAdModal} 
          />
          <div className="relative z-10 w-full max-w-[450px] bg-background shadow-2xl animate-in fade-in zoom-in-95 duration-500 overflow-hidden border hairline flex flex-col">
            <button 
              onClick={closeAdModal}
              className="absolute top-4 right-4 z-20 w-8 h-8 flex items-center justify-center bg-white/20 hover:bg-white/40 backdrop-blur-md text-white rounded-full transition-colors"
              aria-label={t("Close advertisement", "បិទការផ្សាយពាណិជ្ជកម្ម", "home.close_advertisement")}
            >
              <X size={18} strokeWidth={2} />
            </button>
            {activeAd.image && (
              <SmartLink to={activeAd.redirect_to} onClick={closeAdModal} className="block w-full relative aspect-[4/3] bg-muted">
                <Image src={activeAd.image} alt={activeAd.title || "Advertisement"} className="w-full h-full object-cover" fittingType="cover" />
              </SmartLink>
            )}
            {(activeAd.title || activeAd.subtitle || activeAd.redirect_label) && (
              <div className="p-8 text-center flex flex-col items-center justify-center bg-white">
                {activeAd.title && <h2 className="font-display text-2xl md:text-3xl tracking-[-0.03em] uppercase mb-2">{activeAd.title}</h2>}
                {activeAd.subtitle && <p className="text-muted-foreground text-sm mb-6">{activeAd.subtitle}</p>}
                {activeAd.redirect_label && (
                  <SmartLink to={activeAd.redirect_to} onClick={closeAdModal} className="inline-block bg-black text-white px-8 py-3 label-mono text-xs uppercase tracking-widest transition-transform hover:scale-105">
                    {activeAd.redirect_label}
                  </SmartLink>
                )}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
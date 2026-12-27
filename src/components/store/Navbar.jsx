// @ts-nocheck
import React, { useState, useEffect, useRef } from "react";
import { Link, useNavigate, useLocation } from "react-router-dom";
import { Search, ShoppingBag, Heart, User, Menu, X, ChevronDown, Globe, Coins } from "lucide-react";
import { useCart } from "@/lib/cart-context";
import { useAuth } from "@/lib/AuthContext";
import { useLocalization } from "@/lib/localization-context";
import { useCategories } from "@/hooks/useCategories";

// --- PHASE 4.5 NOTIFICATION IMPORT ---
import NotificationBell from "@/components/store/NotificationBell";

// `id` is fixed (used for behaviour); the labels are edited in the admin portal (Navigation).
// `side` places the link left or right of the logo on desktop; the mobile menu lists them all in this order.
// Wholesale sits on the left: the right side, with the language/currency toggles and icons, has no room at 1024px.
const NAV = [
  { id: "home", path: "/", side: "left" },
  { id: "shop", path: "/shop", side: "left" },
  { id: "categories", path: "/shop", side: "left" },
  { id: "wholesale", path: "/wholesale", side: "left" },
  { id: "about", path: "/about", side: "right" },
  { id: "contact", path: "/contact", side: "right" },
];

export default function Navbar({ onOpenSearch }) {
  const { totals, openDrawer, wishlist } = useCart();
  const { user } = useAuth();
  const { language, setLanguage, currency, setCurrency, t, setting } = useLocalization();
  const logo = setting("store.logo");
  const storeName = setting("store.name");

  // Every label is written out so the content seed script can list it for the admin portal.
  const navLabel = (id) => ({
    home: t("Home", "ទំព័រដើម", "nav.home"),
    shop: t("Shop", "ទិញទំនិញ", "nav.shop"),
    categories: t("Categories", "ប្រភេទ", "nav.categories"),
    wholesale: t("Wholesale", "ការលក់ដុំ", "nav.wholesale"),
    about: t("About", "អំពីយើង", "nav.about"),
    contact: t("Contact", "ទំនាក់ទំនង", "nav.contact"),
  })[id];
  
  const [mobileOpen, setMobileOpen] = useState(false);
  const [mobileCatOpen, setMobileCatOpen] = useState(false);
  const [catOpen, setCatOpen] = useState(false);
  const catMenuRef = useRef(null);
  const navigate = useNavigate();
  const location = useLocation();

  // Desktop categories menu: close on outside click and on navigation.
  useEffect(() => {
    if (!catOpen) return;
    const onDown = (e) => { if (catMenuRef.current && !catMenuRef.current.contains(e.target)) setCatOpen(false); };
    document.addEventListener("mousedown", onDown);
    return () => document.removeEventListener("mousedown", onDown);
  }, [catOpen]);
  useEffect(() => { setCatOpen(false); }, [location.pathname, location.search]);

  const { categories } = useCategories();

  return (
    <>
      <header className="sticky top-0 z-50 glass border-b hairline">
        <div className="grid grid-cols-[1fr_auto_1fr] items-center h-16 md:h-20 px-4 md:px-8">
          
          {/* left — desktop nav / mobile menu */}
          <div className="flex items-center gap-6 h-full">
            <button
              className="lg:hidden p-2 -ml-2 hover:opacity-60 transition-opacity"
              onClick={() => setMobileOpen(true)}
              aria-label={t("Open menu", "បើកម៉ឺនុយ", "nav.open_menu")}
            >
              <Menu size={20} strokeWidth={1.5} />
            </button>
            <nav className="hidden lg:flex items-center gap-5 xl:gap-7 h-full">
              {NAV.filter((n) => n.side === "left").map((n) => {
                const displayName = navLabel(n.id);
                
                if (n.id === "categories") {
                  return (
                    <div
                      key={n.id}
                      ref={catMenuRef}
                      className="relative group h-full flex items-center"
                      onKeyDown={(e) => { if (e.key === "Escape") setCatOpen(false); }}
                    >
                      {/* Button (not a link): opens on click, tap or keyboard; hover still works on desktop */}
                      <button
                        type="button"
                        onClick={() => setCatOpen((o) => !o)}
                        aria-expanded={catOpen}
                        aria-haspopup="true"
                        className="label-mono text-foreground/80 group-hover:text-foreground transition-colors flex items-center gap-1.5"
                      >
                        {displayName}
                        <ChevronDown size={14} className={`opacity-60 transition-transform duration-300 ${catOpen ? "rotate-180" : "group-hover:rotate-180"}`} />
                      </button>

                      {/* Dropdown Menu */}
                      <div className={`absolute top-[100%] left-0 w-56 pt-0 transition-all duration-200 z-50 ${catOpen ? "opacity-100 visible" : "opacity-0 invisible group-hover:opacity-100 group-hover:visible group-focus-within:opacity-100 group-focus-within:visible"}`}>
                        <div className="bg-background border hairline shadow-xl flex flex-col">
                          <Link
                            to="/shop"
                            onClick={() => setCatOpen(false)}
                            className="px-5 py-3.5 label-mono text-[11px] text-foreground hover:bg-muted transition-colors border-b hairline uppercase tracking-widest"
                          >
                            {t("All Products", "ផលិតផលទាំងអស់", "nav.all_products")}
                          </Link>
                          {categories.length > 0 ? (
                            categories.map((cat) => (
                              <Link
                                key={cat.id}
                                onClick={() => setCatOpen(false)}
                                to={`/shop?category=${encodeURIComponent(cat.title || cat.name)}`}
                                className="px-5 py-3.5 label-mono text-[11px] text-foreground/70 hover:text-foreground hover:bg-muted transition-colors border-b hairline last:border-b-0 uppercase tracking-widest"
                              >
                                {t(cat.title || cat.name, cat.name_khmer || cat.name)}
                              </Link>
                            ))
                          ) : (
                            <div className="px-5 py-3.5 label-mono text-[11px] text-muted-foreground uppercase">{t("No categories", "មិនមានប្រភេទ", "nav.no_categories")}</div>
                          )}
                        </div>
                      </div>
                    </div>
                  );
                }
                
                return (
                  <Link
                    key={n.id}
                    to={n.path}
                    className="label-mono text-foreground/80 hover:text-foreground transition-colors"
                  >
                    {displayName}
                  </Link>
                );
              })}
            </nav>
          </div>

          {/* center — NOIR MTD Logo */}
          <Link 
            to="/" 
            className="flex items-center justify-center leading-none hover:opacity-80 transition-opacity"
          >
            <img
              src={logo}
              alt={storeName}
              className="h-6 md:h-8 w-auto object-contain"
            />
          </Link>

          {/* right — actions */}
          <div className="flex items-center justify-end gap-4 md:gap-5 h-full">
            <nav className="hidden lg:flex items-center gap-5 xl:gap-7 h-full">
              {NAV.filter((n) => n.side === "right").map((n) => (
                <Link
                  key={n.id}
                  to={n.path}
                  className="label-mono text-foreground/80 hover:text-foreground transition-colors"
                >
                  {navLabel(n.id)}
                </Link>
              ))}
            </nav>

            {/* --- LOCALIZATION TOGGLES (DESKTOP) --- */}
            <div className="hidden lg:flex items-center gap-3 ml-2 mr-2 pr-4 border-r hairline h-6">
              <button 
                onClick={() => setLanguage(l => l === 'EN' ? 'KH' : 'EN')} 
                className="label-mono text-[10px] text-muted-foreground hover:text-foreground transition-colors flex items-center gap-1 w-9"
                title={t("Switch language", "ប្តូរភាសា", "nav.switch_language")}
              >
                {language}
              </button>
              <button 
                onClick={() => setCurrency(c => c === 'USD' ? 'KHR' : 'USD')} 
                className="label-mono text-[10px] text-muted-foreground hover:text-foreground transition-colors flex items-center gap-1 w-9"
                title={t("Switch currency", "ប្តូររូបិយប័ណ្ណ", "nav.switch_currency")}
              >
                {currency}
              </button>
            </div>

            {/* p-2 -m-2: a 34px tap area around each 18px icon without moving it. */}
            <button onClick={onOpenSearch} aria-label={t("Search", "ស្វែងរក", "nav.search")} className="p-2 -m-2 hover:opacity-60 transition-opacity">
              <Search size={18} strokeWidth={1.5} />
            </button>

            {/* --- NOTIFICATION BELL INJECTED HERE --- */}
            <NotificationBell />

            <Link to="/account" aria-label={t("Account", "គណនី", "nav.account")} className="p-2 -m-2 hover:opacity-60 transition-opacity hidden sm:block">
              <User size={18} strokeWidth={1.5} />
            </Link>
            <Link to="/wishlist" aria-label={t("Wishlist", "បញ្ជីប្រាថ្នា", "nav.wishlist")} className="relative p-2 -m-2 hover:opacity-60 transition-opacity hidden sm:block">
              <Heart size={18} strokeWidth={1.5} />
              {wishlist.length > 0 && (
                <span className="absolute top-0.5 right-0.5 bg-foreground text-background text-[9px] font-mono w-3.5 h-3.5 rounded-full flex items-center justify-center">
                  {wishlist.length}
                </span>
              )}
            </Link>
            <button onClick={openDrawer} aria-label={t("Cart", "កាបូប", "nav.cart")} className="relative p-2 -m-2 hover:opacity-60 transition-opacity">
              <ShoppingBag size={18} strokeWidth={1.5} />
              {totals.itemCount > 0 && (
                <span className="absolute top-0.5 right-0.5 bg-foreground text-background text-[9px] font-mono w-3.5 h-3.5 rounded-full flex items-center justify-center">
                  {totals.itemCount}
                </span>
              )}
            </button>
          </div>
        </div>
      </header>

      {/* Mobile drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-[70] lg:hidden">
          <div className="absolute inset-0 bg-black/40" onClick={() => setMobileOpen(false)} />
          <div className="absolute left-0 top-0 bottom-0 w-[85%] max-w-xs bg-background p-6 flex flex-col inertia-up overflow-y-auto">
            <div className="flex items-center justify-between mb-10 shrink-0">
              <div className="flex items-center">
                <img src={logo} alt={storeName} className="h-6 w-auto object-contain" />
              </div>
              <button onClick={() => setMobileOpen(false)} aria-label={t("Close menu", "បិទម៉ឺនុយ", "nav.close_menu")} className="hover:opacity-60 transition-opacity"><X size={20} strokeWidth={1.5} /></button>
            </div>
            
            <nav className="flex flex-col gap-2 flex-1">
              {NAV.map((n, i) => {
                const displayName = navLabel(n.id);
                
                if (n.id === "categories") {
                  return (
                    <div key={n.id} className="flex flex-col w-full">
                      <button
                        onClick={() => setMobileCatOpen((o) => !o)}
                        aria-expanded={mobileCatOpen}
                        className={`text-left font-display text-3xl py-2 transition-all duration-500 flex items-center justify-between w-full ${language === 'KH' ? 'tracking-normal' : 'tracking-[-0.04em] hover:translate-x-2'}`}
                        style={{ transitionDelay: `${i * 40}ms` }}
                      >
                        {displayName}
                        <ChevronDown size={24} strokeWidth={1.5} className={`transition-transform duration-300 opacity-60 ${mobileCatOpen ? 'rotate-180' : ''}`} />
                      </button>
                      
                      {mobileCatOpen && (
                        <div className="flex flex-col gap-2 pl-4 py-3 border-l-2 border-muted ml-2 mt-1 animate-in slide-in-from-top-2 duration-300">
                          <button
                            onClick={() => { setMobileOpen(false); navigate("/shop"); }}
                            className={`text-left font-display text-xl py-1 text-foreground transition-colors w-full ${language === 'KH' ? 'tracking-normal' : 'tracking-[-0.02em]'}`}
                          >
                            {t("All Products", "ផលិតផលទាំងអស់", "nav.all_products")}
                          </button>
                          {categories.map((cat) => (
                            <button
                              key={cat.id}
                              onClick={() => { 
                                setMobileOpen(false); 
                                navigate(`/shop?category=${encodeURIComponent(cat.title || cat.name)}`); 
                              }}
                              className={`text-left font-display text-xl py-1 text-muted-foreground hover:text-foreground transition-colors w-full ${language === 'KH' ? 'tracking-normal' : 'tracking-[-0.02em]'}`}
                            >
                              {t(cat.title || cat.name, cat.name_khmer || cat.name)}
                            </button>
                          ))}
                        </div>
                      )}
                    </div>
                  );
                }

                return (
                  <button
                    key={n.id}
                    onClick={() => { setMobileOpen(false); navigate(n.path); }}
                    className={`text-left font-display text-3xl py-2 transition-all duration-500 w-full ${language === 'KH' ? 'tracking-normal' : 'tracking-[-0.04em] hover:translate-x-2'}`}
                    style={{ transitionDelay: `${i * 40}ms` }}
                  >
                    {displayName}
                  </button>
                );
              })}
            </nav>
            
            <div className="mt-8 flex flex-col gap-5 pt-6 border-t hairline shrink-0">
              {/* --- LOCALIZATION TOGGLES (MOBILE) --- */}
              <div className="flex items-center gap-6 pb-4 border-b hairline">
                <button 
                  onClick={() => setLanguage(l => l === 'EN' ? 'KH' : 'EN')}
                  className="flex items-center gap-2 label-mono text-muted-foreground hover:text-foreground"
                >
                  <Globe size={16} /> {language === 'EN' ? 'English' : 'ភាសាខ្មែរ'}
                </button>
                <button 
                  onClick={() => setCurrency(c => c === 'USD' ? 'KHR' : 'USD')}
                  className="flex items-center gap-2 label-mono text-muted-foreground hover:text-foreground"
                >
                  <Coins size={16} /> {currency}
                </button>
              </div>

              <div className="flex items-center gap-6">
                <Link to="/wishlist" onClick={() => setMobileOpen(false)} className="flex items-center gap-2 label-mono"><Heart size={16} /> {t("Wishlist", "បញ្ជីប្រាថ្នា", "nav.wishlist")}</Link>
                <Link to="/account" onClick={() => setMobileOpen(false)} className="flex items-center gap-2 label-mono"><User size={16} /> {t("Account", "គណនី", "nav.account")}</Link>
              </div>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
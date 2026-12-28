// @ts-nocheck
import React, { useState, useEffect, useRef } from "react";
import { Link, useNavigate, useLocation } from "react-router-dom";
import { Search, ShoppingBag, Heart, User, Menu, X, ChevronDown, Globe, Coins } from "lucide-react";
import { useCart } from "@/lib/cart-context";
import { useLocalization } from "@/lib/localization-context";
import { useCategories } from "@/hooks/useCategories";

import NotificationBell from "@/components/store/NotificationBell";
import "./noir-store-frame.css";

// `id` is fixed (used for behaviour); the labels are edited in the admin portal (Navigation).
// `side` places the link left or right of the logo on desktop; the mobile menu lists them all in this order.
// The centered wordmark is also the Home link on desktop.
const NAV = [
  { id: "home", path: "/", side: "mobile" },
  { id: "shop", path: "/shop", side: "left" },
  { id: "categories", path: "/shop", side: "left" },
  { id: "finder", path: "/#scent-finder", side: "left" },
  { id: "wholesale", path: "/wholesale", side: "left" },
  { id: "about", path: "/about", side: "right" },
  { id: "contact", path: "/contact", side: "right" },
];

export default function Navbar({ onOpenSearch }) {
  const { totals, openDrawer, wishlist } = useCart();
  const { language, setLanguage, currency, setCurrency, t, setting } = useLocalization();
  const logo = setting("store.logo") || "/noir-home/assets/noir.png";
  const storeName = setting("store.name");

  // Every label is written out so the content seed script can list it for the admin portal.
  const navLabel = (id) => ({
    home: t("Home", "ទំព័រដើម", "nav.home"),
    shop: t("Shop", "ទិញទំនិញ", "nav.shop"),
    categories: t("Categories", "ប្រភេទ", "nav.categories"),
    finder: t("Find your scent", "រកក្លិនដែលអ្នកពេញចិត្ត", "nav.scent_finder"),
    wholesale: t("Wholesale", "ការលក់ដុំ", "nav.wholesale"),
    about: t("About", "អំពីយើង", "nav.about"),
    contact: t("Contact", "ទំនាក់ទំនង", "nav.contact"),
  })[id];
  
  const drawerRef = useRef(null);
  const [mobileCatOpen, setMobileCatOpen] = useState(false);
  const [catOpen, setCatOpen] = useState(false);
  const catMenuRef = useRef(null);
  const navigate = useNavigate();
  const location = useLocation();

  // React Router does not emit hashchange on pushState. When the URL already
  // points to the finder, reopen it without adding an identical history entry.
  const onNavClick = (event, id) => {
    if (event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    drawerRef.current?.close();
    if (id === "finder" && location.pathname === "/" && location.hash === "#scent-finder") {
      event.preventDefault();
      window.dispatchEvent(new Event("noir-open-finder"));
    }
  };

  // Leaving the compact layout must also release native dialog focus trapping.
  useEffect(() => {
    const desktop = window.matchMedia("(min-width: 1024px)");
    const onResize = () => { if (desktop.matches) drawerRef.current?.close(); };
    desktop.addEventListener("change", onResize);
    return () => desktop.removeEventListener("change", onResize);
  }, []);

  // Desktop categories menu: close on outside click and on navigation.
  useEffect(() => {
    if (!catOpen) return;
    const onDown = (e) => { if (catMenuRef.current && !catMenuRef.current.contains(e.target)) setCatOpen(false); };
    document.addEventListener("mousedown", onDown);
    return () => document.removeEventListener("mousedown", onDown);
  }, [catOpen]);
  useEffect(() => { setCatOpen(false); drawerRef.current?.close(); }, [location.pathname, location.search, location.hash]);

  const { categories } = useCategories();

  return (
    <>
      <header className="noir-store-header sticky top-0 z-50 bg-background border-b hairline">
        <div className="noir-bar grid grid-cols-[1fr_auto_1fr] items-center h-16 md:h-20 mx-auto">
          
          {/* left — desktop nav / mobile menu */}
          <div className="flex items-center gap-2 h-full">
            <button
              className="lg:hidden p-2 -ml-2 hover:opacity-60 transition-opacity"
              onClick={() => drawerRef.current?.showModal()}
              aria-haspopup="dialog"
              aria-label={t("Open menu", "បើកម៉ឺនុយ", "nav.open_menu")}
            >
              <Menu size={20} strokeWidth={1.5} />
            </button>
            <button onClick={onOpenSearch} aria-label={t("Search", "ស្វែងរក", "nav.search")} className="lg:hidden p-2 hover:opacity-60 transition-opacity">
              <Search size={18} strokeWidth={1.5} />
            </button>
            <nav className="noir-nav hidden lg:flex items-center h-full">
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
                        className="noir-nav-link inline-flex items-center gap-1.5"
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
                    onClick={(event) => onNavClick(event, n.id)}
                    className="noir-nav-link"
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
              className="noir-wordmark w-auto object-contain"
            />
          </Link>

          {/* right — actions */}
          <div className="noir-tools flex items-center justify-end h-full">
            <nav className="noir-nav hidden lg:flex items-center h-full">
              {NAV.filter((n) => n.side === "right").map((n) => (
                <Link
                  key={n.id}
                  to={n.path}
                  className="noir-nav-link"
                >
                  {navLabel(n.id)}
                </Link>
              ))}
            </nav>

            {/* The mobile menu also offers the currency switch. */}
            <div className="flex items-center lg:gap-3 lg:pr-3 lg:border-r hairline h-6">
              <button 
                onClick={() => setLanguage(l => l === 'EN' ? 'KH' : 'EN')} 
                className="min-h-10 text-sm text-muted-foreground hover:text-foreground transition-colors"
                title={t("Switch language", "ប្តូរភាសា", "nav.switch_language")}
              >
                {language}
              </button>
              <button 
                onClick={() => setCurrency(c => c === 'USD' ? 'KHR' : 'USD')} 
                className="hidden lg:block min-h-10 text-sm text-muted-foreground hover:text-foreground transition-colors"
                title={t("Switch currency", "ប្តូររូបិយប័ណ្ណ", "nav.switch_currency")}
              >
                {currency}
              </button>
            </div>

            {/* p-2 -m-2: a 34px tap area around each 18px icon without moving it. */}
            <button onClick={onOpenSearch} aria-label={t("Search", "ស្វែងរក", "nav.search")} className="hidden lg:block p-2 -m-2 hover:opacity-60 transition-opacity">
              <Search size={18} strokeWidth={1.5} />
            </button>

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
      <dialog
        ref={drawerRef}
        className="noir-menu"
        aria-label={t("Menu", "ម៉ឺនុយ", "nav.menu")}
        onClose={() => setMobileCatOpen(false)}
        onClick={(event) => { if (event.target === event.currentTarget) drawerRef.current.close(); }}
      >
          <div className="h-full bg-background p-6 flex flex-col overflow-y-auto overscroll-contain">
            <div className="flex items-center justify-between mb-10 shrink-0">
              <div className="flex items-center">
                <img src={logo} alt={storeName} className="h-6 w-auto object-contain" />
              </div>
              <button onClick={() => drawerRef.current?.close()} aria-label={t("Close menu", "បិទម៉ឺនុយ", "nav.close_menu")} className="hover:opacity-60 transition-opacity"><X size={20} strokeWidth={1.5} /></button>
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
                            onClick={() => { drawerRef.current?.close(); navigate("/shop"); }}
                            className={`text-left font-display text-xl py-1 text-foreground transition-colors w-full ${language === 'KH' ? 'tracking-normal' : 'tracking-[-0.02em]'}`}
                          >
                            {t("All Products", "ផលិតផលទាំងអស់", "nav.all_products")}
                          </button>
                          {categories.map((cat) => (
                            <button
                              key={cat.id}
                              onClick={() => { 
                                drawerRef.current?.close(); 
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
                  <Link
                    key={n.id}
                    to={n.path}
                    onClick={(event) => onNavClick(event, n.id)}
                    className={`text-left font-display text-3xl py-2 transition-all duration-500 w-full ${language === 'KH' ? 'tracking-normal' : 'tracking-[-0.04em] hover:translate-x-2'}`}
                    style={{ transitionDelay: `${i * 40}ms` }}
                  >
                    {displayName}
                  </Link>
                );
              })}
            </nav>
            
            <div className="mt-8 flex flex-col gap-5 pt-6 border-t hairline shrink-0">
              {/* --- LOCALIZATION TOGGLES (MOBILE) --- */}
              <div className="flex items-center flex-wrap gap-4 pb-4 border-b hairline">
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

              <div className="flex items-center flex-wrap gap-4">
                <Link to="/wishlist" onClick={() => drawerRef.current?.close()} className="flex items-center gap-2 label-mono"><Heart size={16} /> {t("Wishlist", "បញ្ជីប្រាថ្នា", "nav.wishlist")}</Link>
                <Link to="/account" onClick={() => drawerRef.current?.close()} className="flex items-center gap-2 label-mono"><User size={16} /> {t("Account", "គណនី", "nav.account")}</Link>
              </div>
            </div>
          </div>
      </dialog>
    </>
  );
}
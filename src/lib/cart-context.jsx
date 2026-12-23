import React, { createContext, useContext, useEffect, useMemo, useState, useCallback } from "react";
import { useAuth } from "@/lib/AuthContext";
import { wholesaleTier, priceCartWholesale } from "@/lib/wholesale";
import { toast } from "@/components/ui/use-toast";

const CartContext = createContext(/** @type {any} */ (null));

const load = (/** @type {string} */ key, /** @type {any} */ fallback) => {
  try {
    const raw = localStorage.getItem(key);
    return raw ? JSON.parse(raw) : fallback;
  } catch {
    return fallback;
  }
};

/**
 * @param {{ children: React.ReactNode }} props 
 */
export function CartProvider({ children }) {
  const [items, setItems] = useState(() => /** @type {any[]} */ (load("atelier_cart", [])));
  const [wishlist, setWishlist] = useState(() => /** @type {string[]} */ (load("atelier_wishlist", [])));
  const [drawerOpen, setDrawerOpen] = useState(false);
  const { user } = useAuth(); // wholesale customers see their tier price in the cart

  const [cartExpiresAt, setCartExpiresAt] = useState(() => localStorage.getItem("atelier_cart_expires_at") || null);

  // Promo code typed at checkout; the server decides whether it applies (lib/cart-quote.js)
  const [promoCode, setPromoCodeState] = useState(() => localStorage.getItem("noir_promo_code") || "");
  const setPromoCode = useCallback((/** @type {string} */ code) => {
    const v = String(code || "").trim().toUpperCase().slice(0, 32);
    setPromoCodeState(v);
    if (v) localStorage.setItem("noir_promo_code", v); else localStorage.removeItem("noir_promo_code");
  }, []);

  useEffect(() => { localStorage.setItem("atelier_cart", JSON.stringify(items)); }, [items]);
  useEffect(() => { localStorage.setItem("atelier_wishlist", JSON.stringify(wishlist)); }, [wishlist]);

  useEffect(() => {
    if (!cartExpiresAt || items.length === 0) return;
    const interval = setInterval(() => {
      if (Date.now() > parseInt(cartExpiresAt, 10)) {
        setItems([]);
        setCartExpiresAt(null);
        localStorage.removeItem("atelier_cart");
        localStorage.removeItem("atelier_cart_expires_at");
        // Non-blocking notice (was a blocking alert())
        toast({ title: localStorage.getItem("noir_lang") === "KH"
          ? "ការកក់ទុកកាបូបរបស់អ្នកបានផុតកំណត់។ ទំនិញត្រូវបានដកចេញ។"
          : "Your cart reservation has expired. The items have been released." });
      }
    }, 1000);
    return () => clearInterval(interval);
  }, [cartExpiresAt, items.length]);

  const openDrawer = useCallback(() => setDrawerOpen(true), []);
  const closeDrawer = useCallback(() => setDrawerOpen(false), []);

  const addItem = useCallback((/** @type {any} */ product, /** @type {any} */ { variant_id, size, color, scent, price, quantity = 1, max_stock = product.inventory ?? product.stock ?? Infinity }) => {
    setItems((/** @type {any[]} */ prev) => {
      // One cart line per variant. Without a variant id, fall back to the selected options
      // (scent included, so two scents of the same size no longer merge into one line).
      const key = variant_id
        ? `${product.id}|${variant_id}`
        : `${product.id}|${size}|${color ?? scent}`;
      const existing = prev.find((i) => i.key === key);
      
      if (existing) {
        const newQty = Math.min(existing.quantity + quantity, existing.max_stock ?? max_stock);
        return prev.map((i) => i.key === key ? { ...i, quantity: newQty, price: price || i.price } : i);
      }
      
      return [...prev, {
        key,
        product_id: product.id,
        variant_id: variant_id,
        name: product.name,
        price: price || (product.discount_price != null ? product.discount_price : product.price),
        original_price: product.price,
        image: product.images?.[0],
        size,
        color,
        scent,
        quantity: Math.min(quantity, max_stock),
        max_stock,
      }];
    });

    const expiryTime = Date.now() + 10 * 60 * 1000;
    setCartExpiresAt(expiryTime.toString());
    localStorage.setItem('atelier_cart_expires_at', expiryTime.toString());
    setDrawerOpen(true);
  }, []);

  const removeItem = useCallback((/** @type {string} */ key) => {
    setItems((/** @type {any[]} */ prev) => {
      const newItems = prev.filter((i) => i.key !== key);
      if (newItems.length === 0) {
        setCartExpiresAt(null);
        localStorage.removeItem("atelier_cart_expires_at");
      }
      return newItems;
    });
  }, []);

  const updateQty = useCallback((/** @type {string} */ key, /** @type {number} */ quantity) => {
    setItems((/** @type {any[]} */ prev) => prev.map((i) => {
      if (i.key === key) {
        const max = i.max_stock ?? Infinity;
        return { ...i, quantity: Math.max(1, Math.min(quantity, max)) };
      }
      return i;
    }));
  }, []);

  const clearCart = useCallback(() => {
    setItems([]);
    setCartExpiresAt(null);
    localStorage.removeItem("atelier_cart_expires_at");
    setPromoCode("");
  }, [setPromoCode]);

  const toggleWishlist = useCallback((/** @type {string} */ productId) => {
    setWishlist((/** @type {string[]} */ prev) => prev.includes(productId) ? prev.filter((id) => id !== productId) : [...prev, productId]);
  }, []);

  // Wholesale: once the order meets the tier's rules, every line gets the tier price.
  // Same rule as checkout on the server (lib/wholesale.js).
  const wholesale = useMemo(() => priceCartWholesale(items, wholesaleTier(user)), [items, user]);

  // Sets every product that breaks the tier's pack rules to the quantity that meets them.
  // A product without enough stock for that is left as it is; returns those names.
  const fixWholesaleQuantities = useCallback(() => {
    const fixes = wholesale?.fixes || [];
    const short = fixes.filter((f) => f.suggested > (f.maxStock ?? Infinity));
    const want = new Map(fixes.filter((f) => !short.includes(f)).map((f) => [f.key, f.suggested]));
    if (want.size) setItems((/** @type {any[]} */ prev) => prev.map((i) => (want.has(i.key) ? { ...i, quantity: want.get(i.key) } : i)));
    return short.map((f) => f.name);
  }, [wholesale]);

  const mappedItems = useMemo(() => {
    if (!wholesale?.eligible) return items;
    return items.map((i) => ({ ...i, active_price: wholesale.unitPrice(i.price) }));
  }, [items, wholesale]);

  const totals = useMemo(() => {
    const subtotal = mappedItems.reduce((/** @type {number} */ s, /** @type {any} */ i) => s + (i.active_price ?? i.price) * i.quantity, 0);
    const originalSubtotal = mappedItems.reduce((/** @type {number} */ s, /** @type {any} */ i) => s + (i.original_price ?? i.price) * i.quantity, 0);
    const itemCount = mappedItems.reduce((/** @type {number} */ s, /** @type {any} */ i) => s + i.quantity, 0);
    const shippingFee = subtotal > 250 || subtotal === 0 ? 0 : 18;
    const tax = +(subtotal * 0.08).toFixed(2);
    const total = +(subtotal + shippingFee + tax).toFixed(2);
    return { subtotal: +subtotal.toFixed(2), originalSubtotal, itemCount, shippingFee, tax, total, wholesale };
  }, [mappedItems, wholesale]);

  const value = useMemo(() => ({
    items: mappedItems, wishlist, drawerOpen, openDrawer, closeDrawer,
    addItem, removeItem, updateQty, clearCart, toggleWishlist, totals, cartExpiresAt, promoCode, setPromoCode,
    fixWholesaleQuantities,
    isInWishlist: (/** @type {string} */ id) => wishlist.includes(id),
  }), [mappedItems, wishlist, drawerOpen, openDrawer, closeDrawer, addItem, removeItem, updateQty, clearCart, toggleWishlist, totals, cartExpiresAt, promoCode, setPromoCode, fixWholesaleQuantities]);

  return <CartContext.Provider value={value}>{children}</CartContext.Provider>;
}

export function useCart() {
  const ctx = useContext(CartContext);
  if (!ctx) throw new Error("useCart must be used within CartProvider");
  return ctx;
}
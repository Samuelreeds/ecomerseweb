// @ts-nocheck
import React from "react";
import { Link } from "react-router-dom";
import { X, Plus, Minus, ArrowRight } from "lucide-react";
import { useCart } from "@/lib/cart-context";
import { useLocalization } from "@/lib/localization-context";
import { Image } from "@/components/ui/image";
import { formatVariantLabel } from "@/lib/product-pricing";
import WholesaleCartNote from "@/components/store/WholesaleCartNote";
import { useCartQuote } from "@/lib/cart-quote";
import { LinePrice, PromoLines, FreeShippingHint } from "@/components/store/CartPromotions";

export default function CartDrawer() {
  const { items, drawerOpen, closeDrawer, removeItem, updateQty, totals } = useCart();
  const { formatPrice, t } = useLocalization(); // <-- Hooked in
  // Server prices (sales, deals, gift, free shipping); falls back to the cart's own totals
  const { quote, lineByRef } = useCartQuote();

  return (
    <div className={`fixed inset-0 z-[80] ${drawerOpen ? "" : "pointer-events-none"}`}>
      {/* backdrop */}
      <div
        className={`absolute inset-0 bg-black/40 transition-opacity duration-500 ${drawerOpen ? "opacity-100" : "opacity-0"}`}
        onClick={closeDrawer}
      />
      {/* panel */}
      <aside
        className={`absolute right-0 top-0 bottom-0 w-full max-w-md bg-background flex flex-col transition-transform duration-500 cubic-bezier(0.16,1,0.3,1) ${drawerOpen ? "translate-x-0" : "translate-x-full"}`}
        style={{ transitionTimingFunction: "cubic-bezier(0.16,1,0.3,1)" }}
      >
        <div className="flex items-center justify-between px-6 h-16 border-b hairline">
          <span className="font-display text-sm tracking-[-0.04em] uppercase">{t("Your Bag", "កាបូបរបស់អ្នក", "cart.your_bag")} ({totals.itemCount})</span>
          <button onClick={closeDrawer} aria-label={t("Close cart", "បិទកាបូប", "cart.close")}><X size={18} strokeWidth={1.5} /></button>
        </div>

        {items.length === 0 ? (
          <div className="flex-1 flex flex-col items-center justify-center px-6 text-center gap-6">
            <p className="font-display text-2xl tracking-[-0.04em]">{t("Your bag is empty.", "កាបូបរបស់អ្នកទទេរ។", "cart.your_bag_is_empty")}</p>
            <p className="text-muted-foreground text-sm">{t("Add products to start your order.", "បន្ថែមផលិតផល ដើម្បីចាប់ផ្តើមការបញ្ជាទិញរបស់អ្នក។", "cart.add_products_to_start_your_order")}</p>
            <Link to="/shop" onClick={closeDrawer} className="label-mono border-b border-foreground pb-1 hover:opacity-60 transition-opacity">
              {t("Explore the Collection", "ស្វែងរកផលិតផល", "cart.explore_the_collection")}
            </Link>
          </div>
        ) : (
          <>
            <div className="flex-1 overflow-y-auto px-6">
              {items.map((item) => {
                const isMaxStockReached = item.max_stock != null && item.quantity >= item.max_stock;

                return (
                  <div key={item.key} className="flex gap-4 py-5 border-b hairline">
                    <div className="w-20 h-24 bg-muted shrink-0 overflow-hidden">
                      {item.image && <Image src={item.image} alt={item.name} className="w-full h-full" fittingType="fill" />}
                    </div>
                    <div className="flex-1 flex flex-col">
                      <div className="flex justify-between gap-2">
                        {/* Note: The cart currently stores the English name when added. To be perfectly bilingual, we would update the addItem function to store the DB object, but we will translate what we can here. */}
                        <h3 className="text-sm font-medium leading-snug">{item.name}</h3>
                        <button onClick={() => removeItem(item.key)} className="text-muted-foreground hover:text-foreground shrink-0" aria-label={t("Remove", "ដកចេញ", "cart.remove")}>
                          <X size={14} strokeWidth={1.5} />
                        </button>
                      </div>
                      {formatVariantLabel(item) && (
                        <p className="label-mono text-muted-foreground mt-1">
                          {formatVariantLabel(item)}
                        </p>
                      )}
                      
                      {isMaxStockReached && (
                        <p className="text-[10px] text-amber-600 font-medium mt-1">{t("Maximum stock reached", "ស្តុកអតិបរមាត្រូវបានឈានដល់", "cart.maximum_stock_reached")}</p>
                      )}

                      <div className="mt-auto flex items-center justify-between pt-3">
                        <div className="flex items-center border hairline">
                          <button onClick={() => updateQty(item.key, item.quantity - 1)} className="w-10 h-10 flex items-center justify-center hover:bg-muted" aria-label={t("Decrease", "បន្ថយ", "cart.decrease")}><Minus size={12} /></button>
                          <span className="px-3 font-mono text-xs">{item.quantity}</span>
                          <button
                            onClick={() => updateQty(item.key, item.quantity + 1)}
                            disabled={isMaxStockReached}
                            className="w-10 h-10 flex items-center justify-center hover:bg-muted disabled:opacity-30 disabled:cursor-not-allowed"
                            aria-label={t("Increase", "បង្កើន", "cart.increase")}
                          >
                            <Plus size={12} />
                          </button>
                        </div>
                        <LinePrice line={lineByRef[item.key]} fallback={(item.active_price ?? item.price) * item.quantity} />
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>

            <div className="border-t hairline px-6 py-5 space-y-3">
              <WholesaleCartNote wholesale={totals.wholesale} terms={quote?.payment_terms} />
              <div className="flex justify-between label-mono text-muted-foreground">
                <span>{t("Subtotal", "សរុបរង", "cart.subtotal")}</span><span className="font-mono text-foreground">{formatPrice(quote ? Number(quote.subtotal) : totals.subtotal)}</span>
              </div>
              <PromoLines quote={quote} />
              {quote?.free_shipping && (
                <div className="flex justify-between label-mono text-emerald-700">
                  <span>{t("Shipping", "ការដឹកជញ្ជូន", "cart.shipping")}</span><span className="font-mono">{t("Free", "ឥតគិតថ្លៃ", "promo.free")}</span>
                </div>
              )}
              {Number(quote?.discount_total) > 0 && (
                <div className="flex justify-between label-mono">
                  <span>{t("Total before shipping", "សរុបមុនថ្លៃដឹកជញ្ជូន", "cart.total_before_shipping")}</span>
                  <span className="font-mono">{formatPrice(Number(quote.subtotal) - Number(quote.discount_total))}</span>
                </div>
              )}
              <FreeShippingHint quote={quote} />
              <p className="label-mono text-muted-foreground text-[10px]">
                {quote?.free_shipping
                  ? t("Tax calculated at checkout", "ពន្ធនឹងត្រូវគណនានៅពេលទូទាត់", "cart.tax_calculated_at_checkout")
                  : t("Shipping & tax calculated at checkout", "ថ្លៃដឹកជញ្ជូន និងពន្ធនឹងត្រូវគណនានៅពេលទូទាត់", "cart.shipping_and_tax_calculated_at_checkout")}
              </p>
              <Link
                to="/checkout"
                onClick={closeDrawer}
                className="w-full mt-2 bg-foreground text-background flex items-center justify-center gap-2 py-4 label-mono hover:bg-foreground/85 transition-colors"
              >
                {t("Proceed to Checkout", "បន្តទៅការទូទាត់", "cart.proceed_to_checkout")} <ArrowRight size={14} />
              </Link>
            </div>
          </>
        )}
      </aside>
    </div>
  );
}
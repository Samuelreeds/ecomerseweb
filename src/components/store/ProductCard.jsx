// @ts-nocheck
import React, { useState } from "react";
import { Link } from "react-router-dom";
import { Heart, Plus } from "lucide-react";
import { useCart } from "@/lib/cart-context";
import { useLocalization } from "@/lib/localization-context";
import { Image } from "@/components/ui/image";
import { formatVariantLabel } from "@/lib/product-pricing";
import { useSalePricing } from "@/lib/promotions";

export default function ProductCard({ product, index = 0 }) {
  const { addItem, toggleWishlist, isInWishlist } = useCart();
  const { formatPrice, t } = useLocalization(); // <-- Hook into our global localization
  
  const [hovered, setHovered] = useState(false);
  const liked = isInWishlist(product.id);

  // Shop price, its own sale price and any live campaign sale (lib/promotions.js)
  const pricing = useSalePricing();
  const view = pricing.card(product);
  const hasDiscount = view.discount_price != null && view.discount_price < view.price;
  const discountPct = hasDiscount ? Math.round((1 - view.discount_price / view.price) * 100) : 0;
  const secondary = product.images?.[1] || product.images?.[0];
  const lowStock = product.stock > 0 && product.stock <= 5;
  const soldOut = product.stock <= 0;

  // Variants come from the shared mapper (lib/product-pricing). Without them, no quick-add.
  const variants = Array.isArray(product.variants) ? product.variants : [];
  const singleVariant = variants.length === 1 ? variants[0] : null;
  const quickAddMode = soldOut
    ? null
    : singleVariant
      ? (singleVariant.available > 0 ? "single" : null)
      : (variants.length > 1 ? "choose" : null);

  return (
    <Link
      to={`/product/${product.id}`}
      className="group block"
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => setHovered(false)}
    >
      <div className="relative overflow-hidden bg-muted aspect-[4/5]">
        <Image
          src={product.images?.[0]}
          alt={product.name}
          className={`w-full h-full transition-opacity duration-700 ${hovered && secondary ? "opacity-0" : "opacity-100"}`}
          fittingType="fill"
        />
        {secondary && (
          <Image
            src={secondary}
            alt={product.name}
            className={`absolute inset-0 w-full h-full transition-opacity duration-700 ${hovered ? "opacity-100" : "opacity-0"}`}
            fittingType="fill"
          />
        )}

        {/* translated badges */}
        <div className="absolute top-3 left-3 flex flex-col gap-1.5">
          {product.is_new && <span className="label-mono bg-background/90 px-2 py-1">{t("New", "ថ្មី", "product_card.new")}</span>}
          {hasDiscount && <span className="label-mono bg-foreground text-background px-2 py-1">−{discountPct}%</span>}
          {soldOut && <span className="label-mono bg-foreground text-background px-2 py-1">{t("Sold Out", "អស់ពីស្តុក", "product_card.sold_out")}</span>}
          {lowStock && !soldOut && <span className="label-mono bg-background/90 px-2 py-1">{t("Low Stock", "ស្តុកជិតអស់", "product_card.low_stock")}</span>}
        </div>

        <button
          onClick={(e) => { e.preventDefault(); toggleWishlist(product.id); }}
          aria-label={t("Toggle wishlist", "បន្ថែម/ដកចេញពីបញ្ជីប្រាថ្នា", "product_card.toggle_wishlist")}
          className="absolute top-3 right-3 w-8 h-8 flex items-center justify-center bg-background/90 hover:bg-background transition-colors"
        >
          <Heart size={14} strokeWidth={1.5} fill={liked ? "currentColor" : "none"} className={liked ? "text-foreground" : ""} />
        </button>

        {/* Quick-add drawer (variant-aware):
            - exactly one in-stock variant → add that variant directly
            - several variants → the card links to the product page to choose an option */}
        {quickAddMode && (
          <div
            className={`absolute bottom-0 left-0 right-0 bg-background/95 backdrop-blur transition-transform duration-500 ${hovered ? "translate-y-0" : "translate-y-full"}`}
            style={{ transitionTimingFunction: "cubic-bezier(0.16,1,0.3,1)" }}
          >
            <div className="p-3">
              {quickAddMode === "single" ? (
                <button
                  onClick={(e) => {
                    e.preventDefault();
                    addItem(product, {
                      variant_id: singleVariant.id,
                      sku: singleVariant.sku,
                      size: singleVariant.size || "Default",
                      scent: singleVariant.scent || "Default",
                      price: pricing.variant(product, singleVariant).final,
                      quantity: 1,
                      max_stock: singleVariant.available,
                    });
                  }}
                  className="w-full flex items-center justify-between gap-2 px-2.5 py-2 border hairline label-mono text-[10px] hover:bg-foreground hover:text-background transition-colors"
                >
                  <span className="truncate">{t("Quick Add", "បន្ថែមរហ័ស", "product_card.quick_add")}{formatVariantLabel(singleVariant) ? ` — ${formatVariantLabel(singleVariant)}` : ""}</span>
                  <Plus size={12} strokeWidth={1.5} className="shrink-0" />
                </button>
              ) : (
                <div className="flex items-center justify-between gap-2">
                  <span className="label-mono text-muted-foreground">{t("Choose Option", "ជ្រើសរើសជម្រើស", "product_card.choose_option")}</span>
                  <Plus size={12} strokeWidth={1.5} />
                </div>
              )}
            </div>
          </div>
        )}
      </div>

      <div className="pt-3 flex items-start justify-between gap-2">
        <div className="min-w-0">
          {/* Translates Product Name using name_khmer from DB */}
          <h3 className="text-sm font-medium truncate">{t(product.name, product.name_khmer)}</h3>
          {product.material && <p className="label-mono text-muted-foreground mt-0.5 truncate">{product.material}</p>}
        </div>
        <div className="text-right shrink-0">
          {/* Automatically formats price into USD or KHR */}
          {hasDiscount ? (
            <>
              <span className="font-mono text-sm line-through text-muted-foreground mr-1.5">{formatPrice(view.price)}</span>
              <span className="font-mono text-sm">{formatPrice(view.discount_price)}</span>
            </>
          ) : (
            <span className="font-mono text-sm">{formatPrice(view.price)}</span>
          )}
        </div>
      </div>
    </Link>
  );
}
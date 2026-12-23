import React, { useEffect, useState } from "react";
import { useSEO } from "@/hooks/useSEO";
import { Link } from "react-router-dom";
import { Heart } from "lucide-react";
import { supabase } from "@/lib/supabase";
import { useCart } from "@/lib/cart-context";
import { useAuth } from "@/lib/AuthContext";
import { useLocalization } from "@/lib/localization-context";
import { PRODUCT_WITH_VARIANTS_SELECT, enrichProducts } from "@/lib/product-pricing";
import ProductCard from "@/components/store/ProductCard";
import Reveal from "@/components/store/Reveal";
import Spinner from "@/components/store/Spinner";

export default function Wishlist() {
  const { wishlist } = /** @type {any} */ (useCart());
  const { user } = /** @type {any} */ (useAuth());
  const { t } = /** @type {any} */ (useLocalization());
  useSEO({ title: t("Wishlist", "បញ្ជីប្រាថ្នា", "wishlist.seo_title") });
  const [products, setProducts] = useState(/** @type {any[]} */ ([]));
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    (async () => {
      if (!wishlist || wishlist.length === 0) { 
        setProducts([]); 
        setLoading(false); 
        return; 
      }
      
      try {
        const { data, error } = await supabase
          .from('products')
          .select(PRODUCT_WITH_VARIANTS_SELECT)
          .in('id', wishlist);

        if (error) throw error;
        // Archived products are no longer sold; hide them from the wishlist.
        const visible = (data || []).filter((/** @type {any} */ p) => p.status !== 'archived');
        setProducts(await enrichProducts(visible, user));
      } catch (e) { 
        console.error("Error fetching wishlist:", e); 
      }
      setLoading(false);
    })();
  }, [wishlist, user]);

  return (
    <div className="bg-background">
      <div className="border-b hairline">
        <div className="max-w-[1400px] mx-auto px-4 md:px-8 py-10 md:py-14">
          <p className="label-mono text-muted-foreground mb-3">— {t("Saved", "បានរក្សាទុក", "wishlist.saved")}</p>
          <h1 className="font-display text-5xl md:text-7xl tracking-[-0.05em]">{t("Wishlist.", "បញ្ជីប្រាថ្នា។", "wishlist.wishlist")}</h1>
          <p className="text-muted-foreground mt-3 text-sm">{(products.length === 1
            ? t("1 product saved", "បានរក្សាទុកផលិតផល 1", "wishlist.count_one")
            : t("{count} products saved", "បានរក្សាទុកផលិតផល {count}", "wishlist.count_many", { count: products.length }))}</p>
        </div>
      </div>

      <div className="max-w-[1400px] mx-auto px-4 md:px-8 py-12">
        {loading ? (
          <Spinner className="mx-auto" />
        ) : products.length === 0 ? (
          <div className="py-24 text-center flex flex-col items-center gap-4">
            <Heart size={32} strokeWidth={1} className="text-muted-foreground" />
            <p className="font-display text-3xl tracking-[-0.04em]">{t("No saved products.", "មិនទាន់មានផលិតផលដែលបានរក្សាទុកទេ។", "wishlist.no_saved_products")}</p>
            <p className="text-muted-foreground text-sm">{t("Tap the heart on any product to save it here.", "ចុចរូបបេះដូងលើផលិតផលណាមួយ ដើម្បីរក្សាទុកនៅទីនេះ។", "wishlist.tap_the_heart_on_any_product")}</p>
            <Link to="/shop" className="label-mono border-b border-foreground pb-1 mt-2">{t("Explore the Collection", "ស្វែងរកផលិតផល", "wishlist.explore_the_collection")}</Link>
          </div>
        ) : (
          <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-x-5 gap-y-10">
            {products.map((/** @type {any} */ p, /** @type {number} */ i) => (
              <Reveal key={p.id} delay={(i % 4) * 60}>
                <ProductCard product={p} index={i} />
              </Reveal>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
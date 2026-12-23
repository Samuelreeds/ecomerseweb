// @ts-nocheck
// The server's price for the cart (release 11, price_cart): sale prices, deals, the promo code,
// free gift, shipping and tax, computed exactly as checkout will charge. Null until release 11
// runs (or while the cart is empty); callers then fall back to the cart's own totals.
import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { supabase } from "@/lib/supabase";
import { useAuth } from "@/lib/AuthContext";
import { useCart } from "@/lib/cart-context";

/** What the server needs per cart line (also what checkout sends). */
export function cartPayload(items) {
  return items.map((i) => {
    const productId = i.product_id
      || (typeof i.id === "string" && i.id.includes("-") && i.id.length > 36 ? i.id.substring(0, 36) : i.id);
    return {
      ref: i.key,
      variant_id: i.variant_id || null,
      product_id: productId,
      quantity: i.quantity,
      selected_size: i.size || null,
      selected_color: i.color || null,
    };
  });
}

/** @param {string | null} [province] shipping is only priced once a province is chosen */
export function useCartQuote(province = null) {
  const { items, promoCode } = useCart();
  const { user } = useAuth();
  const payload = cartPayload(items);
  const query = useQuery({
    queryKey: ["cart-quote", JSON.stringify(payload), province || null, promoCode || null, user?.id || null],
    enabled: items.length > 0,
    queryFn: async () => {
      const { data, error } = await supabase.rpc("price_cart", {
        p_items: payload, p_province: province || null, p_code: promoCode || null,
      });
      if (error) return null; // older database or a cart problem: show the cart's own totals
      return data;
    },
    placeholderData: keepPreviousData,
    staleTime: 30 * 1000,
    retry: false,
  });
  const quote = items.length > 0 ? query.data || null : null;
  const lineByRef = {};
  (quote?.lines || []).forEach((l) => { if (l.ref) lineByRef[l.ref] = l; });
  return { quote, lineByRef, isFetching: query.isFetching };
}

/** Customer-facing message for the promo code's status. */
export function codeMessage(info, t, formatPrice) {
  if (!info) return null;
  const code = info.code;
  switch (info.status) {
    case "applied": return { ok: true, text: t("Code {code} applied.", "បានប្រើកូដ {code}។", "promo.code_applied", { code }) };
    case "invalid": return { text: t("This code doesn't exist. Check the spelling.", "កូដនេះមិនមានទេ។ សូមពិនិត្យអក្ខរាវិរុទ្ធ។", "promo.code_invalid") };
    case "expired": return { text: t("This code has ended.", "កូដនេះបានផុតកំណត់។", "promo.code_expired") };
    case "not_started": return { text: t("This code isn't active yet.", "កូដនេះមិនទាន់ដំណើរការនៅឡើយទេ។", "promo.code_not_started") };
    case "min_spend": return { text: t("Spend {amount} or more to use this code.", "ចំណាយ {amount} ឬច្រើនជាងនេះ ដើម្បីប្រើកូដនេះ។", "promo.code_min_spend", { amount: formatPrice(Number(info.min_spend) || 0) }) };
    case "min_qty": return { text: t("Add at least {count} qualifying items to use this code.", "បន្ថែមទំនិញដែលមានសិទ្ធិយ៉ាងតិច {count} ដើម្បីប្រើកូដនេះ។", "promo.code_min_qty", { count: info.min_qty || 0 }) };
    case "sign_in": return { text: t("Sign in to use this code.", "សូមចូលគណនី ដើម្បីប្រើកូដនេះ។", "promo.code_sign_in") };
    case "first_order": return { text: t("This code is for your first order only.", "កូដនេះសម្រាប់តែការបញ្ជាទិញលើកដំបូងប៉ុណ្ណោះ។", "promo.code_first_order") };
    case "already_used": return { text: t("You have already used this code.", "អ្នកបានប្រើកូដនេះរួចហើយ។", "promo.code_already_used") };
    case "used_up": return { text: t("This code has been fully redeemed.", "កូដនេះត្រូវបានប្រើអស់ហើយ។", "promo.code_used_up") };
    case "not_better": return { text: t("A better offer is already applied to your order.", "ការផ្តល់ជូនដែលល្អជាងនេះ ត្រូវបានអនុវត្តលើការបញ្ជាទិញរបស់អ្នករួចហើយ។", "promo.code_not_better") };
    case "wholesale": return { text: t("Promo codes don't apply to wholesale prices.", "កូដប្រូម៉ូសិនមិនអនុវត្តចំពោះតម្លៃលក់ដុំទេ។", "promo.code_wholesale") };
    case "gift_unavailable": return { text: t("The gift for this code is out of stock.", "កាដូសម្រាប់កូដនេះអស់ពីស្តុកហើយ។", "promo.code_gift_unavailable") };
    case "zone": return { text: t("This code doesn't apply to your delivery area.", "កូដនេះមិនអនុវត្តចំពោះតំបន់ដឹកជញ្ជូនរបស់អ្នកទេ។", "promo.code_zone") };
    case "choose_province": return { text: t("Choose your province to use this code.", "សូមជ្រើសរើសខេត្តរបស់អ្នក ដើម្បីប្រើកូដនេះ។", "promo.code_choose_province") };
    default: return { text: t("This code doesn't apply to the items in your bag.", "កូដនេះមិនអនុវត្តចំពោះទំនិញក្នុងកាបូបរបស់អ្នកទេ។", "promo.code_not_applicable") };
  }
}

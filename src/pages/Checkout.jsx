// @ts-nocheck
import React, { useState, useEffect, useRef } from "react";
import { useSEO } from "@/hooks/useSEO";
import { Link, useNavigate } from "react-router-dom";
import { Check, ChevronDown, Lock, ArrowRight, Smartphone, Clock, UploadCloud, X, QrCode } from "lucide-react";
import { useCart } from "@/lib/cart-context";
import { useAuth } from "@/lib/AuthContext";
import { useLocalization } from "@/lib/localization-context";
import { supabase } from "@/lib/supabase";
import { Image as BaseImage } from "@/components/ui/image";
import { trackEvent, getSalesChannel } from "@/lib/analytics";
import { captureError } from "@/lib/error-monitor";
import { useStoreSettings, checkoutRules } from "@/hooks/useStoreSettings";
import WholesaleCartNote from "@/components/store/WholesaleCartNote";
import { CAMBODIA_PROVINCES } from "@/lib/cambodia";
import { useCartQuote, cartPayload } from "@/lib/cart-quote";
import { LinePrice, PromoLines, FreeShippingHint, PromoCodeField } from "@/components/store/CartPromotions";
import { toast } from "@/components/ui/use-toast";
import { termsSentence } from "@/lib/order-payment";

/** @type {any} */
const Image = BaseImage;



export default function Checkout() {
  const { items, totals, clearCart, cartExpiresAt, promoCode } = /** @type {any} */ (useCart());
  const { user } = /** @type {any} */ (useAuth());
  const { formatPrice, t, setting } = useLocalization();
  useSEO({ title: t("Checkout", "ការទូទាត់ប្រាក់", "checkout.seo_title") });
  // Merchant KHQR image, set in the admin portal (Checkout → Merchant KHQR image).
  // Empty until the real merchant KHQR is uploaded: never a demo or placeholder QR, customers scan and pay it.
  const MERCHANT_KHQR_IMAGE_URL = setting("checkout.khqr_image") || null;
  const navigate = useNavigate();
  
  const [form, setForm] = useState({
    name: "", phone: "",
    address: "", province: "",
    transactionImage: /** @type {File | null} */ (null),
  });
  
  const [placing, setPlacing] = useState(false);
  const [uploading, setUploading] = useState(false);
  // { ref, terms, balance } once the order is placed; terms = the order's wholesale payment terms or null
  const [done, setDone] = useState(/** @type {any} */ (null));
  const [createdOrder, setCreatedOrder] = useState(/** @type {any} */ (null));
  
  const [showAuthModal, setShowAuthModal] = useState(false);
  const [showCartExpiredModal, setShowCartExpiredModal] = useState(false);
  const [showProvinceDropdown, setShowProvinceDropdown] = useState(false);
  const [showQRPopup, setShowQRPopup] = useState(false);
  const submittingRef = useRef(false);

  // Close the payment popup with Escape (keeps the created order and selected receipt).
  useEffect(() => {
    if (!showQRPopup) return;
    const onKey = (/** @type {KeyboardEvent} */ e) => {
      if (e.key === "Escape" && !uploading) setShowQRPopup(false);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [showQRPopup, uploading]);

  // Shipping, tax and the Telegram rule; refetched on every visit so the amounts are current
  const { settings } = useStoreSettings({ fresh: true });
  const rules = checkoutRules(settings);

  useEffect(() => {
    // --- ANALYTICS: BEGIN CHECKOUT ---
    if (items.length > 0 && !done) {
      trackEvent('begin_checkout', { value: totals.subtotal });
    }
  }, []);

  useEffect(() => {
    if (user) {
      setForm(f => ({
        ...f,
        name: user.full_name || f.name,
        phone: user.phone || f.phone
      }));
    }
  }, [user]);

  const set = (/** @type {string} */ k, /** @type {any} */ v) => setForm((f) => ({ ...f, [k]: v }));

  const validDelivery = !!(form.name && form.phone && form.address && form.province);
  const validPayment = !!form.transactionImage;

  // The server's price for this cart (release 11): campaigns, promo code, gift, shipping and tax.
  // Shipping is priced once a listed province is chosen. Without it (older database) the cart's own totals are used.
  const quoteProvince = CAMBODIA_PROVINCES.includes(form.province) ? form.province : null;
  const { quote, lineByRef } = useCartQuote(quoteProvince);

  const fallbackShippingFee = form.province 
    ? (form.province.trim().toLowerCase() === "phnom penh" 
        ? rules.shippingPP 
        : rules.shippingProvince) 
    : 0; 
  const activeShippingFee = quote
    ? (quote.shipping_fee != null ? Number(quote.shipping_fee) : (quote.free_shipping ? 0 : fallbackShippingFee))
    : fallbackShippingFee;
  
  const activeTaxAmount = quote
    ? Number(quote.tax) || 0
    : rules.enableTax ? (totals.subtotal * (rules.taxRate / 100)) : 0;

  const activeSubtotal = quote ? Number(quote.subtotal) : totals.subtotal;
  const activeTotal = quote
    ? Number(quote.grand_total) + (quote.shipping_fee == null ? activeShippingFee : 0)
    : totals.subtotal + activeShippingFee + activeTaxAmount;

  // Wholesale payment terms (release 12): the server says when a tier's deposit / credit days
  // apply. The customer pays the deposit now (or nothing, for credit only) and the balance later.
  const quoteTerms = quote?.payment_terms || null;
  const termsDeposit = quoteTerms ? Math.round(activeTotal * (Number(quoteTerms.deposit_pct) || 0) * 100) / 100 : null;
  const dueNow = quoteTerms ? termsDeposit : activeTotal;
  const orderDueNow = createdOrder ? createdOrder.dueNow : dueNow;

  const handleCartExpiredAcknowledge = () => {
    setShowCartExpiredModal(false); 
    clearCart(); 
    navigate("/shop"); 
  };

  const handlePlaceOrderClick = async () => {
    // An order already exists for this checkout: reopen its payment step instead of creating another.
    if (createdOrder) {
      setShowQRPopup(true);
      return;
    }
    // Guard against repeated clicks before the `placing` state re-renders the button.
    if (submittingRef.current) return;

    if (cartExpiresAt && Date.now() > parseInt(cartExpiresAt, 10)) {
      setShowCartExpiredModal(true); return; 
    }
    
    const isTelegramConnected = user?.app_metadata?.providers?.includes('telegram') || 
                                user?.user_metadata?.telegram_id || 
                                user?.email?.includes('telegram');

    if (rules.requireTelegram && (!user || !isTelegramConnected)) {
      setShowAuthModal(true); 
      return;
    }

    submittingRef.current = true;
    setPlacing(true);
    try {
      const finalUserId = (user && user.id) ? user.id : null;

      const mappedItems = cartPayload(items);
      const orderArgs = {
        p_user_id: finalUserId,
        p_name: form.name,
        p_phone: form.phone,
        p_address: form.address,
        p_province: form.province,
        p_items: mappedItems,
        p_sales_channel: getSalesChannel() // Pass dynamically captured attribution channel
      };

      // v3 (release 11) applies campaigns and the promo code; v2 is the same without them.
      // Both return a one-time guest token (guests only), needed to attach the receipt.
      let { data: created, error: rpcError } = await supabase.rpc('create_checkout_order_v3', { ...orderArgs, p_code: promoCode || null });
      if (rpcError?.code === 'PGRST202') {
        ({ data: created, error: rpcError } = await supabase.rpc('create_checkout_order_v2', orderArgs));
      }

      if (rpcError) {
        throw new Error(rpcError.message);
      }

      if (promoCode && created.code_applied === false) {
        toast({
          title: t("Your promo code was not applied", "កូដប្រូម៉ូសិនរបស់អ្នកមិនត្រូវបានអនុវត្តទេ", "checkout.code_not_applied"),
          description: t("The order total below is what you pay.", "សរុបការបញ្ជាទិញខាងក្រោម គឺជាចំនួនដែលអ្នកត្រូវបង់។", "checkout.code_not_applied_note"),
        });
      }

      // Pay exactly what the server charged (release 10 returns grand_total; older databases do not).
      // Wholesale terms (release 12): amount_due_now is the deposit, or 0 for credit only.
      // The guest token stays in memory only; it is never stored in the browser.
      const serverTotal = created.grand_total != null ? Number(created.grand_total) : null;
      const total = serverTotal ?? activeTotal;
      const terms = created.payment_terms || null;
      const orderDue = created.amount_due_now != null ? Number(created.amount_due_now) : total;
      setCreatedOrder({ id: created.id, guestToken: created.guest_token ?? null, total, dueNow: orderDue, terms });

      if (terms && orderDue <= 0) {
        // Credit terms: nothing to transfer now, the order goes straight to the team
        trackEvent('purchase', { order_id: created.id, value: total, metadata: { items: items.length } });
        clearCart();
        setDone({ ref: `MA-${created.id.slice(-8).toUpperCase()}`, terms, balance: total });
      } else {
        setShowQRPopup(true);
      }
    } catch (/** @type {any} */ e) {
      console.error("Order Creation Error:", e);
      
      // --- INJECT ERROR MONITORING (RPC) ---
      const finalUserId = (user && user.id) ? user.id : null;
      captureError(e, { 
        type: 'checkout_rpc', 
        severity: 'critical', 
        user_id: finalUserId,
        cart_items_count: items.length 
      });
      // -------------------------------------

      if (e.message?.includes('orders_user_id_fkey')) {
        await supabase.auth.signOut();
        alert(t("Your session is invalid. You have been signed out.", "វគ្គរបស់អ្នកមិនត្រឹមត្រូវ។", "checkout.your_session_is_invalid_you_have"));
        window.location.reload();
        return;
      }
      alert(e.message || t("Order could not be initialized.", "មិនអាចចាប់ផ្តើមការបញ្ជាទិញទេ។", "checkout.order_could_not_be_initialized"));
    }
    submittingRef.current = false;
    setPlacing(false);
  };

  const submitPaymentReceipt = async () => {
    if (!createdOrder || !form.transactionImage) return;
    setUploading(true);
    
    try {
      // Receipts are private: logged-in customers upload under their user id,
      // guests under guest/<order id>. Only staff can view them.
      const fileExt = (form.transactionImage.name.split('.').pop() || '').replace(/[^a-z0-9]/gi, '').slice(0, 10).toLowerCase() || 'jpg';
      const fileName = `${Date.now()}_${Math.random().toString(36).substring(2)}.${fileExt}`;
      const filePath = (user && user.id) ? `${user.id}/${fileName}` : `guest/${createdOrder.id}/${fileName}`;

      const { error: uploadError } = await supabase.storage.from('receipts').upload(filePath, form.transactionImage);
      if (uploadError) throw new Error("Failed to upload receipt image.");

      const { error: updateError } = await supabase.rpc('submit_order_receipt', {
        p_order_id: createdOrder.id,
        p_receipt_path: filePath,
        p_guest_token: createdOrder.guestToken ?? null
      });

      if (updateError) throw updateError;
      
      // --- ANALYTICS: PURCHASE CONVERSION ---
      trackEvent('purchase', {
        order_id: createdOrder.id,
        value: createdOrder.total ?? activeTotal,
        metadata: { items: items.length }
      });

      setShowQRPopup(false);
      clearCart();
      setDone({
        ref: `MA-${createdOrder.id.slice(-8).toUpperCase()}`,
        terms: createdOrder.terms,
        balance: createdOrder.terms ? Math.round((createdOrder.total - createdOrder.dueNow) * 100) / 100 : 0,
      });
    } catch (/** @type {any} */ e) {
      console.error("Payment Submission Error:", e);
      
      // --- INJECT ERROR MONITORING (STORAGE) ---
      const finalUserId = (user && user.id) ? user.id : 'guest';
      captureError(e, { 
        type: 'receipt_upload', 
        severity: 'critical', 
        user_id: finalUserId,
        order_id: createdOrder?.id
      });
      // -----------------------------------------

      alert(e.message || t("Payment could not be submitted.", "មិនអាចបញ្ជូនការបង់ប្រាក់បានទេ។", "checkout.payment_could_not_be_submitted"));
    }
    setUploading(false);
  };

  if (done) {
    // What happens next: a receipt to verify (full payment or deposit), or nothing paid yet (credit terms)
    const credit = !!done.terms && !(Number(done.terms.deposit_amount) > 0);
    const days = Number(done.terms?.credit_days) || 0;
    const balanceText = !done.terms ? null : days > 0
      ? t("The balance of {amount} is due within {days} days of delivery. You can pay it from My Orders.", "ប្រាក់នៅសល់ {amount} ត្រូវបង់ក្នុងរយៈពេល {days} ថ្ងៃបន្ទាប់ពីដឹកដល់។ អ្នកអាចបង់វាពី ការបញ្ជាទិញរបស់ខ្ញុំ។", "checkout.balance_due_days", { amount: formatPrice(done.balance), days })
      : t("The balance of {amount} is due on delivery. You can pay it from My Orders.", "ប្រាក់នៅសល់ {amount} ត្រូវបង់នៅពេលដឹកដល់។ អ្នកអាចបង់វាពី ការបញ្ជាទិញរបស់ខ្ញុំ។", "checkout.balance_due_on_delivery", { amount: formatPrice(done.balance) });
    const nextTitle = credit
      ? t("Nothing to Pay Now", "មិនចាំបាច់បង់ឥឡូវនេះទេ", "checkout.nothing_to_pay_now")
      : done.terms
        ? t("Deposit Verification Pending", "រង់ចាំការផ្ទៀងផ្ទាត់ប្រាក់កក់", "checkout.deposit_verification_pending")
        : t("Payment Verification Pending", "រង់ចាំការផ្ទៀងផ្ទាត់ការបង់ប្រាក់", "checkout.payment_verification_pending");
    const nextText = credit
      ? t("We will prepare your order now.", "យើងនឹងរៀបចំការបញ្ជាទិញរបស់អ្នកឥឡូវនេះ។", "checkout.credit_order_placed")
      : done.terms
        ? t("Our team will verify your deposit transfer before packing your order.", "ក្រុមការងាររបស់យើងនឹងផ្ទៀងផ្ទាត់ការផ្ទេរប្រាក់កក់របស់អ្នក មុនពេលវេចខ្ចប់ការបញ្ជាទិញរបស់អ្នក។", "checkout.deposit_will_be_verified")
        : t("Our team will verify your KHQR transfer shortly before processing your delivery. You will receive an update once confirmed.", "ក្រុមការងាររបស់យើងនឹងផ្ទៀងផ្ទាត់ការផ្ទេរប្រាក់ KHQR របស់អ្នកក្នុងពេលឆាប់ៗ មុនពេលដំណើរការការដឹកជញ្ជូនរបស់អ្នក។", "checkout.our_team_will_verify_your_khqr");
    return (
      <div className="min-h-[80vh] flex flex-col items-center justify-center px-4 py-12 bg-background">
        <div className="max-w-md w-full border hairline p-8 md:p-12 text-center relative overflow-hidden bg-white shadow-sm">
          <div className="absolute top-0 left-0 w-full h-1 bg-foreground"></div>
          
          <div className="w-16 h-16 border hairline bg-background rounded-full flex items-center justify-center mx-auto mb-8 shadow-sm">
            <Check size={24} strokeWidth={1.5} className="text-foreground" />
          </div>
          
          <h1 className="font-display text-4xl tracking-tight mb-2">{t("Thank You.", "សូមអរគុណ។", "checkout.thank_you")}</h1>
          <p className="label-mono text-[10px] text-muted-foreground mb-8 tracking-widest uppercase">{t("Order Confirmed", "ការបញ្ជាទិញត្រូវបានបញ្ជាក់", "checkout.order_confirmed")}</p>
          
          <div className="py-6 border-y hairline mb-8 space-y-4">
            <p className="text-sm text-muted-foreground">{t("Your order reference is", "លេខកូដបញ្ជាទិញរបស់អ្នកគឺ", "checkout.your_order_reference_is")}</p>
            <p className="font-mono text-xl md:text-2xl text-foreground font-medium tracking-tight bg-muted/30 py-3 rounded-sm">{done.ref}</p>
          </div>

          <div className="bg-muted/10 border hairline p-5 mb-8 text-left relative overflow-hidden flex items-start gap-4">
            <div className={`absolute left-0 top-0 h-full w-1 ${credit ? "bg-emerald-500/80" : "bg-amber-500/80"}`}></div>
            {credit ? <Check className="text-emerald-600 mt-0.5 shrink-0" size={18} /> : <Clock className="text-amber-600 mt-0.5 shrink-0" size={18} />}
            <div>
              <p className="font-mono text-xs text-foreground uppercase font-semibold tracking-wider mb-1.5">{nextTitle}</p>
              <p className="text-[11px] text-muted-foreground font-mono leading-relaxed">{nextText}</p>
              {balanceText && <p className="text-[11px] text-foreground font-mono leading-relaxed mt-2">{balanceText}</p>}
            </div>
          </div>

          {done.terms && (
            <Link to="/account/orders" className="inline-flex items-center justify-center gap-2 w-full border hairline py-4 mb-3 label-mono transition-colors hover:bg-muted/50">
              {t("View My Orders", "មើលការបញ្ជាទិញរបស់ខ្ញុំ", "checkout.view_my_orders")}
            </Link>
          )}
          <Link to="/shop" className="inline-flex items-center justify-center gap-2 w-full bg-foreground text-background py-4 label-mono transition-opacity hover:opacity-90">
            {t("Continue Shopping", "បន្តការទិញទំនិញ", "checkout.continue_shopping")} <ArrowRight size={14} />
          </Link>
        </div>
      </div>
    );
  }

  if (items.length === 0 && !showQRPopup && !createdOrder) {
    return (
      <div className="min-h-[60vh] flex flex-col items-center justify-center px-6 text-center gap-4">
        <p className="font-display text-3xl tracking-[-0.04em]">{t("Your bag is empty.", "កាបូបរបស់អ្នកទទេរ។", "checkout.your_bag_is_empty")}</p>
        <Link to="/shop" className="label-mono border-b border-foreground pb-1">{t("Explore the Collection", "ស្វែងរកផលិតផល", "checkout.explore_the_collection")}</Link>
      </div>
    );
  }

  const inputCls = "w-full border hairline px-4 py-3 outline-none focus:border-foreground font-mono text-sm bg-background";
  const labelCls = "label-mono text-muted-foreground block mb-2";

  return (
    <div className="bg-background relative">
      <div className="border-b hairline">
        <div className="max-w-[1400px] mx-auto px-4 md:px-8 py-8">
          <h1 className="font-display text-4xl md:text-5xl tracking-[-0.04em]">{t("Checkout.", "ការទូទាត់ប្រាក់.", "checkout.checkout")}</h1>
        </div>
      </div>

      {/* grid-cols-1 (minmax(0,1fr)) stops the form from growing wider than a phone screen. */}
      <div className="max-w-[1400px] mx-auto px-4 md:px-8 py-10 grid grid-cols-1 lg:grid-cols-[minmax(0,1fr)_400px] gap-12">
        {/* Delivery Details Form */}
        <div>
          <div className="border hairline">
            <div className="w-full flex items-center gap-4 px-6 py-5 border-b hairline bg-muted/10">
              <span className="font-display text-lg tracking-[-0.04em] uppercase">{t("Delivery Details", "ព័ត៌មានលម្អិតអំពីការដឹកជញ្ជូន", "checkout.delivery_details")}</span>
            </div>
            
            <div className="p-6">
              <div className="grid sm:grid-cols-2 gap-4">
                <div>
                  <label htmlFor="checkout-name" className={labelCls}>{t("Full Name", "ឈ្មោះពេញ", "checkout.full_name")}</label>
                  <input id="checkout-name" autoComplete="name" className={inputCls} value={form.name} onChange={(e) => set("name", e.target.value)} />
                </div>
                <div>
                  <label htmlFor="checkout-phone" className={labelCls}>{t("Phone Number", "លេខទូរស័ព្ទ", "checkout.phone_number")}</label>
                  <input id="checkout-phone" autoComplete="tel" className={inputCls} type="tel" value={form.phone} onChange={(e) => set("phone", e.target.value)} />
                </div>
                <div className="sm:col-span-2">
                  <label htmlFor="checkout-address" className={labelCls}>{t("Full Address (Street, House No.)", "អាសយដ្ឋានពេញលេញ (ផ្លូវ, លេខផ្ទះ)", "checkout.full_address_street_house_no")}</label>
                  <input id="checkout-address" autoComplete="street-address" className={inputCls} value={form.address} onChange={(e) => set("address", e.target.value)} />
                </div>

                <div className="relative sm:col-span-2">
                  <label htmlFor="checkout-province" className={labelCls}>{t("Province", "ខេត្ត", "checkout.province")}</label>
                  <div className="relative flex items-center">
                    <input
                      id="checkout-province"
                      autoComplete="off"
                      className={inputCls}
                      placeholder={t("Search or Select Province", "ស្វែងរក ឬជ្រើសរើសខេត្ត", "checkout.search_or_select_province")} 
                      value={form.province} 
                      onChange={(e) => {
                        set("province", e.target.value);
                        setShowProvinceDropdown(true);
                      }}
                      onFocus={() => setShowProvinceDropdown(true)}
                      onBlur={() => setTimeout(() => setShowProvinceDropdown(false), 200)}
                    />
                    <ChevronDown size={16} className="absolute right-4 text-muted-foreground pointer-events-none" />
                  </div>
                  
                  {showProvinceDropdown && (
                    <div 
                      className="absolute top-full left-0 w-full bg-background border hairline max-h-48 overflow-y-auto z-20 shadow-xl mt-1 inertia-fade"
                      onMouseDown={(e) => e.preventDefault()}
                    >
                      {CAMBODIA_PROVINCES.filter(p => p.toLowerCase().includes(form.province.toLowerCase())).map(p => (
                        <div
                          key={p}
                          className="px-4 py-3 font-mono text-sm hover:bg-muted/50 cursor-pointer transition-colors"
                          onClick={() => {
                            set("province", p);
                            setShowProvinceDropdown(false);
                          }}
                        >
                          {p}
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            </div>
          </div>

          {createdOrder && (
            <div className="border hairline bg-muted/10 p-4 mt-6 font-mono text-xs text-muted-foreground leading-relaxed">
              {t("Order", "ការបញ្ជាទិញ", "checkout.order")} <span className="text-foreground">MA-{createdOrder.id?.slice(-8).toUpperCase()}</span> {t("has already been created and is awaiting payment. Changes made here will not update it.", "ត្រូវបានបង្កើតរួចហើយ ហើយកំពុងរង់ចាំការបង់ប្រាក់។ ការផ្លាស់ប្តូរនៅទីនេះនឹងមិនធ្វើបច្ចុប្បន្នភាពវាទេ។", "checkout.has_already_been_created_and_is")}
            </div>
          )}

          <button onClick={handlePlaceOrderClick} disabled={(!createdOrder && !validDelivery) || placing} className="w-full bg-foreground text-background py-5 mt-6 label-mono flex items-center justify-center gap-2 disabled:opacity-40 transition-opacity hover:opacity-90">
            {placing
              ? t("Processing...", "កំពុងដំណើរការ...", "checkout.processing")
              : createdOrder
                ? <>{t("Continue to Payment", "បន្តទៅការបង់ប្រាក់", "checkout.continue_to_payment")} — {formatPrice(orderDueNow)}</>
                : quoteTerms && dueNow <= 0
                  ? t("Confirm Details & Place Order", "បញ្ជាក់ព័ត៌មាន និងដាក់ការបញ្ជាទិញ", "checkout.confirm_details_and_place_order")
                  : quoteTerms
                    ? <>{t("Confirm Details & Pay Deposit", "បញ្ជាក់ព័ត៌មាន និងបង់ប្រាក់កក់", "checkout.confirm_details_and_pay_deposit")} — {formatPrice(dueNow)}</>
                    : <>{t("Confirm Details & Pay", "បញ្ជាក់ព័ត៌មាន និងបង់ប្រាក់", "checkout.confirm_details_and_pay")} — {formatPrice(activeTotal)}</>}
          </button>
          <p className="flex items-center justify-center gap-2 mt-4 label-mono text-muted-foreground text-[10px]"><Lock size={11} /> {t("Secure encrypted checkout", "ការទូទាត់ត្រូវបានអ៊ិនគ្រីបដោយសុវត្ថិភាព", "checkout.secure_encrypted_checkout")}</p>
        </div>

        {/* Order summary sidebar */}
        <div className="lg:sticky lg:top-24 lg:self-start">
          <div className="border hairline p-6">
            <p className="label-mono text-muted-foreground mb-5">{t("— Order Summary", "— សេចក្តីសង្ខេបនៃការបញ្ជាទិញ", "checkout.order_summary")}</p>
            <div className="space-y-4 max-h-[40vh] overflow-y-auto no-scrollbar pt-2 pr-2">
              {items.map((/** @type {any} */ i) => (
                <div key={i.key} className="flex gap-4">
                  <div className="relative shrink-0 mt-1">
                    <div className="w-14 h-16 bg-muted overflow-hidden border hairline">
                      {i.image && <Image src={i.image} alt={i.name} className="w-full h-full object-cover" fittingType="fill" />}
                    </div>
                    <span className="absolute -top-2.5 -right-2.5 bg-foreground text-background w-[18px] h-[18px] rounded-full flex items-center justify-center font-mono text-[9px] z-10 border border-background shadow-sm">
                      {i.quantity}
                    </span>
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="text-sm truncate">{t(i.name, i.name)}</p>
                    <p className="label-mono text-muted-foreground text-[10px] mt-0.5">{t(i.color, i.color)} · {t(i.size, i.size)}</p>
                  </div>
                  <LinePrice line={lineByRef[i.key]} fallback={(i.active_price ?? i.price) * i.quantity} />
                </div>
              ))}
            </div>
            <div className="border-t hairline mt-5 pt-5 space-y-2.5">
              <WholesaleCartNote wholesale={totals.wholesale} readOnly={!!createdOrder} />
              {!createdOrder && quote && !quote.wholesale && <PromoCodeField quote={quote} />}
              <div className="flex justify-between label-mono text-muted-foreground">
                <span>{t("Subtotal", "សរុបរង", "checkout.subtotal")}</span>
                <span className="font-mono text-foreground">{formatPrice(activeSubtotal)}</span>
              </div>
              <PromoLines quote={quote} />
              
              <div className="flex justify-between label-mono text-muted-foreground">
                <span>{t("Shipping", "ការដឹកជញ្ជូន", "checkout.shipping")}</span>
                {quote?.free_shipping
                  ? <span className="font-mono text-emerald-700">{t("Free", "ឥតគិតថ្លៃ", "promo.free")}</span>
                  : <span className="font-mono text-foreground">{form.province ? formatPrice(activeShippingFee) : "—"}</span>}
              </div>
              <FreeShippingHint quote={quote} />
              
              {rules.enableTax && (
                <div className="flex justify-between label-mono text-muted-foreground">
                  <span>{t("Tax", "ពន្ធ", "checkout.tax")} ({rules.taxRate}%)</span>
                  <span className="font-mono text-foreground">{formatPrice(activeTaxAmount)}</span>
                </div>
              )}
              
              <div className="flex justify-between pt-3 border-t hairline">
                <span className="font-display uppercase">{t("Total", "សរុប", "checkout.total")}</span>
                <span className="font-mono text-xl">{formatPrice(activeTotal)}</span>
              </div>

              {quoteTerms && (
                <div className="border border-emerald-200 bg-emerald-50/60 px-3 py-2.5 space-y-1.5">
                  <div className="flex justify-between label-mono text-emerald-900">
                    <span className="font-bold">{t("Due now", "ត្រូវបង់ឥឡូវនេះ", "checkout.due_now")}</span>
                    <span className="font-mono font-bold">{formatPrice(dueNow)}</span>
                  </div>
                  <div className="flex justify-between label-mono text-emerald-800">
                    <span>{t("Balance later", "ប្រាក់នៅសល់បង់ពេលក្រោយ", "checkout.balance_later")}</span>
                    <span className="font-mono">{formatPrice(Math.round((activeTotal - dueNow) * 100) / 100)}</span>
                  </div>
                  <p className="text-[11px] text-emerald-800">
                    {termsSentence(t, { depositPct: quoteTerms.deposit_pct, creditDays: quoteTerms.credit_days })}
                  </p>
                </div>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* --- TELEGRAM AUTH MODAL --- */}
      {showAuthModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-background/80 backdrop-blur-sm">
          <div className="bg-background border hairline max-w-md w-full p-8 shadow-2xl inertia-fade text-center">
            <div className="w-16 h-16 bg-blue-50 text-blue-500 rounded-full flex items-center justify-center mx-auto mb-6">
              <Smartphone size={32} />
            </div>
            <h3 className="font-display text-2xl tracking-[-0.04em] mb-2">
              {!user ? t("Sign In Required", "តម្រូវឱ្យចូលគណនី", "checkout.sign_in_required") : t("Telegram Required", "តម្រូវឱ្យប្រើ Telegram", "checkout.telegram_required")}
            </h3>
            <p className="text-muted-foreground mb-3 font-mono text-sm px-4">
              {!user
                ? t("Please sign in with Telegram to securely track and complete your order.", "សូមចូលគណនីតាម Telegram ដើម្បីតាមដាន និងបញ្ចប់ការបញ្ជាទិញរបស់អ្នកដោយសុវត្ថិភាព។", "checkout.please_sign_in_with_telegram_to")
                : t("This order requires a Telegram account. Please sign out, then sign in with Telegram.", "ការបញ្ជាទិញនេះតម្រូវឱ្យមានគណនី Telegram។ សូមចាកចេញ រួចចូលគណនីម្តងទៀតតាម Telegram។", "checkout.this_order_requires_a_telegram_account")}
            </p>
            <p className="text-muted-foreground mb-8 font-mono text-[11px] px-4">
              {t("Your bag will be kept. Return to checkout after signing in.", "កាបូបរបស់អ្នកនឹងត្រូវបានរក្សាទុក។ សូមត្រឡប់មកការទូទាត់វិញបន្ទាប់ពីចូលគណនី។", "checkout.your_bag_will_be_kept_return")}
            </p>
            <div className="space-y-3">
              {!user && (
                <Link to="/login?next=/checkout" className="w-full py-3.5 bg-[#229ED9] text-white label-mono transition-opacity hover:opacity-90 flex justify-center items-center gap-2">
                  {t("Sign In with Telegram", "ចូលគណនីតាម Telegram", "checkout.sign_in_with_telegram")}
                </Link>
              )}
              <button onClick={() => setShowAuthModal(false)} className="w-full py-3.5 border hairline label-mono hover:bg-muted/50 transition-colors text-muted-foreground">
                {t("Cancel", "បោះបង់", "checkout.cancel")}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* --- QR PAYMENT POPUP WITH FILE UPLOAD --- */}
      {showQRPopup && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-background/90 backdrop-blur-sm overflow-y-auto">
          <div role="dialog" aria-modal="true" aria-labelledby="khqr-title" className="bg-background border hairline max-w-sm w-full p-6 shadow-2xl inertia-fade relative my-8">
            <button
              type="button"
              onClick={() => setShowQRPopup(false)}
              disabled={uploading}
              aria-label={t("Close", "បិទ", "checkout.close")}
              className="absolute top-3 right-3 p-2 text-muted-foreground hover:text-foreground transition-colors disabled:opacity-40"
            >
              <X size={18} />
            </button>

            <div className="text-center mb-6">
              <h3 id="khqr-title" className="font-display text-2xl tracking-[-0.04em] uppercase">{t("Complete Payment", "បញ្ចប់ការបង់ប្រាក់", "checkout.complete_payment")}</h3>
              <p className="text-muted-foreground font-mono text-xs mt-2">{t("Order", "ការបញ្ជាទិញ", "checkout.order")} <span className="text-foreground">MA-{createdOrder?.id?.slice(-8).toUpperCase()}</span> {t("saved successfully.", "បានរក្សាទុកដោយជោគជ័យ។", "checkout.saved_successfully")}</p>
            </div>

            <div className="border hairline bg-muted/10 p-6 flex flex-col items-center mb-6">
              {createdOrder?.terms ? (
                <div className="text-center mb-4">
                  <p className="font-mono text-sm text-foreground uppercase tracking-wider font-semibold">{t("Deposit due now", "ប្រាក់កក់ត្រូវបង់ឥឡូវនេះ", "checkout.deposit_due_now")}: {formatPrice(createdOrder.dueNow)}</p>
                  <p className="label-mono text-muted-foreground text-[10px] mt-1">
                    {t("Order total {total} · balance {balance} later", "សរុប {total} · ប្រាក់នៅសល់ {balance} បង់ពេលក្រោយ", "checkout.deposit_order_total",
                      { total: formatPrice(createdOrder.total), balance: formatPrice(Math.round((createdOrder.total - createdOrder.dueNow) * 100) / 100) })}
                  </p>
                </div>
              ) : (
                <p className="font-mono text-sm text-foreground mb-4 uppercase tracking-wider font-semibold">{t("Total", "សរុប", "checkout.total")}: {formatPrice(createdOrder?.total ?? activeTotal)}</p>
              )}
              {MERCHANT_KHQR_IMAGE_URL ? (
                <>
                  <div className="w-48 h-48 bg-white p-2 border hairline mb-4">
                    <img
                      src={MERCHANT_KHQR_IMAGE_URL}
                      alt={t("Merchant KHQR", "KHQR របស់ហាង", "checkout.merchant_khqr")}
                      className="w-full h-full object-contain"
                    />
                  </div>
                  <p className="label-mono text-muted-foreground text-[10px] text-center">{t("Scan with any Cambodia banking app (KHQR) to transfer.", "ស្កេនជាមួយកម្មវិធីធនាគារកម្ពុជាណាមួយ (KHQR) ដើម្បីផ្ទេរប្រាក់។", "checkout.scan_with_any_cambodia_banking_app")}</p>
                </>
              ) : (
                <>
                  <div
                    className="w-48 h-48 border border-dashed hairline mb-4 flex flex-col items-center justify-center gap-2 text-muted-foreground"
                    aria-label={t("KHQR not configured", "KHQR មិនទាន់កំណត់", "checkout.khqr_not_configured")}
                  >
                    <QrCode size={28} strokeWidth={1} />
                    <span className="label-mono text-[10px]">{t("Not configured", "មិនទាន់កំណត់", "checkout.not_configured")}</span>
                  </div>
                  <p className="font-mono text-xs text-foreground text-center leading-relaxed">{t("KHQR payment is not available yet.", "ការបង់ប្រាក់តាម KHQR មិនទាន់មាននៅឡើយទេ។", "checkout.khqr_payment_is_not_available_yet")}</p>
                  <p className="font-mono text-[11px] text-muted-foreground text-center leading-relaxed mt-2">
                    {t("Your order has been saved. Please do not make a transfer until you have received payment details from us.", "ការបញ្ជាទិញរបស់អ្នកត្រូវបានរក្សាទុក។ សូមកុំផ្ទេរប្រាក់រហូតដល់អ្នកទទួលបានព័ត៌មានបង់ប្រាក់ពីយើង។", "checkout.your_order_has_been_saved_please")}{" "}
                    <Link to="/contact" className="underline text-foreground">{t("Contact us", "ទាក់ទងមកយើង", "checkout.contact_us")}</Link>
                  </p>
                </>
              )}
            </div>

            <div className="space-y-2 mb-6">
              <label className="label-mono text-muted-foreground text-[10px] uppercase">{t("Upload Payment Screenshot", "បញ្ចូលរូបថតអេក្រង់នៃការបង់ប្រាក់", "checkout.upload_payment_screenshot")}</label>
              <div className="relative">
                <input 
                  type="file"
                  accept="image/*"
                  onChange={(e) => set("transactionImage", e.target.files?.[0] || null)}
                  className="absolute inset-0 w-full h-full opacity-0 cursor-pointer z-10"
                />
                <div className={`w-full border hairline px-4 py-3 font-mono text-sm flex items-center justify-between transition-colors ${form.transactionImage ? 'bg-muted/30 text-foreground' : 'bg-background text-muted-foreground'}`}>
                  <span className="truncate">{form.transactionImage ? form.transactionImage.name : t("Select image file...", "ជ្រើសរើសឯកសាររូបភាព...", "checkout.select_image_file")}</span>
                  <UploadCloud size={16} className="shrink-0 ml-2" />
                </div>
              </div>
            </div>

            <button 
              onClick={submitPaymentReceipt} 
              disabled={!validPayment || uploading} 
              className="w-full bg-foreground text-background py-4 mt-2 label-mono flex items-center justify-center gap-2 disabled:opacity-40 transition-opacity hover:opacity-90"
            >
              {uploading ? t("Submitting...", "កំពុងបញ្ជូន...", "checkout.submitting") : t("I Have Paid — Complete Order", "ខ្ញុំបានបង់ប្រាក់រួចហើយ — បញ្ចប់ការបញ្ជាទិញ", "checkout.i_have_paid_complete_order")}
            </button>
            <p className="label-mono text-muted-foreground text-[10px] text-center mt-3">{t("Uploaded receipts are reviewed by our team before payment is confirmed.", "បង្កាន់ដៃដែលបានបញ្ចូលនឹងត្រូវពិនិត្យដោយក្រុមការងាររបស់យើង មុនពេលបញ្ជាក់ការបង់ប្រាក់។", "checkout.uploaded_receipts_are_reviewed_by_our")}</p>

            <button
              type="button"
              onClick={() => setShowQRPopup(false)}
              disabled={uploading}
              className="w-full py-3.5 mt-4 border hairline label-mono hover:bg-muted/50 transition-colors text-muted-foreground disabled:opacity-40"
            >
              {t("Back to Checkout", "ត្រឡប់ទៅការទូទាត់", "checkout.back_to_checkout")}
            </button>
          </div>
        </div>
      )}

      {showCartExpiredModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-background/80 backdrop-blur-sm">
          <div className="bg-background border hairline max-w-md w-full p-6 shadow-2xl inertia-fade relative z-[60]">
            <h3 className="font-display text-2xl tracking-[-0.04em] mb-2">{t("Cart Reservation Expired", "ការកក់ទុកកាបូបបានផុតកំណត់", "checkout.cart_expired_title")}</h3>
            <p className="text-muted-foreground mb-6 font-mono text-sm">
              {t("Your cart reservation has expired after 10 minutes. Please add the items again.", "ការកក់ទុកកាបូបរបស់អ្នកបានផុតកំណត់ក្រោយ 10 នាទី។ សូមបន្ថែមទំនិញម្តងទៀត។", "checkout.cart_expired_text")}
            </p>
            <div className="flex gap-4">
              <button onClick={handleCartExpiredAcknowledge} className="w-full py-3 bg-foreground text-background label-mono transition-opacity hover:opacity-90">{t("Return to Shop", "ត្រឡប់ទៅហាងវិញ", "checkout.return_to_shop")}</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
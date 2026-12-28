// @ts-nocheck
// Wholesale (B2B) application. Linked from the footer. A signed-in customer applies through
// submit_wholesale_application() (release 10); staff review it in the admin portal
// (B2B Portal → Companies) and put approved companies in a tier. Members in an Active tier
// get the tier discount on orders that meet the tier minimum.
import React, { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { ArrowRight, Check } from "lucide-react";
import { supabase } from "@/lib/supabase";
import { useAuth } from "@/lib/AuthContext";
import { useLocalization } from "@/lib/localization-context";
import { useSEO } from "@/hooks/useSEO";
import { toast } from "@/components/ui/use-toast";
import { CAMBODIA_PROVINCES } from "@/lib/cambodia";
import { telegramAccount, telegramHandle } from "@/lib/telegram-account";
import Reveal from "@/components/store/Reveal";
import Spinner from "@/components/store/Spinner";

const EMPTY_FORM = {
  company_name: "", contact_name: "", phone: "", telegram: "", business_type: "",
  province: "", address: "", sales_channels: [], sales_link: "", expected_monthly: "",
  tax_id: "", categories: "", heard_from: "", message: "", accept_terms: false,
};

const pct = (n) => `${Math.round(Number(n) * 100)}%`;
const lines = (text) => String(text || "").split("\n").map((l) => l.trim()).filter(Boolean);

// Customer-facing terms of a tier, from wholesale_tiers_public() or my_wholesale().tier
function tierTerms(tier, t, formatPrice) {
  const minOrder = [
    tier.min_order_packs > 0 && t("{count} packs", "{count} កញ្ចប់", "wholesale.term_packs", { count: tier.min_order_packs }),
    Number(tier.min_order_usd) > 0 && formatPrice(Number(tier.min_order_usd)),
  ].filter(Boolean).join(" · ");
  return [
    [t("Minimum order", "ការបញ្ជាទិញអប្បបរមា", "wholesale.term_min_order"), minOrder || "—"],
    Number(tier.min_packs_per_sku) > 1 && [t("Per product", "ក្នុងមួយផលិតផល", "wholesale.term_per_product"),
      t("At least {count} packs", "យ៉ាងតិច {count} កញ្ចប់", "wholesale.term_per_product_value", { count: Number(tier.min_packs_per_sku) })],
    Number(tier.case_multiple) > 1 && [t("Case size", "ទំហំកេស", "wholesale.term_case"),
      t("Order in multiples of {count}", "បញ្ជាទិញជាពហុគុណនៃ {count}", "wholesale.term_case_value", { count: Number(tier.case_multiple) })],
    tier.deposit_pct != null && [t("Deposit", "ប្រាក់កក់", "wholesale.term_deposit"),
      Number(tier.deposit_pct) > 0 ? pct(tier.deposit_pct) : t("None", "គ្មាន", "wholesale.term_none")],
    // The deposit is paid at checkout; the balance on delivery or within the credit days after it
    Number(tier.deposit_pct) < 1 && (Number(tier.credit_days) > 0 || Number(tier.deposit_pct) > 0) && [t("Payment", "ការទូទាត់", "wholesale.term_payment"),
      !(Number(tier.deposit_pct) > 0)
        ? t("Pay within {count} days of delivery", "បង់ក្នុងរយៈពេល {count} ថ្ងៃបន្ទាប់ពីដឹកដល់", "wholesale.term_payment_credit_only", { count: Number(tier.credit_days) })
        : Number(tier.credit_days) > 0
        ? t("Balance within {count} days of delivery", "ប្រាក់នៅសល់ក្នុងរយៈពេល {count} ថ្ងៃបន្ទាប់ពីដឹកដល់", "wholesale.term_payment_after_delivery", { count: Number(tier.credit_days) })
        : t("Balance on delivery", "ប្រាក់នៅសល់នៅពេលដឹកដល់", "wholesale.term_payment_on_delivery")],
  ].filter(Boolean);
}

function TierCard({ tier, mine, t, formatPrice, pick }) {
  const name = tier.tier_name || tier.name;
  const description = pick(tier.description, tier.description_km);
  const benefits = lines(pick(tier.benefits, tier.benefits_km));
  return (
    <div className={`border bg-white p-6 flex flex-col gap-5 ${mine ? "border-foreground" : "hairline"}`}>
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="font-display text-2xl tracking-tight">{name}</p>
          {mine && <p className="label-mono text-[10px] uppercase text-emerald-700 mt-1">{t("Your tier", "កម្រិតរបស់អ្នក", "wholesale.your_tier")}</p>}
        </div>
        <p className="font-mono text-2xl whitespace-nowrap">−{pct(tier.discount_pct)}</p>
      </div>
      {description && <p className="text-sm text-muted-foreground whitespace-pre-line">{description}</p>}
      {benefits.length > 0 && (
        <ul className="space-y-2 text-sm">
          {benefits.map((b) => (
            <li key={b} className="flex items-start gap-2"><Check size={15} strokeWidth={1.5} className="mt-0.5 shrink-0" /> {b}</li>
          ))}
        </ul>
      )}
      <dl className="mt-auto border-t hairline pt-4 space-y-2 text-sm">
        {tierTerms(tier, t, formatPrice).map(([k, v]) => (
          <div key={k} className="flex justify-between gap-4">
            <dt className="text-muted-foreground">{k}</dt>
            <dd className="font-mono text-right">{v}</dd>
          </div>
        ))}
      </dl>
    </div>
  );
}

export default function Wholesale() {
  const { user, isLoadingAuth, checkUserAuth } = /** @type {any} */ (useAuth());
  const { t, formatPrice, language } = /** @type {any} */ (useLocalization());
  // Tier texts come from the admin in English and (optionally) Khmer
  const pick = (en, km) => (language === "KH" && String(km || "").trim() ? km : en);
  useSEO({ title: t("Wholesale", "ការលក់ដុំ", "wholesale.seo_title") });

  const [form, setForm] = useState(EMPTY_FORM);
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState("");

  // Active tiers: public details and terms (no margins or costs)
  const { data: tiers = [] } = useQuery({
    queryKey: ["wholesale-tiers-public"],
    queryFn: async () => {
      const { data, error } = await supabase.rpc("wholesale_tiers_public");
      if (error) return [];
      return data || [];
    },
    staleTime: 10 * 60 * 1000,
  });

  const application = user?.wholesale || null;
  const status = application?.status || null;

  // Prefill from the account (and the company name when re-applying); never overwrite typing
  useEffect(() => {
    if (!user) return;
    setForm((f) => ({
      ...f,
      contact_name: f.contact_name || user.full_name || "",
      phone: f.phone || user.phone || "",
      telegram: f.telegram || telegramHandle(telegramAccount(user)),
      company_name: f.company_name || (status === "rejected" ? application?.company_name || "" : ""),
    }));
  }, [user?.id, status]); // eslint-disable-line react-hooks/exhaustive-deps

  const set = (key) => (e) => setForm((f) => ({ ...f, [key]: e.target.type === "checkbox" ? e.target.checked : e.target.value }));
  const toggleChannel = (ch) => setForm((f) => ({
    ...f,
    sales_channels: f.sales_channels.includes(ch) ? f.sales_channels.filter((c) => c !== ch) : [...f.sales_channels, ch],
  }));

  const sellsOnline = form.sales_channels.includes("online");
  const missing =
    !form.company_name.trim() || !form.contact_name.trim() || !form.phone.trim() || !form.business_type ||
    !form.province || !form.address.trim() || form.sales_channels.length === 0 ||
    (sellsOnline && !form.sales_link.trim()) || !form.expected_monthly || !form.accept_terms;

  const apply = async (/** @type {React.FormEvent} */ e) => {
    e.preventDefault();
    if (missing || !user?.id) return;
    setSubmitting(true);
    setFormError("");
    try {
      const { error } = await supabase.rpc("submit_wholesale_application", { p: form });
      if (error) throw error;
      toast({ title: t("Application sent. We will review it and contact you.", "ពាក្យសុំត្រូវបានផ្ញើ។ យើងនឹងពិនិត្យ ហើយទាក់ទងទៅអ្នក។", "wholesale.submitted") });
      await checkUserAuth();
    } catch (err) {
      console.error("Wholesale application failed:", err);
      // The database explains what is missing in plain words; anything else gets the generic message
      const known = (err?.code === "P0001" || err?.code === "42501") && err?.message;
      const notOpen = err?.code === "PGRST202"; // release 10 not installed yet
      setFormError(known || (notOpen
        ? t("Wholesale applications are not open yet. Please try again later or contact us.", "ការដាក់ពាក្យលក់ដុំមិនទាន់បើកនៅឡើយទេ។ សូមព្យាយាមម្តងទៀតពេលក្រោយ ឬទាក់ទងមកយើង។", "wholesale.not_open")
        : t("Could not send your application. Please try again.", "មិនអាចផ្ញើពាក្យសុំបានទេ។ សូមព្យាយាមម្តងទៀត។", "wholesale.failed")));
    } finally {
      setSubmitting(false);
    }
  };

  const inputCls = "w-full border hairline px-4 py-3 outline-none focus:border-foreground bg-background";
  const labelCls = "label-mono text-muted-foreground text-[10px] uppercase";
  const req = <span aria-hidden="true"> *</span>;

  const BUSINESS_TYPES = [
    ["shop", t("Shop or boutique", "ហាង", "wholesale.type_shop")],
    ["online", t("Online seller", "អ្នកលក់អនឡាញ", "wholesale.type_online")],
    ["distributor", t("Distributor", "អ្នកចែកចាយ", "wholesale.type_distributor")],
    ["corporate", t("Company or organisation (own use)", "ក្រុមហ៊ុន ឬអង្គភាព (ប្រើប្រាស់ផ្ទាល់)", "wholesale.type_corporate")],
    ["other", t("Other", "ផ្សេងៗ", "wholesale.type_other")],
  ];
  const MONTHLY = [
    ["under_300", t("Under $300", "តិចជាង $300", "wholesale.monthly_under_300")],
    ["300_1000", "$300 – $1,000"],
    ["1000_3000", "$1,000 – $3,000"],
    ["over_3000", t("Over $3,000", "លើសពី $3,000", "wholesale.monthly_over_3000")],
  ];

  const statusLabel = {
    approved: t("Approved", "បានអនុម័ត", "wholesale.status_approved"),
    suspended: t("Suspended", "ត្រូវបានផ្អាក", "wholesale.status_suspended"),
    rejected: t("Not approved", "មិនត្រូវបានអនុម័ត", "wholesale.status_rejected"),
    pending: t("Under review", "កំពុងពិនិត្យ", "wholesale.status_pending"),
  };
  const statusCls = {
    approved: "bg-emerald-50 text-emerald-700 border-emerald-200",
    suspended: "bg-rose-50 text-rose-700 border-rose-200",
    rejected: "bg-rose-50 text-rose-700 border-rose-200",
    pending: "bg-amber-50 text-amber-700 border-amber-200",
  };

  const StatusHeader = () => (
    <>
      <p className="label-mono text-[10px] text-muted-foreground uppercase mb-2">{t("Your application", "ពាក្យសុំរបស់អ្នក", "wholesale.your_application")}</p>
      <div className="flex flex-wrap items-center justify-between gap-4">
        <p className="font-display text-2xl tracking-[-0.03em]">{application?.company_name || "—"}</p>
        <span className={`label-mono px-3 py-1 text-[10px] uppercase tracking-wider border ${statusCls[status] || statusCls.pending}`}>
          {statusLabel[status] || statusLabel.pending}
        </span>
      </div>
    </>
  );

  const form_ = (
    <form onSubmit={apply} className="border hairline p-6 md:p-8 bg-white space-y-5" noValidate>
      <div className="grid sm:grid-cols-2 gap-5">
        <label className="block sm:col-span-2">
          <span className={labelCls}>{t("Business name", "ឈ្មោះអាជីវកម្ម", "wholesale.business_name")}{req}</span>
          <input required value={form.company_name} onChange={set("company_name")} className={`${inputCls} mt-1.5`} maxLength={200} />
        </label>
        <label className="block">
          <span className={labelCls}>{t("Contact person", "អ្នកទំនាក់ទំនង", "wholesale.contact_name")}{req}</span>
          <input required value={form.contact_name} onChange={set("contact_name")} className={`${inputCls} mt-1.5`} maxLength={200} autoComplete="name" />
        </label>
        <label className="block">
          <span className={labelCls}>{t("Phone", "ទូរស័ព្ទ", "wholesale.phone")}{req}</span>
          <input required value={form.phone} onChange={set("phone")} placeholder="+855 00 000 000" className={`${inputCls} mt-1.5 font-mono`} maxLength={40} autoComplete="tel" inputMode="tel" />
        </label>
        <label className="block sm:col-span-2">
          <span className={labelCls}>{t("Telegram (if different from phone)", "តេឡេក្រាម (បើខុសពីលេខទូរស័ព្ទ)", "wholesale.telegram")}</span>
          <input value={form.telegram} onChange={set("telegram")} placeholder="@username" className={`${inputCls} mt-1.5 font-mono`} maxLength={100} />
        </label>
        <label className="block">
          <span className={labelCls}>{t("Business type", "ប្រភេទអាជីវកម្ម", "wholesale.business_type")}{req}</span>
          <select required value={form.business_type} onChange={set("business_type")} className={`${inputCls} mt-1.5`}>
            <option value="">{t("Choose…", "ជ្រើសរើស…", "wholesale.choose")}</option>
            {BUSINESS_TYPES.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
          </select>
        </label>
        <label className="block">
          <span className={labelCls}>{t("Province / city", "ខេត្ត / ក្រុង", "wholesale.province")}{req}</span>
          <select required value={form.province} onChange={set("province")} className={`${inputCls} mt-1.5`}>
            <option value="">{t("Choose…", "ជ្រើសរើស…", "wholesale.choose")}</option>
            {CAMBODIA_PROVINCES.map((p) => <option key={p} value={p}>{p}</option>)}
          </select>
        </label>
        <label className="block sm:col-span-2">
          <span className={labelCls}>{t("Business address", "អាសយដ្ឋានអាជីវកម្ម", "wholesale.address")}{req}</span>
          <input required value={form.address} onChange={set("address")} className={`${inputCls} mt-1.5`} maxLength={300} autoComplete="street-address" />
        </label>
      </div>

      <fieldset>
        <legend className={labelCls}>{t("Where do you sell?", "តើអ្នកលក់នៅឯណា?", "wholesale.where_sell")}{req}</legend>
        <div className="flex flex-wrap gap-5 mt-2 text-sm">
          {[["shop", t("In a shop", "នៅហាង", "wholesale.channel_shop")], ["online", t("Online", "អនឡាញ", "wholesale.channel_online")]].map(([v, l]) => (
            <label key={v} className="inline-flex items-center gap-2 cursor-pointer">
              <input type="checkbox" checked={form.sales_channels.includes(v)} onChange={() => toggleChannel(v)} className="w-4 h-4 accent-black" />
              {l}
            </label>
          ))}
        </div>
      </fieldset>
      {sellsOnline && (
        <label className="block">
          <span className={labelCls}>{t("Link to your online shop or page", "តំណភ្ជាប់ទៅហាងអនឡាញ ឬទំព័ររបស់អ្នក", "wholesale.sales_link")}{req}</span>
          <input value={form.sales_link} onChange={set("sales_link")} placeholder="facebook.com/…" className={`${inputCls} mt-1.5`} maxLength={300} inputMode="url" />
        </label>
      )}

      <label className="block">
        <span className={labelCls}>{t("Expected monthly order", "ការបញ្ជាទិញប្រចាំខែប៉ាន់ស្មាន", "wholesale.expected_monthly")}{req}</span>
        <select required value={form.expected_monthly} onChange={set("expected_monthly")} className={`${inputCls} mt-1.5`}>
          <option value="">{t("Choose…", "ជ្រើសរើស…", "wholesale.choose")}</option>
          {MONTHLY.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
        </select>
      </label>

      <details className="border-t hairline pt-4">
        <summary className="label-mono text-[10px] uppercase cursor-pointer text-muted-foreground">{t("More about your business (optional)", "ព័ត៌មានបន្ថែមអំពីអាជីវកម្មរបស់អ្នក (ស្រេចចិត្ត)", "wholesale.optional")}</summary>
        <div className="grid sm:grid-cols-2 gap-5 mt-4">
          <label className="block">
            <span className={labelCls}>{t("Registration or VAT TIN number", "លេខចុះបញ្ជី ឬលេខអត្តសញ្ញាណកម្មសារពើពន្ធ", "wholesale.tax_id")}</span>
            <input value={form.tax_id} onChange={set("tax_id")} className={`${inputCls} mt-1.5 font-mono`} maxLength={100} />
          </label>
          <label className="block">
            <span className={labelCls}>{t("How did you hear about us?", "តើអ្នកដឹងពីយើងតាមរយៈអ្វី?", "wholesale.heard_from")}</span>
            <input value={form.heard_from} onChange={set("heard_from")} className={`${inputCls} mt-1.5`} maxLength={200} />
          </label>
          <label className="block sm:col-span-2">
            <span className={labelCls}>{t("Products you are interested in", "ផលិតផលដែលអ្នកចាប់អារម្មណ៍", "wholesale.categories")}</span>
            <input value={form.categories} onChange={set("categories")} className={`${inputCls} mt-1.5`} maxLength={300} />
          </label>
          <label className="block sm:col-span-2">
            <span className={labelCls}>{t("Message", "សារ", "wholesale.message")}</span>
            <textarea value={form.message} onChange={set("message")} rows={3} className={`${inputCls} mt-1.5 resize-y`} maxLength={2000} />
          </label>
        </div>
      </details>

      <label className="flex items-start gap-3 text-sm cursor-pointer">
        <input type="checkbox" checked={form.accept_terms} onChange={set("accept_terms")} className="w-4 h-4 mt-0.5 accent-black shrink-0" />
        <span>
          {t("I understand that wholesale prices apply to orders that meet my tier's minimum order, and that NOIR may ask for a deposit before preparing an order.",
            "ខ្ញុំយល់ថា តម្លៃលក់ដុំអនុវត្តចំពោះការបញ្ជាទិញដែលបំពេញតាមការបញ្ជាទិញអប្បបរមានៃកម្រិតរបស់ខ្ញុំ ហើយ NOIR អាចស្នើសុំប្រាក់កក់មុនពេលរៀបចំការបញ្ជាទិញ។",
            "wholesale.terms")}{req}
        </span>
      </label>

      {telegramAccount(user)
        ? <p className="text-xs text-muted-foreground">{t("We will reply by phone or on Telegram.", "យើងនឹងឆ្លើយតបតាមទូរស័ព្ទ ឬតេឡេក្រាម។", "wholesale.reply_telegram")}</p>
        : <p className="text-xs text-muted-foreground">{t("We will reply to", "យើងនឹងឆ្លើយតបទៅ", "wholesale.reply_to")} <span className="font-mono">{user?.email}</span></p>}
      {formError && <p role="alert" className="text-sm text-destructive">{formError}</p>}
      <button type="submit" disabled={submitting || missing} className="bg-foreground text-background px-6 py-3 label-mono hover:opacity-85 disabled:opacity-40 transition-opacity">
        {submitting ? t("Sending…", "កំពុងផ្ញើ…", "wholesale.sending") : t("Apply for a wholesale account", "ដាក់ពាក្យសុំគណនីលក់ដុំ", "wholesale.apply")}
      </button>
      {missing && <p className="text-xs text-muted-foreground">{t("Fill in the fields marked * to apply.", "បំពេញប្រអប់ដែលមានសញ្ញា * ដើម្បីដាក់ពាក្យ។", "wholesale.fill_required")}</p>}
    </form>
  );

  let panel;
  if (isLoadingAuth) {
    panel = <div className="py-16 flex justify-center"><Spinner /></div>;
  } else if (!user) {
    panel = (
      <div className="border hairline p-8 bg-white space-y-6">
        <p className="text-sm text-muted-foreground">{t("Sign in to your account to apply. New here? Create an account first.", "ចូលគណនីរបស់អ្នក ដើម្បីដាក់ពាក្យ។ មិនទាន់មានគណនី? សូមបង្កើតគណនីជាមុនសិន។", "wholesale.sign_in_note")}</p>
        <div className="flex flex-wrap gap-3">
          <Link to="/login?next=/wholesale" className="bg-foreground text-background px-6 py-3 label-mono hover:opacity-85 transition-opacity inline-flex items-center gap-2">
            {t("Sign in to apply", "ចូលគណនីដើម្បីដាក់ពាក្យ", "wholesale.sign_in")} <ArrowRight size={14} />
          </Link>
          <Link to="/register" className="border hairline px-6 py-3 label-mono hover:border-foreground transition-colors">
            {t("Create an account", "បង្កើតគណនី", "wholesale.register")}
          </Link>
        </div>
      </div>
    );
  } else if (status === "approved") {
    const tier = application.tier;
    panel = (
      <div className="border hairline p-8 bg-white space-y-5">
        <StatusHeader />
        {tier?.active ? (
          <>
            <p className="text-sm text-muted-foreground">{t("Your wholesale prices apply automatically in the cart once an order meets your minimum.", "តម្លៃលក់ដុំរបស់អ្នកអនុវត្តដោយស្វ័យប្រវត្តិក្នុងកន្ត្រក ពេលការបញ្ជាទិញបំពេញតាមចំនួនអប្បបរមា។", "wholesale.approved_note")}</p>
            <dl className="grid grid-cols-2 gap-px bg-border border hairline text-sm">
              {[
                [t("Tier", "កម្រិត", "wholesale.term_tier"), tier.name],
                [t("Discount", "បញ្ចុះតម្លៃ", "wholesale.term_discount"), pct(tier.discount_pct)],
                ...tierTerms(tier, t, formatPrice),
              ].map(([k, v], i, all) => (
                <div key={k} className={`bg-white p-4 ${all.length % 2 && i === all.length - 1 ? "col-span-2" : ""}`}>
                  <dt className="label-mono text-[10px] uppercase text-muted-foreground">{k}</dt>
                  <dd className="mt-1 font-mono">{v}</dd>
                </div>
              ))}
            </dl>
            <Link to="/shop" className="inline-flex items-center gap-2 label-mono hover:underline">{t("Start shopping", "ចាប់ផ្តើមទិញ", "wholesale.start_shopping")} <ArrowRight size={14} /></Link>
          </>
        ) : (
          <p className="text-sm text-muted-foreground">{t("Your account is approved. We are setting up your wholesale terms and will let you know when your prices are ready.", "គណនីរបស់អ្នកត្រូវបានអនុម័ត។ យើងកំពុងរៀបចំលក្ខខណ្ឌលក់ដុំ ហើយនឹងប្រាប់អ្នកនៅពេលតម្លៃរួចរាល់។", "wholesale.approved_setup")}</p>
        )}
      </div>
    );
  } else if (status === "suspended" || status === "pending") {
    panel = (
      <div className="border hairline p-8 bg-white space-y-4">
        <StatusHeader />
        <p className="text-sm text-muted-foreground">
          {status === "suspended"
            ? t("Your wholesale account is paused. Contact us for details.", "គណនីលក់ដុំរបស់អ្នកត្រូវបានផ្អាក។ សូមទាក់ទងមកយើងសម្រាប់ព័ត៌មានលម្អិត។", "wholesale.suspended_note")
            : t("We will contact you once your application has been reviewed.", "យើងនឹងទាក់ទងទៅអ្នក បន្ទាប់ពីពិនិត្យពាក្យសុំរបស់អ្នករួច។", "wholesale.pending_note")}
        </p>
      </div>
    );
  } else if (status === "rejected") {
    panel = (
      <div className="space-y-6">
        <div className="border hairline p-8 bg-white space-y-4">
          <StatusHeader />
          {application.review_note && (
            <p className="text-sm border-l-2 border-foreground pl-3">{application.review_note}</p>
          )}
          <p className="text-sm text-muted-foreground">{t("You can update your details below and apply again.", "អ្នកអាចកែព័ត៌មានខាងក្រោម ហើយដាក់ពាក្យម្តងទៀត។", "wholesale.reapply_note")}</p>
        </div>
        {form_}
      </div>
    );
  } else if (user.b2b_company_id && !application) {
    // Linked to a company, but the release 10 function is not available yet
    panel = (
      <div className="border hairline p-8 bg-white">
        <p className="text-sm text-muted-foreground">{t("We will contact you once your application has been reviewed.", "យើងនឹងទាក់ទងទៅអ្នក បន្ទាប់ពីពិនិត្យពាក្យសុំរបស់អ្នករួច។", "wholesale.pending_note")}</p>
      </div>
    );
  } else {
    panel = form_;
  }

  return (
    <div className="bg-background">
      <section className="border-b hairline">
        <div className="max-w-[1400px] mx-auto px-4 md:px-8 py-12 md:py-16">
          <p className="label-mono text-muted-foreground mb-3">— {t("For business", "សម្រាប់អាជីវកម្ម", "wholesale.eyebrow")}</p>
          <h1 className="font-display text-5xl md:text-7xl tracking-[-0.05em]">{t("Wholesale.", "ការលក់ដុំ។", "wholesale.heading")}</h1>
        </div>
      </section>

      <div className="max-w-[1400px] mx-auto px-4 md:px-8 py-12 grid lg:grid-cols-[1fr_1.2fr] gap-12">
        <Reveal>
          <p className="text-muted-foreground max-w-sm mb-8">
            {t("Are you a retailer or distributor? Apply for a wholesale account to unlock exclusive pricing.", "តើអ្នកជាអ្នកលក់រាយ ឬអ្នកចែកចាយមែនទេ? ដាក់ពាក្យសុំគណនីលក់ដុំ ដើម្បីទទួលបានតម្លៃពិសេស។", "wholesale.intro")}
          </p>
          <ul className="space-y-3 text-sm">
            {[
              t("Wholesale prices on the whole range", "តម្លៃលក់ដុំលើផលិតផលទាំងអស់", "wholesale.benefit_1"),
              t("Prices shown when you sign in", "តម្លៃបង្ហាញពេលអ្នកចូលគណនី", "wholesale.benefit_2"),
              t("A direct contact for your orders", "អ្នកទំនាក់ទំនងផ្ទាល់សម្រាប់ការបញ្ជាទិញរបស់អ្នក", "wholesale.benefit_3"),
            ].filter(Boolean).map((b) => (
              <li key={b} className="flex items-start gap-3"><Check size={16} strokeWidth={1.5} className="mt-0.5 shrink-0" /> {b}</li>
            ))}
          </ul>

        </Reveal>
        <div>{panel}</div>
      </div>

      {tiers.length > 0 && (
        <section className="border-t hairline">
          <div className="max-w-[1400px] mx-auto px-4 md:px-8 py-12 md:py-16">
            <p className="label-mono text-muted-foreground mb-3">— {t("Wholesale tiers", "កម្រិតលក់ដុំ", "wholesale.tiers_heading")}</p>
            <p className="text-sm text-muted-foreground max-w-xl mb-8">
              {t("Your discount comes off the shop price on every order that meets your tier's minimum. We place you in a tier when we approve your application.",
                 "ការបញ្ចុះតម្លៃរបស់អ្នកត្រូវបានដកពីតម្លៃហាង លើការបញ្ជាទិញនីមួយៗដែលបំពេញតាមអប្បបរមានៃកម្រិតរបស់អ្នក។ យើងដាក់អ្នកក្នុងកម្រិតមួយ នៅពេលយើងអនុម័តពាក្យសុំរបស់អ្នក។", "wholesale.tiers_intro")}
            </p>
            <div className={`grid gap-4 sm:grid-cols-2 ${tiers.length >= 4 ? "xl:grid-cols-4" : tiers.length === 3 ? "lg:grid-cols-3" : ""}`}>
              {tiers.map((tr) => (
                <TierCard key={tr.tier_name} tier={tr} t={t} formatPrice={formatPrice} pick={pick}
                  mine={status === "approved" && application?.tier?.name === tr.tier_name} />
              ))}
            </div>
          </div>
        </section>
      )}
    </div>
  );
}

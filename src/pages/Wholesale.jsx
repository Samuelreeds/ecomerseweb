// @ts-nocheck
// Wholesale (B2B) application. Linked from the footer. A signed-in customer applies with their
// business name; staff review it in the admin portal (B2B Portal → Companies). Approved members
// see their wholesale prices on product pages.
import React, { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { ArrowRight, Check } from "lucide-react";
import { supabase } from "@/lib/supabase";
import { useAuth } from "@/lib/AuthContext";
import { useLocalization } from "@/lib/localization-context";
import { useSEO } from "@/hooks/useSEO";
import { toast } from "@/components/ui/use-toast";
import Reveal from "@/components/store/Reveal";
import Spinner from "@/components/store/Spinner";

export default function Wholesale() {
  const { user, isLoadingAuth, checkUserAuth } = /** @type {any} */ (useAuth());
  const { t } = /** @type {any} */ (useLocalization());
  useSEO({ title: t("Wholesale", "ការលក់ដុំ", "wholesale.seo_title") });

  const [companyName, setCompanyName] = useState("");
  const [phone, setPhone] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [company, setCompany] = useState(/** @type {any} */ (null)); // the customer's application, if any
  const [loadingCompany, setLoadingCompany] = useState(false);

  useEffect(() => { if (user?.phone) setPhone((p) => p || user.phone); }, [user?.phone]);

  // The profile only holds the company id; read the company for its name and status
  useEffect(() => {
    const id = user?.b2b_company_id;
    if (!id) { setCompany(null); return; }
    let cancelled = false;
    setLoadingCompany(true);
    supabase.from("b2b_companies").select("company_name, status").eq("id", id).maybeSingle()
      .then(({ data }) => { if (!cancelled) setCompany(data || { company_name: "", status: "pending" }); })
      .finally(() => { if (!cancelled) setLoadingCompany(false); });
    return () => { cancelled = true; };
  }, [user?.b2b_company_id]);

  const apply = async (/** @type {React.FormEvent} */ e) => {
    e.preventDefault();
    const name = companyName.trim();
    if (!name || !user?.id) return;
    setSubmitting(true);
    try {
      const { data: comp, error: cErr } = await supabase
        .from("b2b_companies")
        .insert([{ company_name: name, contact_email: user.email, contact_phone: phone.trim() }])
        .select("id")
        .single();
      if (cErr) throw cErr;
      const { error: pErr } = await supabase.from("profiles").update({ b2b_company_id: comp.id, b2b_role: "owner" }).eq("id", user.id);
      if (pErr) throw pErr;
      toast({ title: t("Application sent. We will review it and contact you.", "ពាក្យសុំត្រូវបានផ្ញើ។ យើងនឹងពិនិត្យ ហើយទាក់ទងទៅអ្នក។", "wholesale.submitted") });
      await checkUserAuth();
    } catch (err) {
      console.error("Wholesale application failed:", err);
      toast({ variant: "destructive", title: t("Could not send your application. Please try again.", "មិនអាចផ្ញើពាក្យសុំបានទេ។ សូមព្យាយាមម្តងទៀត។", "wholesale.failed") });
    } finally {
      setSubmitting(false);
    }
  };

  const inputCls = "w-full border hairline px-4 py-3 outline-none focus:border-foreground bg-background";
  const statusLabel = (/** @type {string} */ s) => ({
    approved: t("Approved", "បានអនុម័ត", "wholesale.status_approved"),
    suspended: t("Suspended", "ត្រូវបានផ្អាក", "wholesale.status_suspended"),
  })[s] || t("Under review", "កំពុងពិនិត្យ", "wholesale.status_pending");

  let panel;
  if (isLoadingAuth || loadingCompany) {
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
  } else if (user.b2b_company_id) {
    const status = company?.status || "pending";
    panel = (
      <div className="border hairline p-8 bg-white">
        <p className="label-mono text-[10px] text-muted-foreground uppercase mb-2">{t("Your application", "ពាក្យសុំរបស់អ្នក", "wholesale.your_application")}</p>
        <div className="flex flex-wrap items-center justify-between gap-4">
          <p className="font-display text-2xl tracking-[-0.03em]">{company?.company_name || "—"}</p>
          <span className={`label-mono px-3 py-1 text-[10px] uppercase tracking-wider border ${status === "approved" ? "bg-emerald-50 text-emerald-700 border-emerald-200" : status === "suspended" ? "bg-rose-50 text-rose-700 border-rose-200" : "bg-amber-50 text-amber-700 border-amber-200"}`}>
            {statusLabel(status)}
          </span>
        </div>
        <p className="text-sm text-muted-foreground mt-4">
          {status === "approved"
            ? t("Your wholesale prices are shown on product pages while you are signed in.", "តម្លៃលក់ដុំរបស់អ្នកបង្ហាញនៅលើទំព័រផលិតផល ពេលអ្នកចូលគណនី។", "wholesale.approved_note")
            : status === "suspended"
              ? t("Your wholesale account is paused. Contact us for details.", "គណនីលក់ដុំរបស់អ្នកត្រូវបានផ្អាក។ សូមទាក់ទងមកយើងសម្រាប់ព័ត៌មានលម្អិត។", "wholesale.suspended_note")
              : t("We will contact you once your application has been reviewed.", "យើងនឹងទាក់ទងទៅអ្នក បន្ទាប់ពីពិនិត្យពាក្យសុំរបស់អ្នករួច។", "wholesale.pending_note")}
        </p>
      </div>
    );
  } else {
    panel = (
      <form onSubmit={apply} className="border hairline p-8 bg-white space-y-5">
        <label className="block">
          <span className="label-mono text-muted-foreground text-[10px] uppercase">{t("Business name", "ឈ្មោះអាជីវកម្ម", "wholesale.business_name")} *</span>
          <input required value={companyName} onChange={(e) => setCompanyName(e.target.value)} className={`${inputCls} mt-1.5`} />
        </label>
        <label className="block">
          <span className="label-mono text-muted-foreground text-[10px] uppercase">{t("Phone", "ទូរស័ព្ទ", "wholesale.phone")}</span>
          <input value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="+855 000 0000" className={`${inputCls} mt-1.5 font-mono`} />
        </label>
        <p className="text-xs text-muted-foreground">{t("We will reply to", "យើងនឹងឆ្លើយតបទៅ", "wholesale.reply_to")} <span className="font-mono">{user.email}</span></p>
        <button type="submit" disabled={submitting || !companyName.trim()} className="bg-foreground text-background px-6 py-3 label-mono hover:opacity-85 disabled:opacity-40 transition-opacity">
          {submitting ? t("Sending…", "កំពុងផ្ញើ…", "wholesale.sending") : t("Apply for a wholesale account", "ដាក់ពាក្យសុំគណនីលក់ដុំ", "wholesale.apply")}
        </button>
      </form>
    );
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
    </div>
  );
}

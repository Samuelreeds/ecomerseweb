// @ts-nocheck
import React, { useState } from "react";
import { useOutletContext } from "react-router-dom";
import { supabase } from "@/lib/supabase";
import { Check } from "lucide-react";
import { toast } from "@/components/ui/use-toast";
import { useLocalization } from "@/lib/localization-context";
import { telegramAccount, telegramHandle } from "@/lib/telegram-account";

export default function AccountProfile() {
  const { user, reloadUser } = /** @type {any} */ (useOutletContext());
  const { t, language } = /** @type {any} */ (useLocalization());
  const [displayName, setDisplayName] = useState(user?.full_name || "");
  const [phone, setPhone] = useState(user?.phone || "");
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);

  const save = async (/** @type {React.FormEvent} */ e) => {
    e.preventDefault();
    if (!user?.id) return;
    setSaving(true); setSaved(false);
    try {
      const { error } = await supabase.from('users').update({ full_name: displayName.trim(), phone: phone.trim() }).eq('id', user.id);
      if (error) throw error;
      await reloadUser();
      setSaved(true);
      setTimeout(() => setSaved(false), 2500);
    } catch (err) {
      console.error("Error updating profile:", err);
      toast({ variant: "destructive", title: t("Could not save your profile. Please try again.", "មិនអាចរក្សាទុកប្រវត្តិរូបបានទេ។ សូមព្យាយាមម្តងទៀត។", "account.profile.save_failed") });
    } finally {
      setSaving(false); 
    }
  };

  // Telegram sign-ins have a stand-in email: show their Telegram username instead.
  const telegram = telegramAccount(user);
  const joined = user?.created_at ? new Date(user.created_at).toLocaleDateString(language === "KH" ? "km-KH" : "en-US", { year: "numeric", month: "long" }) : "—";

  return (
    <div className="space-y-10">
      <section>
        <h2 className="font-display text-2xl tracking-[-0.04em] mb-6">{t("Details", "ព័ត៌មានលម្អិត", "account.profile.details")}</h2>
        <div className="border hairline divide-y hairline bg-white">
          {[
            telegram
              ? [t("Telegram", "តេឡេក្រាម", "account.profile.telegram"), telegramHandle(telegram) || t("Connected (no username)", "បានភ្ជាប់ (គ្មានឈ្មោះអ្នកប្រើ)", "account.profile.telegram_no_username")]
              : [t("Email", "អ៊ីមែល", "account.profile.email"), user?.email || "—"],
            [t("Role", "តួនាទី", "account.profile.role"), user?.role || t("Customer", "អតិថិជន", "account.profile.customer")],
            [t("Member since", "សមាជិកតាំងពី", "account.profile.member_since"), joined],
          ].map(([k, v]) => (
            <div key={k} className="px-5 py-4 flex items-center justify-between">
              <span className="label-mono text-muted-foreground text-[9px] uppercase">{k}</span>
              <span className="text-sm font-mono">{v}</span>
            </div>
          ))}
        </div>
      </section>

      <section>
        <h2 className="font-display text-2xl tracking-[-0.04em] mb-6">{t("Preferences", "ការកំណត់", "account.profile.preferences")}</h2>
        <form onSubmit={save} className="border hairline p-6 space-y-5 max-w-md bg-white">
          <label className="block">
            <span className="label-mono text-muted-foreground text-[9px] uppercase">{t("Full Name", "ឈ្មោះពេញ", "account.profile.full_name")}</span>
            <input 
              value={displayName} 
              onChange={(e) => setDisplayName(e.target.value)} 
              placeholder={t("Your full name", "ឈ្មោះពេញរបស់អ្នក", "account.profile.full_name_placeholder")}
              className="mt-1.5 w-full border hairline px-3 py-2.5 text-sm focus:outline-none focus:border-foreground bg-background" 
            />
          </label>
          <label className="block">
            <span className="label-mono text-muted-foreground text-[9px] uppercase">{t("Phone", "ទូរស័ព្ទ", "account.profile.phone")}</span>
            <input 
              value={phone} 
              onChange={(e) => setPhone(e.target.value)} 
              placeholder={t("+855 000 0000", "+855 000 0000", "account.profile.phone_placeholder")}
              className="mt-1.5 w-full border hairline px-3 py-2.5 text-sm font-mono focus:outline-none focus:border-foreground bg-background" 
            />
          </label>
          <div className="flex items-center gap-3 pt-2">
            <button type="submit" disabled={saving} className="bg-foreground text-background px-6 py-3 label-mono hover:opacity-85 disabled:opacity-40 transition-opacity">
              {saving ? t("Saving…", "កំពុងរក្សាទុក…", "account.profile.saving") : t("Save Profile", "រក្សាទុកប្រវត្តិរូប", "account.profile.save")}
            </button>
            {saved && <span className="label-mono text-[10px] text-emerald-600 flex items-center gap-1"><Check size={14} /> {t("Saved", "បានរក្សាទុក", "account.profile.saved")}</span>}
          </div>
        </form>
      </section>
    </div>
  );
}
// @ts-nocheck
import React, { useState } from "react";
import { useSEO } from "@/hooks/useSEO";
import { Mail, Phone, MapPin, ArrowRight, Loader2 } from "lucide-react";
import Reveal from "@/components/store/Reveal";
import { supabase } from "@/lib/supabase";
import { useLocalization } from "@/lib/localization-context";
import { useStoreSettings } from "@/hooks/useStoreSettings";
import { toast } from "@/components/ui/use-toast";

export default function Contact() {
  const { t } = /** @type {any} */ (useLocalization());
  useSEO({ title: t("Contact", "ទំនាក់ទំនង", "contact.seo_title") });
  const [form, setForm] = useState({ name: "", email: "", subject: "", message: "" });
  const [sent, setSent] = useState(false);
  const [loading, setLoading] = useState(false);
  const set = (/** @type {string} */ k, /** @type {string} */ v) => setForm((f) => ({ ...f, [k]: v }));

  // Fetch dynamic content from store_settings including contact_address
  const { settings } = useStoreSettings();

  // Contact details come from store_settings only; empty rows are hidden (no placeholder details).
  const displayEmail = settings?.contact_email || "";
  const displayPhone = settings?.contact_phone || "";
  const displayAddress = settings?.contact_address || "";

  const submit = async (/** @type {React.FormEvent} */ e) => {
    e.preventDefault();
    setLoading(true);
    
    try {
      // Save contact submission to the database to trigger Telegram alert
      const { error } = await supabase.from('contacts').insert([{
        name: form.name,
        email: form.email,
        subject: form.subject,
        message: form.message
      }]);

      if (error) throw error;

      setSent(true);
      setForm({ name: "", email: "", subject: "", message: "" });
      setTimeout(() => setSent(false), 4000);
    } catch (err) {
      console.error("Failed to send message:", err);
      toast({ variant: "destructive", title: t("Failed to send message. Please try again.", "មិនអាចផ្ញើសារបានទេ។ សូមព្យាយាមម្តងទៀត។", "contact.failed_to_send_message_please_try") });
    } finally {
      setLoading(false);
    }
  };

  const inputCls = "w-full border hairline px-4 py-3 outline-none focus:border-foreground bg-background";

  return (
    <div className="bg-background">
      <section className="border-b hairline">
        <div className="max-w-[1400px] mx-auto px-4 md:px-8 py-12 md:py-16">
          <p className="label-mono text-muted-foreground mb-3">— {t("Get in Touch", "ទាក់ទងមកយើង", "contact.get_in_touch")}</p>
          <h1 className="font-display text-5xl md:text-7xl tracking-[-0.05em]">{t("Contact.", "ទំនាក់ទំនង។", "contact.contact")}</h1>
        </div>
      </section>

      <div className="max-w-[1400px] mx-auto px-4 md:px-8 py-12 grid lg:grid-cols-[1fr_1.2fr] gap-12">
        {/* Info */}
        <div>
          <Reveal>
            <p className="text-muted-foreground max-w-sm mb-10">
              {t("For orders, wholesale or general enquiries, send us a message.", "សម្រាប់ការបញ្ជាទិញ ការលក់ដុំ ឬសំណួរទូទៅ សូមផ្ញើសារមកយើង។", "contact.for_orders_wholesale_or_general_enquirie")}
            </p>
          </Reveal>
          <div className="space-y-6">
            {[
              { icon: Mail, label: t("Email", "អ៊ីមែល", "contact.email"), value: displayEmail },
              { icon: Phone, label: t("Telephone", "ទូរស័ព្ទ", "contact.telephone"), value: displayPhone },
              { icon: MapPin, label: t("Address", "អាសយដ្ឋាន", "contact.address"), value: displayAddress },
            ].filter((c) => c.value).map((c, i) => (
              <Reveal key={c.label} delay={i * 80} className="flex items-start gap-4 border-b hairline pb-6">
                <c.icon size={18} strokeWidth={1.5} className="mt-1 shrink-0" />
                <div>
                  <p className="label-mono text-muted-foreground text-[10px] mb-1">{c.label}</p>
                  <p className="text-sm font-mono whitespace-pre-wrap">{c.value}</p>
                </div>
              </Reveal>
            ))}
          </div>
        </div>

        {/* Form */}
        <Reveal>
          <form onSubmit={submit} className="space-y-5">
            <div className="grid sm:grid-cols-2 gap-5">
              <div>
                <label htmlFor="contact-name" className="label-mono text-muted-foreground block mb-2">{t("Name", "ឈ្មោះ", "contact.name")}</label>
                <input id="contact-name" autoComplete="name" required className={inputCls} value={form.name} onChange={(e) => set("name", e.target.value)} disabled={loading} />
              </div>
              <div>
                <label htmlFor="contact-email" className="label-mono text-muted-foreground block mb-2">{t("Email", "អ៊ីមែល", "contact.email")}</label>
                <input id="contact-email" autoComplete="email" required type="email" className={inputCls} value={form.email} onChange={(e) => set("email", e.target.value)} disabled={loading} />
              </div>
            </div>
            <div>
              <label htmlFor="contact-subject" className="label-mono text-muted-foreground block mb-2">{t("Subject", "ប្រធានបទ", "contact.subject")}</label>
              <input id="contact-subject" className={inputCls} value={form.subject} onChange={(e) => set("subject", e.target.value)} disabled={loading} />
            </div>
            <div>
              <label htmlFor="contact-message" className="label-mono text-muted-foreground block mb-2">{t("Message", "សារ", "contact.message")}</label>
              <textarea id="contact-message" required rows={6} className={`${inputCls} resize-none`} value={form.message} onChange={(e) => set("message", e.target.value)} disabled={loading} />
            </div>
            <button type="submit" disabled={loading} className="w-full bg-foreground text-background py-4 label-mono flex items-center justify-center gap-2 hover:bg-foreground/85 transition-colors disabled:opacity-50">
              {loading ? <Loader2 size={14} className="animate-spin" /> : <>{t("Send Message", "ផ្ញើសារ", "contact.send_message")} <ArrowRight size={14} /></>}
            </button>
            {sent && <p className="label-mono text-center text-muted-foreground">— {t("Message received. We will respond shortly.", "បានទទួលសាររបស់អ្នកហើយ។ យើងនឹងឆ្លើយតបក្នុងពេលឆាប់ៗ។", "contact.message_received_we_will_respond_shortly")}</p>}
          </form>
        </Reveal>
      </div>
    </div>
  );
}
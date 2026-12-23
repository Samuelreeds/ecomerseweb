// @ts-nocheck
import React, { useState, useEffect } from "react";
import { useSEO } from "@/hooks/useSEO";
import { useLocation } from "react-router-dom";
import ReactMarkdown from "react-markdown";
import { useLocalization } from "@/lib/localization-context";
import { useStoreSettings, checkoutRules } from "@/hooks/useStoreSettings";
import SmartLink from "@/components/store/SmartLink";

const TABS = ["terms", "privacy", "shipping", "returns"];

// Styling for the admin-written markdown (no typography plugin in this project).
const MD = {
  h1: (p) => <h2 className="font-display text-2xl md:text-3xl tracking-tight mt-10 mb-4" {...p} />,
  h2: (p) => <h2 className="font-display text-xl md:text-2xl tracking-tight mt-10 mb-3" {...p} />,
  h3: (p) => <h3 className="font-display text-lg tracking-tight mt-8 mb-2" {...p} />,
  p: (p) => <p className="text-sm md:text-base text-foreground/80 leading-relaxed mb-4" {...p} />,
  ul: (p) => <ul className="list-disc pl-6 mb-4 space-y-1.5 text-sm md:text-base text-foreground/80" {...p} />,
  ol: (p) => <ol className="list-decimal pl-6 mb-4 space-y-1.5 text-sm md:text-base text-foreground/80" {...p} />,
  strong: (p) => <strong className="font-semibold text-foreground" {...p} />,
  em: (p) => <em className="italic text-muted-foreground" {...p} />,
  a: ({ href, children }) => <SmartLink to={href} className="underline underline-offset-4 text-foreground">{children}</SmartLink>,
};

export default function Legal() {
  const { t, setting, formatPrice } = /** @type {any} */ (useLocalization());
  useSEO({ title: t("Legal & Policies", "ច្បាប់ និងគោលការណ៍", "legal.seo_title") });
  const { settings } = useStoreSettings();
  const location = useLocation();

  const tabLabel = (id) => ({
    terms: t("Terms & Conditions", "លក្ខខណ្ឌ", "legal.tab.terms"),
    privacy: t("Privacy Policy", "គោលការណ៍ឯកជនភាព", "legal.tab.privacy"),
    shipping: t("Shipping Policy", "គោលការណ៍ដឹកជញ្ជូន", "legal.tab.shipping"),
    returns: t("Returns & Refunds", "ការបង្វិលទំនិញ និងសងប្រាក់", "legal.tab.returns"),
  })[id];

  // Shipping fees in the policy text always match checkout (store_settings).
  const vars = {
    shipping_pp: formatPrice(checkoutRules(settings).shippingPP),
    shipping_province: formatPrice(checkoutRules(settings).shippingProvince),
  };
  const bodyFor = (id) => String(setting(`legal.${id}.body`) || "").replace(/\{(\w+)\}/g, (m, k) => vars[k] ?? m);
  const [activeTab, setActiveTab] = useState("terms");

  // Allow linking directly to a specific tab via URL hash (e.g., /legal#shipping)
  useEffect(() => {
    if (location.hash) {
      const hash = location.hash.replace("#", "");
      if (TABS.includes(hash)) {
        setActiveTab(hash);
      }
    }
  }, [location]);

  const updateTab = (id) => {
    setActiveTab(id);
    window.location.hash = id;
  };

  return (
    <div className="bg-background min-h-screen">
      <div className="border-b hairline">
        <div className="max-w-[1400px] mx-auto px-4 md:px-8 py-10 md:py-14">
          <p className="label-mono text-muted-foreground mb-3">— {t("Corporate", "សាជីវកម្ម", "legal.corporate")}</p>
          <h1 className="font-display text-4xl md:text-6xl tracking-[-0.04em] uppercase">
            {t("Legal & Policies", "ច្បាប់ និងគោលការណ៍", "legal.legal_and_policies")}
          </h1>
        </div>
      </div>

      <div className="max-w-[1400px] mx-auto px-4 md:px-8 py-10 grid md:grid-cols-[250px_1fr] gap-12 lg:gap-24">
        {/* Sidebar Navigation */}
        <aside className="md:sticky md:top-24 md:self-start space-y-1">
          {TABS.map((id) => (
            <button
              key={id}
              onClick={() => updateTab(id)}
              className={`block w-full text-left px-4 py-3 font-mono text-sm uppercase tracking-wider transition-colors border-l-2 ${
                activeTab === id
                  ? "border-foreground bg-muted/20 text-foreground font-bold"
                  : "border-transparent text-muted-foreground hover:bg-muted/10 hover:text-foreground"
              }`}
            >
              {tabLabel(id)}
            </button>
          ))}
          
          <div className="mt-12 pt-8 border-t hairline px-4">
            <p className="label-mono text-muted-foreground text-[10px] uppercase mb-4">{t("Need Help?", "ត្រូវការជំនួយ?", "legal.need_help")}</p>
            {/* Same contact details as the Contact page (store settings); empty ones are hidden. */}
            {settings?.contact_email && <p className="text-sm font-mono text-foreground mb-1 break-all">{settings.contact_email}</p>}
            {settings?.contact_phone && <p className="text-sm font-mono text-foreground">{settings.contact_phone}</p>}
            {settings?.contact_address && <p className="text-xs text-muted-foreground mt-4 leading-relaxed whitespace-pre-wrap">{settings.contact_address}</p>}
          </div>
        </aside>

        {/* Content Area: markdown edited in the admin portal (Legal pages) */}
        <main className="max-w-3xl pb-24">
          <div key={`${activeTab}`} className="animate-in fade-in duration-300">
            <ReactMarkdown components={MD}>{bodyFor(activeTab)}</ReactMarkdown>
          </div>
        </main>
      </div>
    </div>
  );
}
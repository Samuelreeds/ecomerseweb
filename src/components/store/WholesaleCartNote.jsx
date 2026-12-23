// @ts-nocheck
// Cart drawer / checkout note for wholesale customers. Renders nothing for everyone else.
//  * applied: the saving, and how the order is paid (deposit / credit days) when the tier has terms
//  * not yet: the products that break the pack rules (per-product minimum, case size) with a
//    "Round up quantities" button, and what is missing for the order minimum
import React from "react";
import { useLocalization } from "@/lib/localization-context";
import { useCart } from "@/lib/cart-context";
import { termsSentence } from "@/lib/order-payment";
import { toast } from "@/components/ui/use-toast";

// terms: the server quote's payment_terms (release 12), shown only when the server applies them
export default function WholesaleCartNote({ wholesale, terms: paymentTerms = null, readOnly = false }) {
  const { t, formatPrice } = useLocalization();
  const { fixWholesaleQuantities } = useCart();
  if (!wholesale) return null;
  const { tier } = wholesale;
  const pct = Math.round(tier.discount * 100);

  if (wholesale.eligible) {
    const terms = paymentTerms ? termsSentence(t, { depositPct: paymentTerms.deposit_pct, creditDays: paymentTerms.credit_days }) : "";
    return (
      <div className="border border-emerald-200 bg-emerald-50 text-emerald-800 px-3 py-2 text-xs space-y-1">
        <p>
          {t("Wholesale price applied ({tier}, −{pct}%). You save {amount}.", "តម្លៃលក់ដុំត្រូវបានអនុវត្ត ({tier}, −{pct}%)។ អ្នកសន្សំបាន {amount}។", "cart.wholesale_applied",
            { tier: tier.name, pct, amount: formatPrice(wholesale.savings) })}
        </p>
        {terms && <p className="font-medium">{terms}</p>}
      </div>
    );
  }

  const rule = tier.minPerProduct > 0 && tier.caseSize > 1
    ? t("Wholesale price needs at least {min} packs of each product, in cases of {case}.", "តម្លៃលក់ដុំតម្រូវឱ្យមានយ៉ាងហោចណាស់ {min} កញ្ចប់ក្នុងមួយផលិតផល ជាកេសនៃ {case}។", "cart.wholesale_rule_min_case", { min: tier.minPerProduct, case: tier.caseSize })
    : tier.minPerProduct > 0
      ? t("Wholesale price needs at least {min} packs of each product.", "តម្លៃលក់ដុំតម្រូវឱ្យមានយ៉ាងហោចណាស់ {min} កញ្ចប់ក្នុងមួយផលិតផល។", "cart.wholesale_rule_min", { min: tier.minPerProduct })
      : t("Wholesale price needs each product in cases of {case} packs.", "តម្លៃលក់ដុំតម្រូវឱ្យទិញផលិតផលនីមួយៗជាកេសនៃ {case} កញ្ចប់។", "cart.wholesale_rule_case", { case: tier.caseSize });

  const roundUp = () => {
    const short = fixWholesaleQuantities();
    if (short.length) {
      toast({ variant: "destructive", title: t("Not enough stock to round up: {names}", "ស្តុកមិនគ្រប់គ្រាន់ដើម្បីបង្គត់ឡើង៖ {names}", "cart.wholesale_round_up_short", { names: short.join(", ") }) });
    }
  };

  const parts = [];
  if (wholesale.packsNeeded > 0) parts.push(t("{count} more packs", "{count} កញ្ចប់ទៀត", "cart.wholesale_more_packs", { count: wholesale.packsNeeded }));
  if (wholesale.usdNeeded > 0) parts.push(t("{amount} more", "{amount} ទៀត", "cart.wholesale_more_amount", { amount: formatPrice(wholesale.usdNeeded) }));
  if (!wholesale.fixes.length && !parts.length) return null;

  return (
    <div className="border border-amber-200 bg-amber-50 text-amber-800 px-3 py-2 text-xs space-y-2">
      {wholesale.fixes.length > 0 && (
        <div className="space-y-1.5">
          <p>{rule}</p>
          <ul className="space-y-0.5">
            {wholesale.fixes.map((f) => (
              <li key={f.key} className="flex justify-between gap-3">
                <span className="truncate">{[f.name, f.label].filter(Boolean).join(" · ")}</span>
                <span className="font-mono shrink-0">{f.quantity} → {f.suggested}</span>
              </li>
            ))}
          </ul>
          {!readOnly && (
            <button type="button" onClick={roundUp}
              className="w-full border border-amber-400 bg-white px-3 py-1.5 label-mono text-[10px] uppercase font-bold text-amber-900 hover:bg-amber-100 transition-colors">
              {t("Round up quantities", "បង្គត់ចំនួនឡើង", "cart.wholesale_round_up")}
            </button>
          )}
        </div>
      )}
      {parts.length > 0 && (
        <p>
          {t("Add {missing} to get your wholesale price (−{pct}%).", "បន្ថែម {missing} ដើម្បីទទួលបានតម្លៃលក់ដុំ (−{pct}%)។", "cart.wholesale_add_more",
            { missing: parts.join(" · "), pct })}
        </p>
      )}
    </div>
  );
}

// @ts-nocheck
// Cart drawer / checkout note for wholesale customers: the saving once the order meets the
// tier minimum, or what is still missing. Renders nothing for everyone else.
import React from "react";
import { useLocalization } from "@/lib/localization-context";

export default function WholesaleCartNote({ wholesale }) {
  const { t, formatPrice } = useLocalization();
  if (!wholesale) return null;
  const pct = Math.round(wholesale.tier.discount * 100);

  if (wholesale.eligible) {
    return (
      <div className="border border-emerald-200 bg-emerald-50 text-emerald-800 px-3 py-2 text-xs">
        {t("Wholesale price applied ({tier}, −{pct}%). You save {amount}.", "តម្លៃលក់ដុំត្រូវបានអនុវត្ត ({tier}, −{pct}%)។ អ្នកសន្សំបាន {amount}។", "cart.wholesale_applied",
          { tier: wholesale.tier.name, pct, amount: formatPrice(wholesale.savings) })}
      </div>
    );
  }

  const parts = [];
  if (wholesale.packsNeeded > 0) parts.push(t("{count} more packs", "{count} កញ្ចប់ទៀត", "cart.wholesale_more_packs", { count: wholesale.packsNeeded }));
  if (wholesale.usdNeeded > 0) parts.push(t("{amount} more", "{amount} ទៀត", "cart.wholesale_more_amount", { amount: formatPrice(wholesale.usdNeeded) }));
  return (
    <div className="border border-amber-200 bg-amber-50 text-amber-800 px-3 py-2 text-xs">
      {t("Add {missing} to get your wholesale price (−{pct}%).", "បន្ថែម {missing} ដើម្បីទទួលបានតម្លៃលក់ដុំ (−{pct}%)។", "cart.wholesale_add_more",
        { missing: parts.join(" · "), pct })}
    </div>
  );
}

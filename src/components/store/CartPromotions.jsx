// @ts-nocheck
// Promotion pieces shared by the cart drawer and checkout. All amounts come from the server's
// quote (lib/cart-quote.js), so they match what checkout charges.
import React, { useEffect, useState } from "react";
import { Gift, Tag, Truck, X } from "lucide-react";
import { useCart } from "@/lib/cart-context";
import { useLocalization } from "@/lib/localization-context";
import { codeMessage } from "@/lib/cart-quote";
import { promoName } from "@/lib/promotions";

/** A cart line's price: the server's line total, with the regular price crossed out on sale. */
export function LinePrice({ line, fallback }) {
  const { formatPrice } = useLocalization();
  if (!line) return <span className="font-mono text-sm">{formatPrice(fallback)}</span>;
  const was = Number(line.base_price) * Number(line.quantity);
  const now = Number(line.line_total);
  return (
    <span className="font-mono text-sm text-right">
      {now < was - 0.004 && <span className="line-through text-muted-foreground mr-1.5">{formatPrice(was)}</span>}
      {formatPrice(now)}
    </span>
  );
}

/** Sale savings note, order discounts and the free gift. */
export function PromoLines({ quote }) {
  const { formatPrice, t, language } = useLocalization();
  if (!quote) return null;
  const orderLevel = (quote.applied || []).filter((a) => a.level === "order");
  const savings = Number(quote.item_savings) || 0;
  return (
    <>
      {savings > 0 && (
        <p className="text-[11px] text-emerald-700 flex items-center gap-1.5">
          <Tag size={11} /> {t("Sale prices save you {amount}.", "តម្លៃបញ្ចុះសន្សំបានអ្នក {amount}។", "promo.sale_savings", { amount: formatPrice(savings) })}
        </p>
      )}
      {orderLevel.map((a) => (
        <div key={a.id} className="flex justify-between label-mono text-emerald-700">
          <span className="truncate pr-3">{promoName(a, language)}{a.code ? ` · ${a.code}` : ""}</span>
          <span className="font-mono">−{formatPrice(Number(a.amount) || 0)}</span>
        </div>
      ))}
      {quote.gift && (
        <div className="flex justify-between label-mono text-emerald-700">
          <span className="truncate pr-3 flex items-center gap-1.5"><Gift size={12} /> {t("Free gift: {name}", "កាដូឥតគិតថ្លៃ៖ {name}", "promo.free_gift", { name: quote.gift.name })}</span>
          <span className="font-mono">{t("Free", "ឥតគិតថ្លៃ", "promo.free")}</span>
        </div>
      )}
    </>
  );
}

export function FreeShippingHint({ quote }) {
  const { formatPrice, t } = useLocalization();
  const missing = Number(quote?.free_shipping_missing) || 0;
  if (!quote || quote.free_shipping || !(missing > 0)) return null;
  return (
    <p className="text-[11px] text-muted-foreground flex items-center gap-1.5">
      <Truck size={12} /> {t("Add {amount} more for free shipping.", "បន្ថែម {amount} ទៀត ដើម្បីទទួលបានការដឹកជញ្ជូនឥតគិតថ្លៃ។", "promo.free_shipping_hint", { amount: formatPrice(missing) })}
    </p>
  );
}

/** Promo code box. The server checks the code on every quote. */
export function PromoCodeField({ quote }) {
  const { promoCode, setPromoCode } = useCart();
  const { formatPrice, t } = useLocalization();
  const [draft, setDraft] = useState(promoCode || "");
  const [open, setOpen] = useState(!!promoCode);
  useEffect(() => { setDraft(promoCode || ""); if (promoCode) setOpen(true); }, [promoCode]);

  const msg = promoCode && quote?.code?.code === promoCode ? codeMessage(quote.code, t, formatPrice) : null;

  if (!open) {
    return (
      <button type="button" onClick={() => setOpen(true)} className="label-mono text-[10px] text-muted-foreground underline underline-offset-4 hover:text-foreground">
        {t("Have a promo code?", "មានកូដប្រូម៉ូសិនមែនទេ?", "promo.have_code")}
      </button>
    );
  }
  return (
    <div className="space-y-1.5">
      {promoCode ? (
        <div className="flex items-center justify-between border hairline px-3 py-2">
          <span className="font-mono text-xs flex items-center gap-2"><Tag size={12} /> {promoCode}</span>
          <button type="button" onClick={() => { setPromoCode(""); setDraft(""); }} aria-label={t("Remove code", "ដកកូដចេញ", "promo.remove_code")} className="text-muted-foreground hover:text-foreground"><X size={14} /></button>
        </div>
      ) : (
        <form className="flex" onSubmit={(e) => { e.preventDefault(); if (draft.trim()) setPromoCode(draft); }}>
          <input value={draft} onChange={(e) => setDraft(e.target.value.toUpperCase().replace(/\s/g, ""))} maxLength={32}
            placeholder={t("Promo code", "កូដប្រូម៉ូសិន", "promo.code_placeholder")} aria-label={t("Promo code", "កូដប្រូម៉ូសិន", "promo.code_placeholder")}
            className="flex-1 min-w-0 border hairline px-3 py-2 font-mono text-xs uppercase outline-none focus:border-foreground bg-transparent" />
          <button type="submit" disabled={!draft.trim()} className="border hairline border-l-0 px-4 label-mono text-[10px] hover:bg-foreground hover:text-background transition-colors disabled:opacity-40">
            {t("Apply", "ប្រើ", "promo.apply")}
          </button>
        </form>
      )}
      {msg && <p className={`text-[11px] ${msg.ok ? "text-emerald-700" : "text-amber-700"}`}>{msg.text}</p>}
    </div>
  );
}

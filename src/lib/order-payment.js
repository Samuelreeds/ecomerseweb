// @ts-nocheck
// Where an order stands on payment, for the customer's order list, invoices and checkout.
// orders.payment_terms (release 12) is set on wholesale orders whose tier has a deposit and/or
// credit days: { tier, deposit_pct, deposit_amount, credit_days, due_now, balance }.
// The deposit is paid at checkout; the balance is due on delivery, or within credit_days of it.
// Without terms the whole order is paid at once.

const round2 = (n) => Math.round((Number(n) + Number.EPSILON) * 100) / 100;
const PAID_IN_FULL = ["Paid", "Partially Refunded", "Refunded"];
const DAY = 86400000;

/**
 * @returns {{ terms: object|null, total: number, deposit: number, depositPct: number, balance: number,
 *   creditDays: number, depositPaid: boolean, paid: number, due: number,
 *   stage: 'full'|'deposit'|'balance'|'paid', dueDate: Date|null, overdue: boolean }}
 *   stage: 'full' = whole order to pay (no terms); 'deposit' = deposit to pay; 'balance' = deposit
 *   paid or none needed, balance to pay; 'paid' = nothing left. dueDate is set once delivered.
 */
export function orderPayment(order) {
  const total = Number(order?.grand_total ?? order?.total ?? 0) || 0;
  const status = order?.payment_status || "Unpaid";
  const terms = order?.payment_terms || null;
  const paidInFull = PAID_IN_FULL.includes(status);

  if (!terms) {
    return {
      terms: null, total, deposit: 0, depositPct: 0, balance: 0, creditDays: 0, depositPaid: false,
      paid: paidInFull ? total : 0, due: paidInFull ? 0 : total,
      stage: paidInFull ? "paid" : "full", dueDate: null, overdue: false,
    };
  }

  const deposit = Number(terms.deposit_amount) || 0;
  const balance = terms.balance != null ? Number(terms.balance) : round2(total - deposit);
  const creditDays = Number(terms.credit_days) || 0;
  const depositPaid = deposit > 0 && (!!order.deposit_paid_at || status === "Deposit Paid");

  let stage = "balance";
  let paid = depositPaid ? deposit : 0;
  if (paidInFull) { stage = "paid"; paid = total; }
  else if (deposit > 0 && !depositPaid) stage = "deposit";

  let dueDate = null;
  let overdue = false;
  if (stage === "balance" && order.delivered_at) {
    dueDate = new Date(new Date(order.delivered_at).getTime() + creditDays * DAY);
    const endOfDay = new Date(dueDate);
    endOfDay.setHours(23, 59, 59, 999);
    overdue = Date.now() > endOfDay.getTime();
  }

  return {
    terms, total, deposit, depositPct: Number(terms.deposit_pct) || 0, balance, creditDays, depositPaid,
    paid: round2(paid), due: round2(total - paid), stage, dueDate, overdue,
  };
}

/**
 * One sentence on how a wholesale order is paid, in the customer's language.
 * @param t  useLocalization().t
 * @param {{depositPct:number, creditDays:number}} terms  depositPct as a fraction (0.3 = 30%)
 * @returns {string} empty when the whole order is paid at checkout
 */
export function termsSentence(t, { depositPct, creditDays }) {
  const pct = Math.round((Number(depositPct) || 0) * 100);
  const days = Number(creditDays) || 0;
  if (pct >= 100 || (pct <= 0 && days <= 0)) return "";
  if (pct <= 0) {
    return t("Nothing to pay now. Pay within {days} days of delivery.", "មិនចាំបាច់បង់ឥឡូវនេះទេ។ សូមបង់ក្នុងរយៈពេល {days} ថ្ងៃបន្ទាប់ពីដឹកដល់។", "terms.credit_only", { days });
  }
  return days > 0
    ? t("Pay a {pct}% deposit now. The balance is due within {days} days of delivery.", "បង់ប្រាក់កក់ {pct}% ឥឡូវនេះ។ ប្រាក់នៅសល់ត្រូវបង់ក្នុងរយៈពេល {days} ថ្ងៃបន្ទាប់ពីដឹកដល់។", "terms.deposit_credit", { pct, days })
    : t("Pay a {pct}% deposit now. The balance is due on delivery.", "បង់ប្រាក់កក់ {pct}% ឥឡូវនេះ។ ប្រាក់នៅសល់ត្រូវបង់នៅពេលដឹកដល់។", "terms.deposit_on_delivery", { pct });
}

/** Plain-English summary of the terms, for the invoice PDF (which is English only). */
export function termsSummaryEn(info) {
  if (!info?.terms) return "";
  const when = info.creditDays > 0 ? `within ${info.creditDays} days of delivery` : "on delivery";
  return info.deposit > 0
    ? `${Math.round(info.depositPct * 100)}% deposit, balance ${when}`
    : `Pay ${when}`;
}

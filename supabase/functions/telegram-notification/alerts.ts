// Builds the staff alerts the bot posts in the NOIR Telegram group. Plain functions with
// no Deno or network calls, so tests/telegram-alerts.test.mjs can run them in Node.

export type Kind = "new_order" | "receipt" | "deposit" | "contact";
export type AlertRequest = { table: "orders" | "contacts"; id: string; kind: Kind };
export type Thread = "order" | "payment" | "contact";
export type Alert = { key: string; thread: Thread; text: string } | { skip: string };
export type Extra = {
  adminUrl: string;
  now: Date;
  /** Link to the receipt image (a signed link for the private receipts bucket). */
  receiptLink?: string | null;
  /** The customer's Telegram username, when they signed in with Telegram. */
  telegram?: string | null;
};

/** How long the receipt link in an alert keeps working. */
export const RECEIPT_LINK_DAYS = 7;
/** New-order and contact alerts are only sent for rows created this recently. */
const MAX_AGE_HOURS = 48;
/** Telegram allows 4096 characters per message; leave room for the rest of the alert. */
const MAX_MESSAGE_CHARS = 3000;

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const KINDS: Record<string, Kind[]> = { orders: ["new_order", "receipt", "deposit"], contacts: ["contact"] };
const USERNAME = /^[A-Za-z0-9_]{4,32}$/;

/**
 * Reads what the database trigger sent: { table, id, kind }. Also accepts the old webhook
 * shape ({ type, table, record, old_record }), so alerts keep working between deploying this
 * function and running the release 17 SQL. Only the row id is taken from it: the alert is
 * always built from the row as it is in the database.
 */
export function parseRequest(body: unknown): AlertRequest | null {
  if (!body || typeof body !== "object") return null;
  let ask = body as Record<string, any>;
  if (ask.record && typeof ask.record === "object") {
    const { table, type, record, old_record: old } = ask;
    let kind: Kind | null = null;
    if (table === "contacts" && type === "INSERT") kind = "contact";
    else if (table === "orders" && type === "INSERT") kind = "new_order";
    else if (table === "orders" && type === "UPDATE") {
      if (record.transaction_receipt_url && record.transaction_receipt_url !== old?.transaction_receipt_url) kind = "receipt";
      else if (record.deposit_receipt_url && record.deposit_receipt_url !== old?.deposit_receipt_url) kind = "deposit";
    }
    ask = { table, id: record.id, kind };
  }
  const { table, id, kind } = ask;
  if (typeof table !== "string" || !KINDS[table]?.includes(kind)) return null;
  if (typeof id !== "string" || !UUID.test(id)) return null;
  return { table: table as AlertRequest["table"], id: id.toLowerCase(), kind };
}

/** Makes text safe inside a Telegram HTML message. */
export const escapeHtml = (value: unknown) =>
  String(value ?? "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

/** The order reference customers see at checkout and on their invoice. */
export const orderRef = (id: string) => `MA-${id.slice(-8).toUpperCase()}`;

/**
 * Path inside the private receipts bucket. Orders store "receipts/<path>" (current
 * storefront) or an old ".../storage/v1/object/public/receipts/<path>" link.
 */
export function receiptObjectPath(value: unknown): string | null {
  if (typeof value !== "string" || !value) return null;
  if (value.startsWith("receipts/")) return value.slice("receipts/".length);
  const match = value.match(/\/storage\/v1\/object\/(?:public|sign)\/receipts\/([^?]+)/);
  return match ? decodeURIComponent(match[1]) : null;
}

const money = (amount: unknown) => `$${Number(amount || 0).toFixed(2)}`;
const line = (label: string, value: unknown) => `<b>${label}:</b> ${escapeHtml(value || "N/A")}`;
const link = (href: string, label: string) => `<a href="${escapeHtml(href)}">${escapeHtml(label)}</a>`;
const isRecent = (createdAt: unknown, now: Date) => {
  const at = Date.parse(String(createdAt || ""));
  return Number.isFinite(at) && now.getTime() - at <= MAX_AGE_HOURS * 3600 * 1000;
};
const shorten = (text: string) => (text.length > MAX_MESSAGE_CHARS ? text.slice(0, MAX_MESSAGE_CHARS) + "…" : text);

/** The Telegram line for an order's customer, linked so staff can message them. */
function telegramLine(username: unknown): string | null {
  const name = String(username || "").replace(/^@/, "");
  return USERNAME.test(name) ? `<b>Telegram:</b> ${link(`https://t.me/${name}`, "@" + name)}` : null;
}

/** Builds the alert for one row, or says why none is sent. */
export function buildAlert(ask: AlertRequest, row: Record<string, any> | null, extra: Extra): Alert {
  if (!row) return { skip: "no such row" };
  const ordersLink = link(`${extra.adminUrl.replace(/\/+$/, "")}/orders`, "Open Orders in the admin");

  if (ask.kind === "new_order") {
    if (!isRecent(row.created_at, extra.now)) return { skip: "order is not new" };
    const ship = row.shipping_address || {};
    const lines = [
      `🛒 <b>New order ${escapeHtml(orderRef(row.id))}</b>`,
      "",
      line("Customer", ship.name),
      line("Phone", ship.phone),
      telegramLine(extra.telegram),
      line("Total", money(row.grand_total)),
      line("Payment", String(row.payment_method || "").toUpperCase()),
      line("Channel", row.sales_channel),
      "",
      ordersLink,
    ];
    return { key: `order:${row.id}`, thread: "order", text: lines.filter((l) => l !== null).join("\n") };
  }

  if (ask.kind === "receipt" || ask.kind === "deposit") {
    const value = ask.kind === "receipt" ? row.transaction_receipt_url : row.deposit_receipt_url;
    if (!value) return { skip: "no receipt on the order" };
    const title = ask.kind === "receipt" ? "Payment receipt uploaded" : "Deposit receipt uploaded";
    const lines = [
      `💳 <b>${title} for ${escapeHtml(orderRef(row.id))}</b>`,
      "",
      line("Customer", row.shipping_address?.name),
      telegramLine(extra.telegram),
      line("Order total", money(row.grand_total)),
      "Needs checking in the admin.",
      "",
      extra.receiptLink ? `${link(extra.receiptLink, "View the receipt")} (link works for ${RECEIPT_LINK_DAYS} days)` : null,
      ordersLink,
    ];
    return { key: `${ask.kind}:${row.id}:${value}`, thread: "payment", text: lines.filter((l) => l !== null).join("\n") };
  }

  // Contact-form message: the admin has no page for these, so the whole message is sent.
  if (!isRecent(row.created_at, extra.now)) return { skip: "message is not new" };
  const lines = [
    "✉️ <b>New message from the contact form</b>",
    "",
    line("Name", row.name),
    line("Email", row.email),
    line("Subject", row.subject),
    "",
    escapeHtml(shorten(String(row.message || ""))),
  ];
  return { key: `contact:${row.id}`, thread: "contact", text: lines.join("\n") };
}

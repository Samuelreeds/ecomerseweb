// Staff alerts (supabase/functions/telegram-notification/alerts.ts) and the Telegram account
// shown to customers (src/lib/telegram-account.js). Needs Node 22.18+ (runs TypeScript).
import { test } from "node:test";
import assert from "node:assert/strict";
import { buildAlert, escapeHtml, parseRequest, receiptObjectPath } from "../supabase/functions/telegram-notification/alerts.ts";
import { telegramAccount, telegramHandle } from "../src/lib/telegram-account.js";

const ID = "0f6a2b1c-1234-4cde-8f00-abcdef123456";
const now = new Date("2026-12-28T08:00:00Z");
const extra = { adminUrl: "https://admin.noirmtd.com/", now };
const order = {
  id: ID, user_id: null, created_at: "2026-12-28T07:59:00Z", grand_total: 7, payment_method: "khqr", sales_channel: "Website",
  shipping_address: { name: "Dara <b>&</b>", phone: "012 345 678" }, transaction_receipt_url: "receipts/u/1.jpg", deposit_receipt_url: null,
};

test("reads the new trigger message and the old one, and nothing else", () => {
  assert.deepEqual(parseRequest({ table: "orders", id: ID.toUpperCase(), kind: "new_order" }), { table: "orders", id: ID, kind: "new_order" });
  assert.deepEqual(parseRequest({ type: "INSERT", table: "orders", record: { id: ID } }), { table: "orders", id: ID, kind: "new_order" });
  assert.deepEqual(parseRequest({ type: "INSERT", table: "contacts", record: { id: ID } }), { table: "contacts", id: ID, kind: "contact" });
  assert.deepEqual(
    parseRequest({ type: "UPDATE", table: "orders", record: { id: ID, transaction_receipt_url: "receipts/a" }, old_record: { transaction_receipt_url: null } }),
    { table: "orders", id: ID, kind: "receipt" });
  assert.equal(parseRequest({ type: "UPDATE", table: "orders", record: { id: ID, status: "paid" }, old_record: {} }), null);
  assert.equal(parseRequest({ table: "profiles", id: ID, kind: "new_order" }), null);
  assert.equal(parseRequest({ table: "orders", id: ID, kind: "contact" }), null);
  assert.equal(parseRequest({ table: "orders", id: "not-a-uuid", kind: "new_order" }), null);
  assert.equal(parseRequest(null), null);
  assert.equal(parseRequest("text"), null);
});

test("new-order alert: escaped, links to the admin, shows the customer's Telegram", () => {
  const alert = buildAlert({ table: "orders", id: ID, kind: "new_order" }, order, { ...extra, telegram: "meng_yin" });
  assert.equal(alert.key, `order:${ID}`);
  assert.equal(alert.thread, "order");
  assert.match(alert.text, /New order MA-EF123456/);
  assert.match(alert.text, /Dara &lt;b&gt;&amp;&lt;\/b&gt;/);
  assert.doesNotMatch(alert.text, /<b>&<\/b>/);
  assert.match(alert.text, /<a href="https:\/\/t\.me\/meng_yin">@meng_yin<\/a>/);
  assert.match(alert.text, /<a href="https:\/\/admin\.noirmtd\.com\/orders">/);
  assert.match(alert.text, /\$7\.00/);
  assert.match(alert.text, /KHQR/);
  assert.doesNotMatch(alert.text, /your-store-url/);
});

test("new-order alert: no Telegram line without a valid username; old orders are not alerted", () => {
  const plain = buildAlert({ table: "orders", id: ID, kind: "new_order" }, order, { ...extra, telegram: "bad name<" });
  assert.doesNotMatch(plain.text, /Telegram/);
  const old = buildAlert({ table: "orders", id: ID, kind: "new_order" }, { ...order, created_at: "2026-12-20T00:00:00Z" }, extra);
  assert.deepEqual(old, { skip: "order is not new" });
  assert.deepEqual(buildAlert({ table: "orders", id: ID, kind: "new_order" }, null, extra), { skip: "no such row" });
});

test("receipt alerts: one per receipt file, with the private link", () => {
  const ask = { table: "orders", id: ID, kind: "receipt" };
  const alert = buildAlert(ask, order, { ...extra, receiptLink: "https://x.supabase.co/storage/v1/object/sign/receipts/u/1.jpg?token=a&b=1" });
  assert.equal(alert.thread, "payment");
  assert.equal(alert.key, `receipt:${ID}:receipts/u/1.jpg`);
  assert.match(alert.text, /Payment receipt uploaded for MA-EF123456/);
  assert.match(alert.text, /href="https:\/\/x\.supabase\.co\/storage\/v1\/object\/sign\/receipts\/u\/1\.jpg\?token=a&amp;b=1"/);
  assert.match(alert.text, /works for 7 days/);
  const replaced = buildAlert(ask, { ...order, transaction_receipt_url: "receipts/u/2.jpg" }, extra);
  assert.notEqual(replaced.key, alert.key);
  assert.doesNotMatch(replaced.text, /View the receipt/);
  assert.deepEqual(buildAlert({ ...ask, kind: "deposit" }, order, extra), { skip: "no receipt on the order" });
  const deposit = buildAlert({ ...ask, kind: "deposit" }, { ...order, deposit_receipt_url: "receipts/u/d.jpg" }, extra);
  assert.match(deposit.text, /Deposit receipt uploaded/);
});

test("contact alert: the whole message, escaped and shortened", () => {
  const row = { id: ID, created_at: "2026-12-28T07:00:00Z", name: "A & B", email: "a@b.c", subject: null, message: "<script>" + "x".repeat(4000) };
  const alert = buildAlert({ table: "contacts", id: ID, kind: "contact" }, row, extra);
  assert.equal(alert.thread, "contact");
  assert.match(alert.text, /A &amp; B/);
  assert.match(alert.text, /&lt;script&gt;/);
  assert.match(alert.text, /<b>Subject:<\/b> N\/A/);
  assert.ok(alert.text.length < 3300);
});

test("receipt paths and escaping", () => {
  assert.equal(receiptObjectPath("receipts/u/1.jpg"), "u/1.jpg");
  assert.equal(receiptObjectPath("https://x.supabase.co/storage/v1/object/public/receipts/u/a%20b.jpg"), "u/a b.jpg");
  assert.equal(receiptObjectPath("https://elsewhere/img.jpg"), null);
  assert.equal(receiptObjectPath(null), null);
  assert.equal(escapeHtml(`<a href="x">&</a>`), "&lt;a href=&quot;x&quot;&gt;&amp;&lt;/a&gt;");
});

test("customers who signed in with Telegram see their username, not the stand-in email", () => {
  const fromProfile = telegramAccount({ email: "8372258467@telegram.local", telegram_username: "meng_yin", user_metadata: { telegram_username: "old" } });
  assert.deepEqual(fromProfile, { id: "8372258467", username: "meng_yin" });
  assert.equal(telegramHandle(fromProfile), "@meng_yin");
  const fromSignIn = telegramAccount({ email: "8372258467@telegram.local", user_metadata: { telegram_id: 8372258467, telegram_username: "@meng_yin" } });
  assert.equal(telegramHandle(fromSignIn), "@meng_yin");
  const noName = telegramAccount({ email: "8372258467@telegram.local", user_metadata: {} });
  assert.deepEqual(noName, { id: "8372258467", username: "" });
  assert.equal(telegramHandle(noName), "");
  assert.equal(telegramAccount({ email: "someone@example.com", user_metadata: { telegram_username: "spoofed" } }), null);
  assert.equal(telegramAccount(null), null);
});

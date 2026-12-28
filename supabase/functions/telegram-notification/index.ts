// Staff alerts in the NOIR Telegram group: new orders, payment and deposit receipts, and
// contact-form messages.
//
// The database triggers (release 17 SQL) send only { table, id, kind }. This function reads
// that row itself with the service role and builds the message from it, so nobody else can
// make the bot post their own text. Every alert sent is recorded in telegram_alerts_sent,
// so the same alert is never posted twice.
//
// Secrets: TELEGRAM_BOT_TOKEN, TELEGRAM_CHAT_ID, and the group topics
// TELEGRAM_ORDER_THREAD_ID, TELEGRAM_TX_THREAD_ID, TELEGRAM_CONTACT_THREAD_ID (a missing topic
// posts in the group's main chat). Optional ADMIN_URL (default https://admin.noirmtd.com).
// SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY are provided by Supabase.
// Deploy: npx supabase functions deploy telegram-notification --no-verify-jwt
import { createClient } from "npm:@supabase/supabase-js@2";
import { buildAlert, parseRequest, receiptObjectPath, RECEIPT_LINK_DAYS, type Extra } from "./alerts.ts";

const COLUMNS = {
  orders: "id, user_id, created_at, grand_total, payment_method, sales_channel, shipping_address, transaction_receipt_url, deposit_receipt_url",
  contacts: "id, created_at, name, email, subject, message",
};
const THREAD_SECRET = { order: "TELEGRAM_ORDER_THREAD_ID", payment: "TELEGRAM_TX_THREAD_ID", contact: "TELEGRAM_CONTACT_THREAD_ID" };

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json" } });

Deno.serve(async (req) => {
  if (req.method !== "POST") return json({ error: "Method not allowed" }, 405);
  const ask = parseRequest(await req.json().catch(() => null));
  if (!ask) return json({ error: "Not an alert request" }, 400);

  try {
    const token = Deno.env.get("TELEGRAM_BOT_TOKEN");
    const chatId = Deno.env.get("TELEGRAM_CHAT_ID");
    if (!token || !chatId) throw new Error("TELEGRAM_BOT_TOKEN or TELEGRAM_CHAT_ID is not set");
    const db = createClient(Deno.env.get("SUPABASE_URL") ?? "", Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "", {
      auth: { persistSession: false, autoRefreshToken: false },
    });

    const { data: row, error } = await db.from(ask.table).select(COLUMNS[ask.table]).eq("id", ask.id).maybeSingle();
    if (error) throw error;
    if (!row) return json({ skipped: "no such row" });

    const extra: Extra = { adminUrl: Deno.env.get("ADMIN_URL") || "https://admin.noirmtd.com", now: new Date() };
    if (ask.table === "orders") {
      // Receipts are private: give staff a link that works for a few days.
      const value = ask.kind === "receipt" ? row.transaction_receipt_url : ask.kind === "deposit" ? row.deposit_receipt_url : null;
      const path = receiptObjectPath(value);
      if (path) {
        const { data } = await db.storage.from("receipts").createSignedUrl(path, RECEIPT_LINK_DAYS * 24 * 3600);
        extra.receiptLink = data?.signedUrl ?? null;
      } else if (typeof value === "string" && value.startsWith("https://")) {
        extra.receiptLink = value;
      }
      // The customer's Telegram, so staff can message them (column added by release 17).
      if (row.user_id) {
        const { data: profile } = await db.from("profiles").select("telegram_username").eq("id", row.user_id).maybeSingle();
        extra.telegram = profile?.telegram_username ?? null;
      }
    }

    const alert = buildAlert(ask, row, extra);
    if ("skip" in alert) return json({ skipped: alert.skip });

    // Record the alert before sending it: a second request for the same alert stops here.
    let recorded = true;
    const { error: claimError } = await db.from("telegram_alerts_sent").insert({ alert_key: alert.key });
    if (claimError) {
      if (claimError.code === "23505") return json({ skipped: "already sent" });
      // The table comes with the release 17 SQL; until it is run, send without the check.
      if (claimError.code === "42P01" || claimError.code === "PGRST205") recorded = false;
      else throw claimError;
    }

    const thread = Number(Deno.env.get(THREAD_SECRET[alert.thread]) || "");
    const res = await fetch(`https://api.telegram.org/bot${token}/sendMessage`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        chat_id: chatId,
        ...(Number.isInteger(thread) && thread > 0 ? { message_thread_id: thread } : {}),
        text: alert.text,
        parse_mode: "HTML",
        disable_web_page_preview: true,
      }),
    });
    const result = await res.json().catch(() => ({}));
    if (!res.ok || !result.ok) {
      // Not sent: forget it, so a later request can try again.
      if (recorded) await db.from("telegram_alerts_sent").delete().eq("alert_key", alert.key);
      console.error("Telegram refused the alert:", res.status, result.description);
      return json({ error: "Telegram refused the alert" }, 502);
    }
    return json({ sent: alert.thread });
  } catch (err) {
    console.error("telegram-notification failed:", err);
    return json({ error: "The alert could not be sent" }, 500);
  }
});

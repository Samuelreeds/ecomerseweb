// Storefront "Continue with Telegram" sign-in.
//
// The browser sends the user object that Telegram's login popup returned. This
// function checks Telegram's signature with the bot token, finds or creates the
// matching account ({telegram id}@telegram.local) and returns a one-time sign-in
// token. The browser exchanges it with
// supabase.auth.verifyOtp({ token_hash, type: "email" }). No email is sent and no
// password is set or returned.
//
// Secrets: TELEGRAM_BOT_TOKEN (the bot the storefront button uses). SUPABASE_URL
// and SUPABASE_SERVICE_ROLE_KEY are provided by Supabase.
// Deploy: npx supabase functions deploy telegram-auth --no-verify-jwt
import { createClient } from "npm:@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

// Telegram's guidance: refuse login data older than a day.
const MAX_AGE_SECONDS = 86400;

/** An error whose message is safe to show to the customer. */
class SignInError extends Error {}

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, "Content-Type": "application/json" },
  });

/** Checks the hash Telegram signed with the bot token (core.telegram.org/widgets/login). */
async function verifyTelegramUser(user: Record<string, unknown>, botToken: string) {
  const { hash, ...fields } = user;
  if (typeof hash !== "string" || !/^[0-9a-f]{64}$/.test(hash)) {
    throw new SignInError("Telegram did not send a valid sign-in. Please try again.");
  }

  const checkString = Object.keys(fields)
    .filter((k) => fields[k] !== null && fields[k] !== undefined)
    .sort()
    .map((k) => `${k}=${fields[k]}`)
    .join("\n");

  const enc = new TextEncoder();
  const secret = await crypto.subtle.digest("SHA-256", enc.encode(botToken));
  const key = await crypto.subtle.importKey("raw", secret, { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  const signature = new Uint8Array(await crypto.subtle.sign("HMAC", key, enc.encode(checkString)));
  const expected = Array.from(signature, (b) => b.toString(16).padStart(2, "0")).join("");

  // Constant-time comparison (both strings are 64 hex characters).
  let diff = 0;
  for (let i = 0; i < expected.length; i++) diff |= expected.charCodeAt(i) ^ hash.charCodeAt(i);
  if (diff !== 0) throw new SignInError("Telegram sign-in could not be verified. Please try again.");

  const age = Math.floor(Date.now() / 1000) - Number(fields.auth_date);
  if (!Number.isFinite(age) || age > MAX_AGE_SECONDS || age < -300) {
    throw new SignInError("This Telegram sign-in has expired. Please try again.");
  }
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  if (req.method !== "POST") return json({ error: "Method not allowed" }, 405);

  try {
    const botToken = Deno.env.get("TELEGRAM_BOT_TOKEN");
    if (!botToken) throw new Error("TELEGRAM_BOT_TOKEN is not set");

    const body = await req.json().catch(() => null);
    const user = body?.user;
    if (!user || typeof user !== "object") throw new SignInError("Telegram did not send a valid sign-in. Please try again.");

    await verifyTelegramUser(user, botToken);

    const telegramId = String(user.id ?? "");
    if (!/^\d+$/.test(telegramId)) throw new SignInError("Telegram did not send a valid sign-in. Please try again.");

    const admin = createClient(Deno.env.get("SUPABASE_URL") ?? "", Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "", {
      auth: { persistSession: false, autoRefreshToken: false },
    });

    const email = `${telegramId}@telegram.local`;
    const fullName = [user.first_name, user.last_name].filter(Boolean).join(" ");

    // First sign-in creates the account; for a returning customer Supabase answers
    // "email_exists", which is expected. (No user list is scanned, so this keeps
    // working however many accounts the store has.)
    const username = typeof user.username === "string" && /^[A-Za-z0-9_]{4,32}$/.test(user.username) ? user.username : null;
    const { error: createError } = await admin.auth.admin.createUser({
      email,
      email_confirm: true,
      // app_metadata cannot be changed by the customer: the profile copies the Telegram
      // username from here (release 17 SQL).
      app_metadata: { telegram_id: Number(telegramId), telegram_username: username },
      user_metadata: {
        full_name: fullName,
        telegram_id: user.id,
        telegram_username: user.username ?? null,
        avatar_url: user.photo_url ?? null,
      },
    });
    if (createError && createError.code !== "email_exists" && !/already/i.test(createError.message)) {
      throw createError;
    }

    // One-time sign-in token for that account. generateLink does not send an email.
    const { data: link, error: linkError } = await admin.auth.admin.generateLink({ type: "magiclink", email });
    if (linkError) throw linkError;

    // Keep the Telegram username staff see in the admin up to date (customers can change
    // it). On a first sign-in the profile does not exist yet and this updates nothing: the
    // profile copies it from the sign-in details when it is created (release 17 SQL).
    if (link.user?.id) {
      const { error: profileError } = await admin
        .from("profiles")
        .update({ telegram_id: Number(telegramId), telegram_username: username })
        .eq("id", link.user.id);
      if (profileError) console.warn("Could not update the Telegram username:", profileError.message);
    }

    return json({ email, token_hash: link.properties.hashed_token });
  } catch (err) {
    if (err instanceof SignInError) return json({ error: err.message }, 401);
    console.error("telegram-auth failed:", err);
    return json({ error: "Telegram sign-in is not available right now. Please try again later." }, 500);
  }
});

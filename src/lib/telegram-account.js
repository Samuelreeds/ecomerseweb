// Customers who sign in with Telegram get a stand-in email, "<telegram id>@telegram.local",
// made by the telegram-auth function. It is not a real inbox, so show their Telegram
// account instead of it.

export const TELEGRAM_EMAIL_DOMAIN = "@telegram.local";

const USERNAME = /^[A-Za-z0-9_]{4,32}$/;

/**
 * The Telegram account a customer signed in with, or null for an email account.
 * Reads the profile columns (release 17) first, then the sign-in details Telegram sent.
 * @param {any} user  the AuthContext user (auth user merged with the profile row)
 * @returns {{ id: string, username: string } | null}  username is "" when they have none
 */
export function telegramAccount(user) {
  if (!user) return null;
  const email = String(user.email || "");
  if (!email.endsWith(TELEGRAM_EMAIL_DOMAIN)) return null;
  const meta = user.user_metadata || {};
  const id = String(user.telegram_id || meta.telegram_id || email.slice(0, -TELEGRAM_EMAIL_DOMAIN.length));
  if (!/^\d+$/.test(id)) return null;
  const username = String(user.telegram_username || meta.telegram_username || "").replace(/^@/, "");
  return { id, username: USERNAME.test(username) ? username : "" };
}

/** "@name", or "" when the customer has no public Telegram username. */
export const telegramHandle = (/** @type {{ username: string } | null} */ account) => (account?.username ? "@" + account.username : "");

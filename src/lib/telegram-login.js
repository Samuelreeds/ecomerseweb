// Telegram's login popup (core.telegram.org/widgets/login), opened from our own
// "Continue with Telegram" button.
//
// Telegram only opens the popup for the website domain set on the bot in
// @BotFather (/setdomain -> noirmtd.com). Any other address, localhost included,
// gets "Bot domain invalid".

const WIDGET_SRC = "https://telegram.org/js/telegram-widget.js?22";

// Public id of @NOIRMTD_bot: the digits before ":" in its token. Not a secret
// (Telegram shows it in every login popup). Set VITE_TELEGRAM_BOT_ID to use another bot.
export const TELEGRAM_BOT_ID = import.meta.env.VITE_TELEGRAM_BOT_ID || "8842443620";

let loadingWidget = null;

/** True once Telegram's script is loaded and the popup can open. */
export const telegramLoginReady = () => typeof window !== "undefined" && !!window.Telegram?.Login?.auth;

/** Loads Telegram's script once. Call it early: the popup must open straight from a click. */
export function loadTelegramLogin() {
  if (telegramLoginReady()) return Promise.resolve();
  if (!loadingWidget) {
    loadingWidget = new Promise((resolve, reject) => {
      const script = document.createElement("script");
      script.src = WIDGET_SRC;
      script.async = true;
      script.onload = () => (telegramLoginReady() ? resolve() : reject(new Error("Telegram login did not load")));
      script.onerror = () => {
        loadingWidget = null;
        script.remove();
        reject(new Error("Telegram login did not load"));
      };
      document.head.appendChild(script);
    });
  }
  return loadingWidget;
}

/**
 * Opens Telegram's login popup. Call it directly inside a click handler, after
 * telegramLoginReady() is true, or the browser may block the popup.
 * onResult gets Telegram's signed user object, or null if the customer closed the popup.
 */
export function openTelegramLogin(onResult) {
  window.Telegram.Login.auth({ bot_id: TELEGRAM_BOT_ID, request_access: "write" }, (user) => onResult(user || null));
}

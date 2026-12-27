// @ts-nocheck
import React, { useState, useEffect } from "react";
import { Link } from "react-router-dom";
import { supabase } from "@/lib/supabase";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Mail, Lock, Loader2 } from "lucide-react";
import AuthLayout from "@/components/AuthLayout";
import { useLocalization } from "@/lib/localization-context";
import { loadTelegramLogin, openTelegramLogin, telegramLoginReady } from "@/lib/telegram-login";

// --- ADMIN EMAILS LIST (Fetched from .env) ---
const getAdminEmails = () => {
  const envEmails = import.meta.env.VITE_ADMIN_EMAILS || "";
  // Splits the comma-separated string, removes extra spaces, and converts to lowercase
  return envEmails.split(',').map(email => email.trim().toLowerCase()).filter(Boolean);
};

const ADMIN_EMAILS = getAdminEmails();

export default function Login() {
  const { t } = /** @type {any} */ (useLocalization());
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  // 1. Detect Environment & Route
  const hostname = window.location.hostname;
  const isLocalDev = hostname === 'localhost' || hostname === '127.0.0.1';
  
  // CHECK ROUTE (Used for UI styling, but not for post-login routing anymore)
  const isAdminRoute = window.location.pathname.startsWith('/admin');
  
  // Where to go after signing in: ?next=/some/path (same-site paths only), else home
  const nextParam = new URLSearchParams(window.location.search).get('next') || '';
  const afterLogin = nextParam.startsWith('/') && !nextParam.startsWith('//') ? nextParam : '/';

  const handleSubmit = async (/** @type {React.FormEvent} */ e) => {
    e.preventDefault();
    setError("");
    setLoading(true);
    try {
      const { error: signInError } = await supabase.auth.signInWithPassword({
        email,
        password,
      });
      if (signInError) throw signInError;
      
      // Route based on email address
      const userEmail = email.toLowerCase().trim();
      if (ADMIN_EMAILS.includes(userEmail)) {
        window.location.href = "/admin";
      } else {
        window.location.href = afterLogin;
      }
      
    } catch (/** @type {any} */ err) {
      setError(err.message || t("Invalid email or password", "អ៊ីមែល ឬពាក្យសម្ងាត់មិនត្រឹមត្រូវ", "auth.login.invalid_credentials"));
    } finally {
      setLoading(false);
    }
  };

  const telegramFailed = t("Failed to authenticate with Telegram. Please try again.", "មិនអាចផ្ទៀងផ្ទាត់ជាមួយ Telegram បានទេ។ សូមព្យាយាមម្តងទៀត។", "auth.login.telegram_failed");

  // Load Telegram's script with the page so the popup can open straight from the click.
  useEffect(() => {
    if (!isAdminRoute && !isLocalDev) loadTelegramLogin().catch(() => {});
  }, [isAdminRoute, isLocalDev]);

  const finishTelegramLogin = async (/** @type {any} */ tgUser) => {
    setLoading(true);
    setError("");
    try {
      const { data, error: functionError } = await supabase.functions.invoke("telegram-auth", { body: { user: tgUser } });
      if (functionError) {
        // The function explains what went wrong in its JSON body.
        let reason = "";
        try { reason = (await functionError.context?.json())?.error || ""; } catch { /* not JSON */ }
        throw Object.assign(new Error(reason || functionError.message), { shown: reason });
      }
      if (data?.error) throw Object.assign(new Error(data.error), { shown: data.error });

      // New function: one-time token. Older deployments returned a password instead.
      const { error: signInError } = data?.token_hash
        ? await supabase.auth.verifyOtp({ token_hash: data.token_hash, type: "email" })
        : await supabase.auth.signInWithPassword({ email: data.email, password: data.password });
      if (signInError) throw signInError;

      const userEmail = String(data.email || "").toLowerCase().trim();
      window.location.href = ADMIN_EMAILS.includes(userEmail) ? "/admin" : afterLogin;
    } catch (/** @type {any} */ err) {
      console.error("Telegram Auth Error:", err);
      setError(err?.shown || telegramFailed);
      setLoading(false);
    }
  };

  const startTelegramLogin = () => {
    if (loading) return;
    setError("");
    if (isLocalDev) {
      setError("Telegram login only works on the live site (noirmtd.com), the domain set on the bot in @BotFather.");
      return;
    }
    if (!telegramLoginReady()) {
      setError(t("Telegram is still loading. Please tap the button again in a moment.", "Telegram កំពុងផ្ទុក។ សូមចុចប៊ូតុងម្តងទៀតបន្តិចទៀត។", "auth.login.telegram_loading"));
      loadTelegramLogin().catch(() => setError(t("Telegram could not load. Check your connection and try again.", "មិនអាចផ្ទុក Telegram បានទេ។ សូមពិនិត្យការតភ្ជាប់ ហើយព្យាយាមម្តងទៀត។", "auth.login.telegram_unavailable")));
      return;
    }
    openTelegramLogin((tgUser) => { if (tgUser) finishTelegramLogin(tgUser); });
  };

  return (
    <AuthLayout
      title={t("Welcome back", "សូមស្វាគមន៍ការត្រឡប់មកវិញ", "auth.login.title")}
      subtitle={isAdminRoute ? "Admin Portal Login" : t("Log in to your account", "ចូលគណនីរបស់អ្នក", "auth.login.subtitle")}
      hideBackLink={isAdminRoute}
    >
      {!isAdminRoute && (
        <>
          <div className="space-y-4 mb-6 flex flex-col items-center w-full">
            <button
              type="button"
              onClick={startTelegramLogin}
              disabled={loading}
              className="w-full h-12 rounded-md border border-input bg-background transition-colors flex items-center justify-center text-sm font-medium hover:bg-accent hover:text-accent-foreground disabled:opacity-50 disabled:cursor-not-allowed focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              {loading ? <Loader2 className="w-5 h-5 animate-spin" aria-hidden="true" /> : (
                <>
                  <svg className="w-5 h-5 mr-2 text-[#229ED9]" viewBox="0 0 24 24" fill="currentColor" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
                    <path d="M12 0C5.373 0 0 5.373 0 12s5.373 12 12 12 12-5.373 12-12S18.627 0 12 0zm5.894 8.221l-1.97 9.28c-.145.658-.537.818-1.084.508l-3-2.21-1.446 1.394c-.14.18-.357.223-.548.223l.188-2.85 5.18-4.686c.223-.195-.054-.285-.346-.111l-6.4 4.024-2.76-.86c-.6-.185-.615-.6.125-.89l10.736-4.133c.5-.186.945.115.825.912z"/>
                  </svg>
                  {t("Continue with Telegram", "បន្តជាមួយ Telegram", "auth.login.continue_telegram")}
                </>
              )}
            </button>
          </div>

          <div className="relative mb-6">
            <div className="absolute inset-0 flex items-center">
              <div className="w-full border-t border-border" />
            </div>
            <div className="relative flex justify-center text-xs uppercase">
              <span className="bg-card px-3 text-muted-foreground">{t("or", "ឬ", "auth.or")}</span>
            </div>
          </div>
        </>
      )}

      {error && (
        <div role="alert" className="mb-4 p-3 rounded-lg bg-destructive/10 text-destructive text-sm">
          {error}
        </div>
      )}

      <form onSubmit={handleSubmit} className="space-y-4">
        <div className="space-y-2">
          <Label htmlFor="email">{t("Email", "អ៊ីមែល", "auth.email")}</Label>
          <div className="relative">
            <Mail className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" aria-hidden="true" />
            <Input
              id="email"
              type="email"
              autoComplete="email"
              autoFocus
              placeholder={t("you@example.com", "you@example.com", "auth.email_placeholder")}
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="pl-10 h-12"
              required
            />
          </div>
        </div>
        <div className="space-y-2">
          <div className="flex items-center justify-between">
            <Label htmlFor="password">{t("Password", "ពាក្យសម្ងាត់", "auth.password")}</Label>
            <Link to="/forgot-password" className="text-xs text-primary hover:underline">
              {t("Forgot password?", "ភ្លេចពាក្យសម្ងាត់?", "auth.login.forgot_password")}
            </Link>
          </div>
          <div className="relative">
            <Lock className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" aria-hidden="true" />
            <Input
              id="password"
              type="password"
              autoComplete="current-password"
              placeholder="••••••••"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="pl-10 h-12"
              required
            />
          </div>
        </div>
        
        <Button type="submit" className="w-full h-12 font-medium" disabled={loading}>
          {loading ? (
            <>
              <Loader2 className="w-4 h-4 mr-2 animate-spin" />
              {t("Logging in...", "កំពុងចូល...", "auth.login.logging_in")}
            </>
          ) : (
            t("Log in", "ចូល", "auth.login.submit")
          )}
        </Button>

        {/* REGISTER LINK MOVED DIRECTLY INSIDE THE FORM */}
        {!isAdminRoute && (
          <div className="pt-4 text-center text-sm text-muted-foreground">
            {t("Don't have an account?", "មិនទាន់មានគណនីមែនទេ?", "auth.login.no_account")}{" "}
            <Link to="/register" className="text-foreground font-semibold hover:underline">
              {t("Create one", "បង្កើតគណនី", "auth.login.create_one")}
            </Link>
          </div>
        )}
      </form>
    </AuthLayout>
  );
}
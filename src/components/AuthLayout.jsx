import React from "react";
import { Link } from "react-router-dom";
import { ArrowLeft } from "lucide-react";
import { useLocalization } from "@/lib/localization-context";

/**
 * Sign-in, register and password pages: the store logo (admin: Store → Logo image) above the form.
 * @param {{ title: string, subtitle?: string, footer?: any, hideBackLink?: boolean, children: any }} props
 */
export default function AuthLayout({ title, subtitle, footer, hideBackLink, children }) {
  const { t, setting } = /** @type {any} */ (useLocalization());
  return (
    <div className="min-h-screen flex items-center justify-center bg-background px-4 relative">

      {/* Back to Home Button - Conditionally Hidden on Admin Domain */}
      {!hideBackLink && (
        <Link
          to="/"
          className="absolute top-6 left-6 md:top-8 md:left-8 flex items-center gap-2 text-sm font-medium text-muted-foreground hover:text-foreground transition-colors"
        >
          <ArrowLeft className="w-4 h-4" />
          <span className="hidden sm:inline">{t("Back to Home", "ត្រឡប់ទៅទំព័រដើម", "auth.back_home")}</span>
        </Link>
      )}

      <div className="w-full max-w-md">
        <div className="text-center mb-10">
          <img src={setting("store.logo")} alt={setting("store.name")} className="h-9 w-auto object-contain mx-auto mb-8" />
          <h1 className="text-3xl font-bold tracking-tight text-foreground">{title}</h1>
          {subtitle && <p className="text-muted-foreground mt-2">{subtitle}</p>}
        </div>
        <div className="bg-card rounded-2xl shadow-sm border border-border p-8">
          {children}
        </div>
        {footer && (
          <p className="text-center text-sm text-muted-foreground mt-6">{footer}</p>
        )}
      </div>
    </div>
  );
}

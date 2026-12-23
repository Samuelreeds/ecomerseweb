import React from 'react';
import { Link, useLocation } from 'react-router-dom';
import { ArrowRight } from 'lucide-react';
import { useLocalization } from '@/lib/localization-context';

export default function PageNotFound() {
    const location = useLocation();
    const { t } = /** @type {any} */ (useLocalization());
    const pageName = location.pathname.substring(1);

    return (
        <div className="min-h-screen flex items-center justify-center p-6 bg-background">
            <div className="max-w-md w-full text-center">
                <p className="label-mono text-muted-foreground mb-4">— 404</p>
                <h1 className="font-display text-4xl md:text-5xl tracking-[-0.04em] mb-4">
                    {t("Page not found.", "រកមិនឃើញទំព័រ។", "not_found.title")}
                </h1>
                <p className="text-sm text-muted-foreground leading-relaxed break-words">
                    {t('The page "{page}" does not exist or has moved.', 'ទំព័រ "{page}" មិនមាន ឬត្រូវបានផ្លាស់ទី។', "not_found.message", { page: pageName })}
                </p>
                <div className="mt-10 flex items-center justify-center gap-6">
                    <Link to="/" className="label-mono border-b border-foreground pb-1 hover:opacity-60 transition-opacity">
                        {t("Go Home", "ទៅទំព័រដើម", "not_found.go_home")}
                    </Link>
                    <Link to="/shop" className="label-mono inline-flex items-center gap-2 border-b border-foreground pb-1 hover:opacity-60 transition-opacity">
                        {t("Shop", "ទិញទំនិញ", "not_found.shop")} <ArrowRight size={14} />
                    </Link>
                </div>
            </div>
        </div>
    );
}

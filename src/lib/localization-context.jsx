// @ts-nocheck
import React, { createContext, useContext, useState, useEffect, useCallback, useMemo } from 'react';
import { useSiteContent } from '@/hooks/useSiteContent';
import { CONTENT_SETTINGS } from '@/content/settings-registry';

const LocalizationContext = createContext(null);

const DEFAULT_EXCHANGE_RATE = 4100;

/** Replaces {name} placeholders with values from `vars`. */
const interpolate = (text, vars) => {
  if (!vars || typeof text !== 'string') return text;
  return text.replace(/\{(\w+)\}/g, (m, name) => (vars[name] != null ? String(vars[name]) : m));
};

const isSet = (v) => v !== null && v !== undefined && v !== '';

export function LocalizationProvider({ children }) {
  // Initialize from localStorage or default to EN / USD
  const [language, setLanguage] = useState(() => localStorage.getItem('noir_lang') || 'EN');
  const [currency, setCurrency] = useState(() => localStorage.getItem('noir_currency') || 'USD');

  // Admin-edited content overrides (site_content table). Empty map when nothing is overridden.
  const { content } = useSiteContent();

  // Persist preferences
  useEffect(() => {
    localStorage.setItem('noir_lang', language);
    // Let the browser (and Khmer typography rules in index.css) know the page language.
    document.documentElement.lang = language === 'KH' ? 'km' : 'en';
  }, [language]);

  useEffect(() => {
    localStorage.setItem('noir_currency', currency);
  }, [currency]);

  /**
   * Text for the current language.
   *   t('English', 'Khmer')                      — fixed text, or data from a record (product names…)
   *   t('English', 'Khmer', '<section.name>')    — same, but the admin portal can override it (site_content)
   *   t('{n} left', 'នៅសល់ {n}', '<key>', { n: 3 }) — {placeholders} are filled from the last argument
   */
  const t = useCallback((enString, khString, key, vars) => {
    const row = key ? content[key] : null;
    let text;
    if (language === 'KH') {
      text = (row && isSet(row.km)) ? row.km : (isSet(khString) ? khString : ((row && isSet(row.en)) ? row.en : enString));
    } else {
      text = (row && isSet(row.en)) ? row.en : enString;
    }
    return interpolate(text, vars);
  }, [content, language]);

  /**
   * Value of a typed setting declared in src/content/settings-registry.js
   * (images, links, on/off switches, numbers, lists, long markdown text).
   * Translatable settings return the value for the current language.
   *
   * Order: admin override (site_content) → `fallback` (e.g. an older store_settings
   * column) → the registry default.
   */
  const setting = useCallback((key, fallback) => {
    const def = CONTENT_SETTINGS[key];
    const row = content[key];
    const translatable = def?.translatable;
    const pick = (en, km) => (translatable && language === 'KH' && isSet(km) ? km : en);

    let raw = row ? pick(row.en, row.km) : undefined;
    if (!isSet(raw) && isSet(fallback)) return fallback;
    if (!isSet(raw)) raw = def ? pick(def.en, def.km) : undefined;
    if (!isSet(raw)) return fallback;

    switch (def?.type) {
      case 'boolean':
        return raw === true || raw === 'true';
      case 'number': {
        const n = Number(raw);
        return Number.isFinite(n) ? n : fallback;
      }
      case 'list':
        // One item per line; blank lines are ignored.
        return String(raw).split('\n').map((s) => s.trim()).filter(Boolean);
      default:
        return raw;
    }
  }, [content, language]);

  const exchangeRate = setting('store.exchange_rate') || DEFAULT_EXCHANGE_RATE;

  // Helper function to format prices instantly anywhere in the app
  const formatPrice = useCallback((usdPrice) => {
    if (!usdPrice && usdPrice !== 0) return '';
    const amount = Number(usdPrice) || 0;
    if (currency === 'KHR') {
      return `${Math.round(amount * exchangeRate).toLocaleString()} ៛`;
    }
    return `$${amount.toFixed(2)}`;
  }, [currency, exchangeRate]);

  const value = useMemo(() => ({
    language, setLanguage,
    currency, setCurrency,
    exchangeRate, formatPrice, t, setting,
  }), [language, currency, exchangeRate, formatPrice, t, setting]);

  return (
    <LocalizationContext.Provider value={value}>
      {children}
    </LocalizationContext.Provider>
  );
}

export const useLocalization = () => useContext(LocalizationContext);

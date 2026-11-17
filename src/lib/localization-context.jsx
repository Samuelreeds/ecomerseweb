// @ts-nocheck
import React, { createContext, useContext, useState, useEffect } from 'react';

// Added 'null' here to satisfy the expected argument
const LocalizationContext = createContext(null);

export function LocalizationProvider({ children }) {
  // Initialize from localStorage or default to EN / USD
  const [language, setLanguage] = useState(() => localStorage.getItem('noir_lang') || 'EN');
  const [currency, setCurrency] = useState(() => localStorage.getItem('noir_currency') || 'USD');
  
  // Standard exchange rate
  const exchangeRate = 4100;

  // Persist preferences
  useEffect(() => {
    localStorage.setItem('noir_lang', language);
    // Let the browser (and Khmer typography rules in index.css) know the page language.
    document.documentElement.lang = language === 'KH' ? 'km' : 'en';
  }, [language]);

  useEffect(() => {
    localStorage.setItem('noir_currency', currency);
  }, [currency]);

  // Helper function to format prices instantly anywhere in the app
  const formatPrice = (usdPrice) => {
    if (!usdPrice && usdPrice !== 0) return '';
    if (currency === 'KHR') {
      return `${(usdPrice * exchangeRate).toLocaleString()} ៛`;
    }
    return `$${usdPrice.toFixed(2)}`;
  };

  // Helper function for quick text translation: t('English text', 'Khmer text')
  const t = (enString, khString) => {
    return language === 'KH' && khString ? khString : enString;
  };

  return (
    <LocalizationContext.Provider value={{ 
      language, setLanguage, 
      currency, setCurrency, 
      exchangeRate, formatPrice, t 
    }}>
      {children}
    </LocalizationContext.Provider>
  );
}

export const useLocalization = () => useContext(LocalizationContext);
import React from 'react';
import { Link } from 'react-router-dom';
import { Instagram, Facebook, Send, ArrowRight } from 'lucide-react';
import { supabase } from '@/lib/supabase';
import { useQuery } from '@tanstack/react-query';
import { useLocalization } from '@/lib/localization-context';

export default function Footer() {
  const { t } = /** @type {any} */ (useLocalization());
  const { data: settings } = useQuery({
    queryKey: ['store-settings-footer'],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('store_settings')
        .select('contact_email, contact_phone, social_instagram')
        .eq('id', 1)
        .single();
      if (error && error.code !== 'PGRST116') throw error;
      return data || {};
    },
    staleTime: 5 * 60 * 1000,
  });

  const phone = settings?.contact_phone || '096 665 6698';
  const email = settings?.contact_email || 'noirmtd@gmail.com';
  const instagramUrl = settings?.social_instagram || 'https://www.instagram.com/noirmtd/';

  return (
    <footer className="bg-[#0a0a0a] text-white pt-20 pb-10 border-t border-slate-900 mt-auto">
      {/* Top Section - Newsletter */}
      <div className="max-w-[1400px] mx-auto px-4 md:px-8 mb-24 grid md:grid-cols-2 gap-12 items-end">
        <div>
          <p className="label-mono text-xs text-slate-400 mb-6 tracking-widest uppercase">— {t("Newsletter", "ព្រឹត្តិបត្រ")}</p>
          <h2 className="font-display text-4xl md:text-5xl lg:text-6xl tracking-[-0.04em] leading-tight mb-6">
            {t("JOIN", "ចូលរួមជាមួយ")}<br/>NOIR MTD.
          </h2>
          <p className="text-slate-400 text-sm max-w-md leading-relaxed">
            {t("Be the first to hear about new products and offers.", "ទទួលបានព័ត៌មានមុនគេអំពីផលិតផលថ្មី និងការផ្តល់ជូនពិសេស។")}
          </p>
        </div>
        {/* Newsletter sign-up has no backend yet: shown as disabled ("coming soon") instead of silently doing nothing. */}
        <div>
          <div className="relative opacity-50">
            <input
              type="email"
              disabled
              aria-disabled="true"
              placeholder="your@email.com"
              className="w-full bg-transparent border-b border-slate-700 py-4 pr-32 outline-none font-mono text-sm text-white placeholder:text-slate-500 cursor-not-allowed"
            />
            <button type="button" disabled className="absolute right-0 top-1/2 -translate-y-1/2 label-mono text-xs tracking-widest uppercase flex items-center gap-2 cursor-not-allowed">
              {t("Subscribe", "ចុះឈ្មោះ")} <ArrowRight size={14} />
            </button>
          </div>
          <p className="label-mono text-[10px] text-slate-500 mt-3">{t("Newsletter sign-up coming soon.", "ការចុះឈ្មោះទទួលព្រឹត្តិបត្រនឹងមកដល់ឆាប់ៗ។")}</p>
        </div>
      </div>

      {/* Middle Section - Links */}
      <div className="max-w-[1400px] mx-auto px-4 md:px-8 grid grid-cols-1 md:grid-cols-4 gap-12 pb-16 border-b border-slate-900">
        
        {/* Column 1: Brand Info */}
        <div className="md:col-span-1">
          <h3 className="font-display text-lg tracking-[-0.02em] mb-4 uppercase">NOIR MTD</h3>
          <p className="text-slate-400 text-sm leading-relaxed max-w-xs">
            {t("Beauty and skincare, curated by NOIR MTD.", "ផលិតផលសម្ផស្ស និងថែរក្សាស្បែក ជ្រើសរើសដោយ NOIR MTD។")}
          </p>
        </div>
        
        {/* Column 2: Shop */}
        <div>
          <h4 className="label-mono text-[10px] text-slate-500 tracking-widest uppercase mb-6">{t("Shop", "ហាង")}</h4>
          <ul className="space-y-4 text-sm text-slate-300">
            <li><Link to="/shop" className="hover:text-white transition-colors">{t("All Products", "ផលិតផលទាំងអស់")}</Link></li>
            <li><Link to="/shop?filter=new" className="hover:text-white transition-colors">{t("New Arrivals", "ផលិតផលថ្មី")}</Link></li>
            <li><Link to="/shop?filter=best" className="hover:text-white transition-colors">{t("Best Sellers", "លក់ដាច់បំផុត")}</Link></li>
          </ul>
        </div>

        {/* Column 3: House & Contact */}
        <div>
          <h4 className="label-mono text-[10px] text-slate-500 tracking-widest uppercase mb-6">{t("Company", "ក្រុមហ៊ុន")}</h4>
          <ul className="space-y-4 text-sm text-slate-300">
            <li><Link to="/about" className="hover:text-white transition-colors">{t("About", "អំពីយើង")}</Link></li>
            <li><Link to="/contact" className="hover:text-white transition-colors">{t("Contact", "ទំនាក់ទំនង")}</Link></li>
            {/* Syncing Contact Details */}
            <li className="pt-2 font-mono text-xs text-slate-400">{phone}</li>
            <li className="font-mono text-xs text-slate-400">{email}</li>
          </ul>
        </div>

        {/* Column 4: Legal */}
        <div>
          <h4 className="label-mono text-[10px] text-slate-500 tracking-widest uppercase mb-6">{t("Legal", "ច្បាប់")}</h4>
          <ul className="space-y-4 text-sm text-slate-300">
            <li><Link to="/legal#privacy" className="hover:text-white transition-colors">{t("Privacy", "ឯកជនភាព")}</Link></li>
            <li><Link to="/legal#terms" className="hover:text-white transition-colors">{t("Terms", "លក្ខខណ្ឌ")}</Link></li>
            <li><Link to="/legal#shipping" className="hover:text-white transition-colors">{t("Shipping", "ការដឹកជញ្ជូន")}</Link></li>
            <li><Link to="/legal#returns" className="hover:text-white transition-colors">{t("Returns", "ការប្តូរយកវិញ")}</Link></li>
          </ul>
        </div>
      </div>

      {/* Bottom Section - Copyright & Socials */}
      <div className="max-w-[1400px] mx-auto px-4 md:px-8 pt-8 flex flex-col md:flex-row items-center justify-between gap-6">
        <p className="label-mono text-[10px] text-slate-500 tracking-widest uppercase">
          © {new Date().getFullYear()} NOIR MTD — {t("All Rights Reserved", "រក្សាសិទ្ធិគ្រប់យ៉ាង")}
        </p>
        
        <div className="flex items-center gap-6 text-slate-400">
          <a href={instagramUrl} target="_blank" rel="noreferrer" className="hover:text-white transition-colors" title="Instagram">
            <Instagram size={18} />
          </a>
          <a href="https://www.facebook.com/profile.php?id=61592560277118" target="_blank" rel="noreferrer" className="hover:text-white transition-colors" title="Facebook">
            <Facebook size={18} />
          </a>
          <a href="https://t.me/jyongwang" target="_blank" rel="noreferrer" className="hover:text-white transition-colors" title="Telegram">
            <Send size={18} />
          </a>
        </div>
      </div>
    </footer>
  );
}
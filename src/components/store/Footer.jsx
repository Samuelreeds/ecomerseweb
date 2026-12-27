import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { Instagram, Facebook, Send, ArrowRight, Loader2 } from 'lucide-react';

const TikTokIcon = (/** @type {any} */ { size = 18 }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
    <path d="M16.6 5.82A4.28 4.28 0 0 1 15.54 3h-3.09v12.4a2.59 2.59 0 1 1-2.59-2.59c.27 0 .53.04.77.12V9.77a5.7 5.7 0 1 0 4.91 5.63V9.01a7.35 7.35 0 0 0 4.3 1.38V7.3a4.3 4.3 0 0 1-3.24-1.48z" />
  </svg>
);
import { useLocalization } from '@/lib/localization-context';
import { useStoreSettings } from '@/hooks/useStoreSettings';
import { sendContactRequest } from '@/lib/contact-requests';

export default function Footer() {
  const { t, setting } = /** @type {any} */ (useLocalization());
  const { settings } = useStoreSettings();
  const storeName = setting('store.name');

  // Newsletter: 'idle' | 'sending' | 'done' | 'error'
  const [nlEmail, setNlEmail] = useState('');
  const [nlState, setNlState] = useState('idle');
  const subscribe = async (/** @type {React.FormEvent} */ e) => {
    e.preventDefault();
    setNlState('sending');
    try {
      await sendContactRequest({
        name: 'Newsletter subscriber',
        email: nlEmail.trim(),
        subject: 'Newsletter sign-up',
        message: `Please add this email to the ${storeName} newsletter list.`,
      });
      setNlEmail('');
      setNlState('done');
    } catch (err) {
      console.error('Newsletter sign-up failed:', err);
      setNlState('error');
    }
  };

  const phone = settings?.contact_phone || '096 665 6698';
  const email = settings?.contact_email || 'noirmtd@gmail.com';

  // Social links (admin: Social links). An empty URL hides the icon.
  const socials = [
    { name: 'Instagram', icon: Instagram, url: setting('social.instagram') },
    { name: 'Facebook', icon: Facebook, url: setting('social.facebook') },
    { name: 'Telegram', icon: Send, url: setting('social.telegram') },
    { name: 'TikTok', icon: TikTokIcon, url: setting('social.tiktok') },
  ].filter((s) => s.url);

  return (
    <footer className="bg-[#0a0a0a] text-white pt-20 pb-10 border-t border-neutral-800 mt-auto">
      {/* Top Section - Newsletter (admin: Footer → Show newsletter block) */}
      {setting('footer.newsletter.enabled') && (
      <div className="max-w-[1400px] mx-auto px-4 md:px-8 mb-24 grid md:grid-cols-2 gap-12 items-end">
        <div>
          <p className="label-mono text-xs text-neutral-400 mb-6 tracking-widest uppercase">— {t("Newsletter", "ព្រឹត្តិបត្រ", "footer.newsletter")}</p>
          <h2 className="font-display text-4xl md:text-5xl lg:text-6xl tracking-[-0.04em] leading-tight mb-6">
            {t("JOIN", "ចូលរួមជាមួយ", "footer.join")}<br/>{storeName}.
          </h2>
          <p className="text-neutral-400 text-sm max-w-md leading-relaxed">
            {t("Be the first to hear about new products and offers.", "ទទួលបានព័ត៌មានមុនគេអំពីផលិតផលថ្មី និងការផ្តល់ជូនពិសេស។", "footer.be_the_first_to_hear_about")}
          </p>
        </div>
        {/* Sign-ups go to the store's Telegram contact thread, like contact messages (lib/contact-requests.js). */}
        <div>
          {nlState === 'done' ? (
            <p role="status" className="border-b border-neutral-700 py-4 label-mono text-xs text-white">
              — {t("Thank you. You're on the list.", "សូមអរគុណ។ អ្នកបានចុះឈ្មោះរួចហើយ។", "footer.newsletter_thanks")}
            </p>
          ) : (
            <form onSubmit={subscribe} className="relative">
              <input
                type="email"
                required
                autoComplete="email"
                value={nlEmail}
                onChange={(e) => setNlEmail(e.target.value)}
                disabled={nlState === 'sending'}
                aria-label={t("Email address", "អាសយដ្ឋានអ៊ីមែល", "footer.newsletter_email_label")}
                placeholder={t("your@email.com", "your@email.com", "footer.newsletter_placeholder")}
                className="w-full bg-transparent border-b border-neutral-700 focus:border-white py-4 pr-32 outline-none font-mono text-sm text-white placeholder:text-neutral-400 transition-colors"
              />
              <button type="submit" disabled={nlState === 'sending'} className="absolute right-0 top-1/2 -translate-y-1/2 label-mono text-xs tracking-widest uppercase flex items-center gap-2 hover:opacity-70 transition-opacity disabled:opacity-50">
                {nlState === 'sending' ? <Loader2 size={14} className="animate-spin" /> : <>{t("Subscribe", "ចុះឈ្មោះ", "footer.subscribe")} <ArrowRight size={14} /></>}
              </button>
            </form>
          )}
          {nlState === 'error' && (
            <p role="alert" className="label-mono text-[10px] text-red-400 mt-3">{t("Could not sign you up. Please try again.", "មិនអាចចុះឈ្មោះបានទេ។ សូមព្យាយាមម្តងទៀត។", "footer.newsletter_failed")}</p>
          )}
        </div>
      </div>
      )}

      {/* Middle Section - Links */}
      <div className="max-w-[1400px] mx-auto px-4 md:px-8 grid grid-cols-1 md:grid-cols-4 gap-12 pb-16 border-b border-neutral-800">
        
        {/* Column 1: Brand Info */}
        <div className="md:col-span-1">
          {/* The logo is dark; brightness-0 + invert shows it white on the black footer */}
          <img src={setting('store.logo')} alt={storeName} className="h-7 w-auto object-contain mb-5 brightness-0 invert" />
          <p className="text-neutral-400 text-sm leading-relaxed max-w-xs">
            {t("Beauty and skincare, curated by NOIR MTD.", "ផលិតផលសម្ផស្ស និងថែរក្សាស្បែក ជ្រើសរើសដោយ NOIR MTD។", "footer.beauty_and_skincare_curated_by_noir")}
          </p>
        </div>
        
        {/* Column 2: Shop */}
        <div>
          <h4 className="label-mono text-[10px] text-neutral-400 tracking-widest uppercase mb-6">{t("Shop", "ហាង", "footer.shop")}</h4>
          <ul className="space-y-4 text-sm text-neutral-300">
            <li><Link to="/shop" className="hover:text-white transition-colors">{t("All Products", "ផលិតផលទាំងអស់", "footer.all_products")}</Link></li>
            <li><Link to="/shop?filter=new" className="hover:text-white transition-colors">{t("New Arrivals", "ផលិតផលថ្មី", "footer.new_arrivals")}</Link></li>
            <li><Link to="/shop?filter=best" className="hover:text-white transition-colors">{t("Best Sellers", "លក់ដាច់បំផុត", "footer.best_sellers")}</Link></li>
          </ul>
        </div>

        {/* Column 3: House & Contact */}
        <div>
          <h4 className="label-mono text-[10px] text-neutral-400 tracking-widest uppercase mb-6">{t("Company", "ក្រុមហ៊ុន", "footer.company")}</h4>
          <ul className="space-y-4 text-sm text-neutral-300">
            <li><Link to="/about" className="hover:text-white transition-colors">{t("About", "អំពីយើង", "footer.about")}</Link></li>
            <li><Link to="/contact" className="hover:text-white transition-colors">{t("Contact", "ទំនាក់ទំនង", "footer.contact")}</Link></li>
            <li><Link to="/wholesale" className="hover:text-white transition-colors">{t("Wholesale", "ការលក់ដុំ", "footer.wholesale")}</Link></li>
            {/* Syncing Contact Details */}
            <li className="pt-2 font-mono text-xs text-neutral-400">{phone}</li>
            <li className="font-mono text-xs text-neutral-400">{email}</li>
          </ul>
        </div>

        {/* Column 4: Legal */}
        <div>
          <h4 className="label-mono text-[10px] text-neutral-400 tracking-widest uppercase mb-6">{t("Legal", "ច្បាប់", "footer.legal")}</h4>
          <ul className="space-y-4 text-sm text-neutral-300">
            <li><Link to="/legal#privacy" className="hover:text-white transition-colors">{t("Privacy", "ឯកជនភាព", "footer.privacy")}</Link></li>
            <li><Link to="/legal#terms" className="hover:text-white transition-colors">{t("Terms", "លក្ខខណ្ឌ", "footer.terms")}</Link></li>
            <li><Link to="/legal#shipping" className="hover:text-white transition-colors">{t("Shipping", "ការដឹកជញ្ជូន", "footer.shipping")}</Link></li>
            <li><Link to="/legal#returns" className="hover:text-white transition-colors">{t("Returns", "ការប្តូរយកវិញ", "footer.returns")}</Link></li>
          </ul>
        </div>
      </div>

      {/* Bottom Section - Copyright & Socials */}
      <div className="max-w-[1400px] mx-auto px-4 md:px-8 pt-8 flex flex-col md:flex-row items-center justify-between gap-6">
        <p className="label-mono text-[10px] text-neutral-400 tracking-widest uppercase">
          © {new Date().getFullYear()} {storeName} — {t("All Rights Reserved", "រក្សាសិទ្ធិគ្រប់យ៉ាង", "footer.all_rights_reserved")}
        </p>
        
        <div className="flex items-center gap-6 text-neutral-400">
          {socials.map(({ name, icon: Icon, url }) => (
            <a key={name} href={url} target="_blank" rel="noopener noreferrer" className="hover:text-white transition-colors" title={name} aria-label={name}>
              <Icon size={18} />
            </a>
          ))}
        </div>
      </div>
    </footer>
  );
}
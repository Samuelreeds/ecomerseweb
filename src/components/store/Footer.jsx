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
  const logo = setting('store.logo') || '/noir-home/assets/noir.png';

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
    <footer className="noir-store-footer mt-auto bg-white border-t hairline">
      {/* Top Section - Newsletter (admin: Footer → Show newsletter block) */}
      {setting('footer.newsletter.enabled') && (
      <div className="noir-footer-inner grid md:grid-cols-2 gap-6 md:gap-12 items-end mb-10 pb-10 md:mb-14 md:pb-14 border-b hairline">
        <div>
          <p className="label-mono text-xs text-neutral-600 mb-3 tracking-widest uppercase">{t("Newsletter", "ព្រឹត្តិបត្រ", "footer.newsletter")}</p>
          <h2 className="font-display text-4xl md:text-5xl leading-tight mb-3">
            {t("Join", "ចូលរួមជាមួយ", "footer.join")} {storeName}
          </h2>
          <p className="text-neutral-600 text-sm max-w-md leading-relaxed">
            {t("Be the first to hear about new products and offers.", "ទទួលបានព័ត៌មានមុនគេអំពីផលិតផលថ្មី និងការផ្តល់ជូនពិសេស។", "footer.be_the_first_to_hear_about")}
          </p>
        </div>
        {/* Sign-ups go to the store's Telegram contact thread, like contact messages (lib/contact-requests.js). */}
        <div>
          {nlState === 'done' ? (
            <p role="status" className="border-b border-neutral-400 py-4 label-mono text-xs text-black">
              — {t("Thank you. You're on the list.", "សូមអរគុណ។ អ្នកបានចុះឈ្មោះរួចហើយ។", "footer.newsletter_thanks")}
            </p>
          ) : (
            <form onSubmit={subscribe} className="flex flex-wrap gap-x-4 gap-y-1 items-center border-b border-neutral-400 focus-within:border-black">
              <input
                type="email"
                required
                autoComplete="email"
                value={nlEmail}
                onChange={(e) => setNlEmail(e.target.value)}
                disabled={nlState === 'sending'}
                aria-label={t("Email address", "អាសយដ្ឋានអ៊ីមែល", "footer.newsletter_email_label")}
                placeholder={t("your@email.com", "your@email.com", "footer.newsletter_placeholder")}
                className="min-w-0 flex-1 basis-36 bg-transparent py-4 outline-none text-base placeholder:text-neutral-600"
              />
              <button type="submit" disabled={nlState === 'sending'} className="min-h-11 text-sm flex items-center gap-2 hover:opacity-70 transition-opacity disabled:opacity-50">
                {nlState === 'sending' ? <Loader2 size={14} className="animate-spin" /> : <>{t("Subscribe", "ចុះឈ្មោះ", "footer.subscribe")} <ArrowRight size={14} /></>}
              </button>
            </form>
          )}
          {nlState === 'error' && (
            <p role="alert" className="label-mono text-[10px] text-red-700 mt-3">{t("Could not sign you up. Please try again.", "មិនអាចចុះឈ្មោះបានទេ។ សូមព្យាយាមម្តងទៀត។", "footer.newsletter_failed")}</p>
          )}
        </div>
      </div>
      )}

      {/* Middle Section - Links */}
      <div className="noir-footer-inner grid grid-cols-2 md:grid-cols-[1.65fr_1fr_1.35fr_0.8fr] gap-x-5 md:gap-x-8 gap-y-9 pb-10 md:pb-14 border-b hairline">
        
        {/* Column 1: Brand Info */}
        <div className="col-span-full md:col-span-1">
          <Link to="/" className="inline-block mb-4">
            <img src={logo} alt={storeName} className="w-32 md:w-44 max-w-full h-auto object-contain" />
          </Link>
          <p className="text-neutral-600 text-sm leading-relaxed max-w-xs">
            {t("Scented home care from Phnom Penh, Cambodia.", "ផលិតផលថែរក្សាគេហដ្ឋានដែលមានក្លិនក្រអូប ពីរាជធានីភ្នំពេញ ប្រទេសកម្ពុជា។", "footer.beauty_and_skincare_curated_by_noir")}
          </p>
        </div>
        
        {/* Column 2: Shop */}
        <div>
          <h4 className="label-mono text-xs text-neutral-600 tracking-widest uppercase mb-4">{t("Shop", "ហាង", "footer.shop")}</h4>
          <ul className="space-y-3 text-[0.95rem] text-neutral-800">
            <li><Link to="/shop" className="hover:underline underline-offset-4">{t("All Products", "ផលិតផលទាំងអស់", "footer.all_products")}</Link></li>
            <li><Link to="/shop?filter=new" className="hover:underline underline-offset-4">{t("New Arrivals", "ផលិតផលថ្មី", "footer.new_arrivals")}</Link></li>
            <li><Link to="/shop?filter=best" className="hover:underline underline-offset-4">{t("Best Sellers", "លក់ដាច់បំផុត", "footer.best_sellers")}</Link></li>
          </ul>
        </div>

        {/* Column 3: House & Contact */}
        <div className="col-span-full md:col-span-1 order-last md:order-none">
          <h4 className="label-mono text-xs text-neutral-600 tracking-widest uppercase mb-4">{t("Company", "ក្រុមហ៊ុន", "footer.company")}</h4>
          <ul className="space-y-3 text-[0.95rem] text-neutral-800">
            <li><Link to="/about" className="hover:underline underline-offset-4">{t("About", "អំពីយើង", "footer.about")}</Link></li>
            <li><Link to="/contact" className="hover:underline underline-offset-4">{t("Contact", "ទំនាក់ទំនង", "footer.contact")}</Link></li>
            <li><Link to="/wholesale" className="hover:underline underline-offset-4">{t("Wholesale", "ការលក់ដុំ", "footer.wholesale")}</Link></li>
            <li><a href="/noir-home/NOIR_Company_Profile.pdf" target="_blank" rel="noopener noreferrer" className="hover:underline underline-offset-4">{t("Company profile", "ប្រវត្តិក្រុមហ៊ុន", "footer.company_profile")} <span className="text-xs text-neutral-600">PDF</span></a></li>
            <li className="pt-1 text-sm text-neutral-600"><a href={`tel:${String(phone).replace(/[^+0-9]/g, '')}`} className="hover:underline underline-offset-4">{phone}</a></li>
            <li className="text-sm text-neutral-600"><a href={`mailto:${email}`} className="hover:underline underline-offset-4">{email}</a></li>
          </ul>
        </div>

        {/* Column 4: Legal */}
        <div>
          <h4 className="label-mono text-xs text-neutral-600 tracking-widest uppercase mb-4">{t("Legal", "ច្បាប់", "footer.legal")}</h4>
          <ul className="space-y-3 text-[0.95rem] text-neutral-800">
            <li><Link to="/legal#privacy" className="hover:underline underline-offset-4">{t("Privacy", "ឯកជនភាព", "footer.privacy")}</Link></li>
            <li><Link to="/legal#terms" className="hover:underline underline-offset-4">{t("Terms", "លក្ខខណ្ឌ", "footer.terms")}</Link></li>
            <li><Link to="/legal#shipping" className="hover:underline underline-offset-4">{t("Shipping", "ការដឹកជញ្ជូន", "footer.shipping")}</Link></li>
            <li><Link to="/legal#returns" className="hover:underline underline-offset-4">{t("Returns", "ការប្តូរយកវិញ", "footer.returns")}</Link></li>
          </ul>
        </div>
      </div>

      {/* Bottom Section - Copyright & Socials */}
      <div className="noir-footer-inner pt-7 pb-7 flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
        <p className="text-sm text-neutral-600">
          © {new Date().getFullYear()} {storeName} · {t("All Rights Reserved", "រក្សាសិទ្ធិគ្រប់យ៉ាង", "footer.all_rights_reserved")}
        </p>
        
        <div className="flex items-center gap-6 text-neutral-600">
          {socials.map(({ name, icon: Icon, url }) => (
            <a key={name} href={url} target="_blank" rel="noopener noreferrer" className="hover:text-black transition-colors" title={name} aria-label={name}>
              <Icon size={18} />
            </a>
          ))}
        </div>
      </div>
    </footer>
  );
}
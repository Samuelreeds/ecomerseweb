// @ts-nocheck
import React from "react";
import { useSEO } from "@/hooks/useSEO";
import { ArrowRight } from "lucide-react";
import { Image } from "@/components/ui/image";
import Reveal from "@/components/store/Reveal";
import { supabase } from "@/lib/supabase";
import { useQuery } from '@tanstack/react-query';
import { useLocalization } from "@/lib/localization-context";
import { useStoreSettings } from "@/hooks/useStoreSettings";
import SmartLink from "@/components/store/SmartLink";

export default function About() {
  const { t, setting } = /** @type {any} */ (useLocalization());
  useSEO({ title: t("About", "អំពីយើង", "about.seo_title") });
  // Texts come from site_content (t / setting); the skeleton waits for the shared settings load
  const { isLoading } = useStoreSettings();

  // Fetch active events (Now serving as Past Archives)
  const { data: events = [] } = useQuery({
    queryKey: ['store-events'],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('events')
        .select('*')
        .eq('status', true)
        .order('created_at', { ascending: false });
      
      if (error) throw error;
      return data || [];
    },
    staleTime: 5 * 60 * 1000,
  });

  // Text: admin override (site_content) → built-in default.
  // The company story and photograph can still be replaced through Storefront Content.
  const heading = t("About NOIR MTD.", "អំពី NOIR MTD។", "about.heading");
  const text = t("NOIR MTD Co., Ltd. is a home care company based in Phnom Penh, Cambodia. Our first collection pairs a round 500 mL pump bottle with four fruit scents for washing dishes by hand. Choose Green Apple, Lemon, Lychee or Passion.", "NOIR MTD Co., Ltd. ជាក្រុមហ៊ុនផ្គត់ផ្គង់ផលិតផលថែទាំគេហដ្ឋានដែលមានមូលដ្ឋាននៅរាជធានីភ្នំពេញ ប្រទេសកម្ពុជា។ ផលិតផលដំបូងរបស់យើងគឺទឹកលាងចានក្នុងដបមូលមានក្បាលចុច ចំណុះ ៥០០ មីលីលីត្រ មានបួនក្លិន គឺប៉ោមបៃតង ក្រូចឆ្មារលឿង គូលែន និងផាសិន។", "about.text");
  const imageUrl = setting("about.image") || "";

  // Principles: only those filled in are shown; the section hides when none are set.
  const principlesHeading = t("", undefined, "about.principles.heading");
  const principles = [
    { n: "01", t: t("", undefined, "about.principles.1_title"), d: t("", undefined, "about.principles.1_text") },
    { n: "02", t: t("", undefined, "about.principles.2_title"), d: t("", undefined, "about.principles.2_text") },
    { n: "03", t: t("", undefined, "about.principles.3_title"), d: t("", undefined, "about.principles.3_text") },
  ].filter((p) => p.t || p.d);
  const showPrinciples = setting("about.principles.enabled") !== false;

  const ctaHeading = t("Begin the\nritual of discovery.", "ចាប់ផ្តើម\nស្វែងរកផលិតផលរបស់យើង។", "about.cta.heading");
  const ctaButtonText = t("Enter the Collection", "ស្វែងរកផលិតផល", "about.cta.button_text");
  const ctaButtonLink = setting("about.cta.button_link") || "/shop";

  return (
    <div className="bg-background">
      {/* Hero */}
      <section className="grid md:grid-cols-2 min-h-[70vh] border-b hairline">
        <div className="flex flex-col justify-center p-6 md:p-14 border-b md:border-b-0 md:border-r hairline">
          <p className="label-mono text-muted-foreground mb-4">— {t("About", "អំពីយើង", "about.about")}</p>
          
          {isLoading ? (
            <div className="space-y-4 max-w-md">
              <div className="h-16 bg-muted/60 rounded animate-pulse w-3/4"></div>
              <div className="h-16 bg-muted/60 rounded animate-pulse w-1/2"></div>
              <div className="h-4 bg-muted/60 rounded animate-pulse w-full mt-6"></div>
              <div className="h-4 bg-muted/60 rounded animate-pulse w-5/6"></div>
              <div className="h-4 bg-muted/60 rounded animate-pulse w-2/3"></div>
            </div>
          ) : (
            <>
              <h1 className="font-display text-5xl md:text-7xl tracking-[-0.05em] leading-[0.9] whitespace-pre-wrap">
                {heading}
              </h1>
              {text && (
                <p className="text-muted-foreground mt-6 max-w-md text-balance whitespace-pre-wrap">
                  {text}
                </p>
              )}
              <div className="mt-8 flex flex-wrap gap-5 text-sm">
                <a className="underline underline-offset-4" href="/noir-home/NOIR_Company_Profile.pdf" target="_blank" rel="noopener noreferrer">{setting("home.scents.profile")} · PDF</a>
                <SmartLink className="underline underline-offset-4" to="/#scent-finder">{setting("home.scents.finder")}</SmartLink>
              </div>
            </>
          )}
        </div>
        <div className="relative overflow-hidden min-h-[40vh] bg-muted">
          {isLoading ? (
            <div className="w-full h-full bg-muted animate-pulse" />
          ) : imageUrl ? (
            <Image src={imageUrl} alt={setting("store.name")} className="w-full h-full ken-burns" fittingType="cover" />
          ) : null}
        </div>
      </section>

      {/* Pillars (only when set in admin) */}
      {showPrinciples && (isLoading || principles.length > 0) && (
      <section className="py-16 md:py-24">
        <div className="max-w-[1400px] mx-auto px-4 md:px-8">
          <Reveal className="mb-12">
            <p className="label-mono text-muted-foreground mb-3">— {t("Principles", "គោលការណ៍", "about.principles")}</p>
            {isLoading ? (
               <div className="h-12 bg-muted/60 rounded animate-pulse w-64"></div>
            ) : principlesHeading ? (
              <h2 className="font-display text-4xl md:text-6xl tracking-[-0.04em] whitespace-pre-wrap">
                {principlesHeading}
              </h2>
            ) : null}
          </Reveal>
          <div className="grid md:grid-cols-3 gap-px bg-border">
            {principles.map((p, i) => (
              <Reveal key={p.n} delay={i * 90} className="bg-background p-8 md:p-10">
                <p className="font-mono text-sm text-muted-foreground mb-6">{p.n}</p>
                {isLoading ? (
                  <div className="space-y-3">
                    <div className="h-6 bg-muted/60 rounded animate-pulse w-3/4"></div>
                    <div className="h-4 bg-muted/60 rounded animate-pulse w-full mt-4"></div>
                    <div className="h-4 bg-muted/60 rounded animate-pulse w-5/6"></div>
                  </div>
                ) : (
                  <>
                    <h3 className="font-display text-2xl tracking-[-0.04em] mb-4">{p.t}</h3>
                    <p className="text-sm text-muted-foreground leading-relaxed whitespace-pre-wrap">{p.d}</p>
                  </>
                )}
              </Reveal>
            ))}
          </div>
        </div>
      </section>
      )}

      {/* Dynamic Events (Archive) */}
      {setting("about.archive.enabled") !== false && events.length > 0 && (
        <section className="py-16 md:py-24 border-t hairline">
          <div className="max-w-[1400px] mx-auto px-4 md:px-8">
            <Reveal className="mb-12">
              <p className="label-mono text-muted-foreground mb-3">— {t("Archive", "បណ្ណសារ", "about.archive")}</p>
              <h2 className="font-display text-4xl md:text-6xl tracking-[-0.04em]">{t("Past Exhibitions & Pop-Ups.", "ព្រឹត្តិការណ៍ និងការតាំងពិព័រណ៍កន្លងមក។", "about.past_exhibitions_and_pop_ups")}</h2>
            </Reveal>
            <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-8 md:gap-12">
              {events.map((ev, i) => (
                <Reveal key={ev.id} delay={i * 80} className="group cursor-pointer">
                  {/* CHANGED: aspect-[4/3] is now aspect-[4/5] to perfectly fit 2160x2700 px */}
                  <div className="aspect-[4/5] bg-muted mb-6 overflow-hidden relative border hairline">
                    {ev.image_url ? (
                      <Image src={ev.image_url} alt={ev.title} className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-700" fittingType="cover" />
                    ) : (
                      <div className="w-full h-full flex items-center justify-center bg-slate-50 text-slate-400">{t("NO IMAGE", "គ្មានរូបភាព", "about.no_image")}</div>
                    )}
                  </div>
                  
                  {(ev.event_date || ev.location) && (
                    <div className="flex items-center gap-3 text-[11px] font-mono text-muted-foreground mb-3 uppercase tracking-wider">
                      {ev.event_date && <span>{ev.event_date}</span>}
                      {ev.event_date && ev.location && <span>·</span>}
                      {ev.location && <span>{ev.location}</span>}
                    </div>
                  )}
                  
                  <h3 className="font-display text-2xl tracking-[-0.03em] mb-3">{ev.title}</h3>
                  <p className="text-sm text-muted-foreground line-clamp-3 leading-relaxed whitespace-pre-wrap">{ev.description}</p>
                </Reveal>
              ))}
            </div>
          </div>
        </section>
      )}

      {/* CTA */}
      {setting("about.cta.enabled") !== false && (
      <section className="border-t hairline py-20 md:py-32 text-center px-6">
        <Reveal>
          {isLoading ? (
            <div className="flex flex-col items-center">
              <div className="h-16 bg-muted/60 rounded animate-pulse w-full max-w-lg mb-2"></div>
              <div className="h-16 bg-muted/60 rounded animate-pulse w-full max-w-sm"></div>
            </div>
          ) : (
            <h2 className="font-display text-4xl md:text-7xl tracking-[-0.05em] leading-[0.95] whitespace-pre-wrap">
              {ctaHeading}
            </h2>
          )}
          <SmartLink to={ctaButtonLink} className="inline-flex items-center gap-2 mt-10 label-mono border-b border-foreground pb-1 hover:gap-3 transition-all">
            {ctaButtonText} <ArrowRight size={14} />
          </SmartLink>
        </Reveal>
      </section>
      )}
    </div>
  );
}
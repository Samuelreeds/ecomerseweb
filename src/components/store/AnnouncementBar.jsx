// @ts-nocheck
import React, { useEffect, useState } from "react";
import { useLocalization } from "@/lib/localization-context";
import SmartLink from "@/components/store/SmartLink";
import CampaignCountdown from "@/components/store/CampaignCountdown";
import { usePromotions } from "@/lib/promotions";

/**
 * Thin bar above the header. Shows live campaigns marked "Announce it" (admin → Campaigns), with a
 * countdown when set, plus the message from the admin portal (Announcement bar). Several messages
 * take turns every few seconds.
 */
export default function AnnouncementBar() {
  const { setting, language } = /** @type {any} */ (useLocalization());
  const promos = usePromotions();

  const messages = [
    ...promos.filter((p) => p.announce).map((p) => ({
      key: p.id,
      text: language === "KH" && String(p.announce_text_km || "").trim() ? p.announce_text_km : p.announce_text,
      link: p.announce_link,
      endsAt: p.show_countdown ? p.ends_at : null,
    })),
    ...(setting("announcement.enabled") && setting("announcement.text")
      ? [{ key: "site", text: setting("announcement.text"), link: setting("announcement.link"), endsAt: null }]
      : []),
  ].filter((m) => m.text);

  const [index, setIndex] = useState(0);
  useEffect(() => {
    if (messages.length < 2) return;
    const id = setInterval(() => setIndex((i) => i + 1), 6000);
    return () => clearInterval(id);
  }, [messages.length]);

  if (messages.length === 0) return null;
  const m = messages[index % messages.length];

  const cls = "block w-full bg-foreground text-background text-center label-mono text-[10px] md:text-[11px] tracking-widest px-4 py-2.5";
  const body = (
    <span key={m.key} className="animate-in fade-in duration-500">
      {m.text}
      {m.endsAt && <> · <CampaignCountdown endsAt={m.endsAt} /></>}
    </span>
  );
  return m.link ? (
    <SmartLink to={m.link} className={`${cls} hover:opacity-90 transition-opacity`}>{body}</SmartLink>
  ) : (
    <div className={cls} aria-live="polite">{body}</div>
  );
}

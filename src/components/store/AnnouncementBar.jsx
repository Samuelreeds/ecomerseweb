import React from "react";
import { useLocalization } from "@/lib/localization-context";
import SmartLink from "@/components/store/SmartLink";

/** Thin bar above the header. Turned on and written in the admin portal (Announcement bar). */
export default function AnnouncementBar() {
  const { setting } = /** @type {any} */ (useLocalization());
  const text = setting("announcement.text");
  const link = setting("announcement.link");

  if (!setting("announcement.enabled") || !text) return null;

  const cls = "block w-full bg-foreground text-background text-center label-mono text-[10px] md:text-[11px] tracking-widest px-4 py-2.5";
  return link ? (
    <SmartLink to={link} className={`${cls} hover:opacity-90 transition-opacity`}>{text}</SmartLink>
  ) : (
    <div className={cls}>{text}</div>
  );
}

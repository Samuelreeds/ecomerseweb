// @ts-nocheck
import React from "react";
import { useLocalization } from "@/lib/localization-context";
import { useNow, formatCountdown } from "@/lib/promotions";

/** "Ends in 2d 04h" for a campaign; ticks on its own so the page around it does not re-render. */
export default function CampaignCountdown({ endsAt, className = "" }) {
  const { t } = useLocalization();
  const now = useNow(1000);
  const left = formatCountdown(endsAt, now, t);
  if (!left) return null;
  return <span className={className}>{t("Ends in {time}", "បញ្ចប់ក្នុង {time}", "promo.ends_in", { time: left })}</span>;
}

"use client";
import { useT } from "@/i18n/client";

export function PhotoCredit({ credit }: { credit: string }) {
  const { t } = useT();
  return <span className="absolute bottom-0.5 right-2 text-[10px] text-white/80">{t("Photo: {credit}", { credit })}</span>;
}

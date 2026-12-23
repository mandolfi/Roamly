"use client";
import Link from "next/link";
import { useT } from "@/i18n/client";

export function PrintBar({ back }: { back: string }) {
  const { t } = useT();
  return (
    <div className="sticky top-0 z-10 flex items-center justify-between border-b border-line bg-white px-4 py-2 text-[13px] print:hidden">
      <Link href={back} className="text-blue2 underline">← {t("Back to the trip")}</Link>
      <span className="text-muted">{t("In the print window choose “Save as PDF”.")}</span>
      <button onClick={() => window.print()} className="rounded-md bg-blue px-3 py-1.5 font-semibold text-white">{t("Print / Save PDF")}</button>
    </div>
  );
}

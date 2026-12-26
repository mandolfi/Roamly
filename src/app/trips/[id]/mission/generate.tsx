"use client";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { Button, inputCls, Notice } from "@/components/ui";
import { agentAction } from "@/app/trips/actions";
import { useT } from "@/i18n/client";
import { LOCALES, msg, type Locale } from "@/i18n/core";

const LANG_NAME: Record<Locale, string> = { en: msg("English"), it: msg("Italian"), de: msg("German") };

/** Writes the kids' Mission, in the language the children read (by default the app's). */
export function GenerateMission({ tripId, defaultLang, again }: { tripId: string; defaultLang: Locale; again?: boolean }) {
  const { t } = useT();
  const [lang, setLang] = useState<Locale>(defaultLang);
  const [pending, start] = useTransition();
  const [err, setErr] = useState<string | null>(null);
  const router = useRouter();
  const run = () => start(async () => {
    const r = await agentAction(tripId, "mission", undefined, undefined, lang);
    if (r.ok) router.refresh();
    else setErr(r.error === "agent" ? r.message ?? t("The agent did not answer.") : r.error === "paywall" ? t("This needs the Year Pass or the Single trip.") : t("Not available."));
  });
  const picker = (
    <label className="inline-flex items-center gap-2">
      {t("Language of the Mission")}
      <select className={`${inputCls} w-auto!`} value={lang} onChange={(e) => setLang(e.target.value as Locale)} disabled={pending}>
        {LOCALES.map((l) => <option key={l} value={l}>{t(LANG_NAME[l])}</option>)}
      </select>
    </label>
  );
  if (again) {
    return (
      <div className="mx-auto flex max-w-[210mm] flex-wrap items-center justify-end gap-2 px-4 py-2 text-[13px] print:hidden">
        {picker}
        <Button disabled={pending} onClick={run}>{pending ? t("Writing the Mission… (up to a minute)") : t("Write it again")}</Button>
        {err && <Notice>{err}</Notice>}
      </div>
    );
  }
  return (
    <div className="mx-auto max-w-md space-y-4 py-16 text-center text-sm">
      <p>{t("The agent writes the Mission about your real trip: stops, challenges, a quiz and first words in the local language.")}</p>
      <div>{picker}</div>
      <Button variant="primary" disabled={pending} onClick={run}>{pending ? t("Writing the Mission… (up to a minute)") : t("Create the Mission")}</Button>
      {err && <div className="mt-3"><Notice>{err}</Notice></div>}
    </div>
  );
}

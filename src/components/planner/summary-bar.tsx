"use client";
import type { YearSummary } from "@/domain/planner/summary";
import { useT } from "@/i18n/client";

export function SummaryBar({ s, annualBudget }: { s: YearSummary; annualBudget?: number }) {
  const { t, f } = useT();
  return (
    <div className="grid grid-cols-2 border-b border-line bg-white md:grid-cols-[repeat(auto-fit,minmax(150px,1fr))]">
      {s.adults.map((a) => (
        <div key={a.id} className="border-r border-line px-4 py-3">
          <b className={`block text-xl ${a.used > a.available ? "text-hol" : ""}`}>{a.used} / {a.available}</b>
          <span className="text-xs text-muted">{t("Leave used by {name}", { name: a.name })}</span>
          <div className="mt-1.5 h-1.5 overflow-hidden rounded bg-weekend">
            <i className={`block h-full ${a.used > a.available ? "bg-hol" : "bg-green"}`} style={{ width: `${Math.min(100, (a.used / Math.max(1, a.available)) * 100)}%` }} />
          </div>
        </div>
      ))}
      <div className="border-r border-line px-4 py-3">
        <b className="block text-xl">{s.travelDays}</b>
        <span className="text-xs text-muted">{t("Days travelling · {n} for each leave day", { n: s.daysPerLeave })}</span>
      </div>
      <div className="border-r border-line px-4 py-3">
        <b className={`block text-xl ${s.schoolDaysMissed ? "text-hol" : "text-green"}`}>{s.schoolDaysMissed}</b>
        <span className="text-xs text-muted">{t("School days lost")}</span>
      </div>
      <div className="px-4 py-3">
        <b className="block text-xl">{f.euro(s.planned)}</b>
        <span className="text-xs text-muted">
          {annualBudget ? t("Planned, of {budget}", { budget: f.euro(annualBudget) }) : t("Planned")} · {t("{amount} booked", { amount: f.euro(s.booked) })}
        </span>
      </div>
    </div>
  );
}

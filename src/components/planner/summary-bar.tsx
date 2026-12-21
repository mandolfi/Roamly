import type { YearSummary } from "@/domain/planner/summary";
import { euro } from "@/components/ui";

export function SummaryBar({ s, annualBudget }: { s: YearSummary; annualBudget?: number }) {
  return (
    <div className="grid grid-cols-2 border-b border-line bg-white md:grid-cols-[repeat(auto-fit,minmax(150px,1fr))]">
      {s.adults.map((a) => (
        <div key={a.id} className="border-r border-line px-4 py-3">
          <b className={`block text-xl ${a.used > a.available ? "text-hol" : ""}`}>{a.used} / {a.available}</b>
          <span className="text-xs text-muted">Ferie {a.name} usate</span>
          <div className="mt-1.5 h-1.5 overflow-hidden rounded bg-weekend">
            <i className={`block h-full ${a.used > a.available ? "bg-hol" : "bg-green"}`} style={{ width: `${Math.min(100, (a.used / Math.max(1, a.available)) * 100)}%` }} />
          </div>
        </div>
      ))}
      <div className="border-r border-line px-4 py-3">
        <b className="block text-xl">{s.travelDays}</b>
        <span className="text-xs text-muted">Giorni di viaggio · {s.daysPerLeave} per ogni giorno di ferie</span>
      </div>
      <div className="border-r border-line px-4 py-3">
        <b className={`block text-xl ${s.schoolDaysMissed ? "text-hol" : "text-green"}`}>{s.schoolDaysMissed}</b>
        <span className="text-xs text-muted">Giorni di scuola persi</span>
      </div>
      <div className="px-4 py-3">
        <b className="block text-xl">{euro(s.planned)}</b>
        <span className="text-xs text-muted">
          Previsto{annualBudget ? ` su ${euro(annualBudget)}` : ""} · {euro(s.booked)} prenotati
        </span>
      </div>
    </div>
  );
}

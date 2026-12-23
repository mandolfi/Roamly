"use client";
import clsx from "clsx";
import { useState, useTransition } from "react";
import { Button, Card, inputCls, Notice } from "@/components/ui";
import { useT } from "@/i18n/client";
import { TYPE_LABEL } from "@/lib/format";
import type { ProposalView } from "@/server/year-proposal";
import { acceptYearAction, proposeYearAction } from "../../plan-actions";

export function YearPlan({ year, view, agentOn }: { year: number; view: ProposalView; agentOn: boolean }) {
  const { t, f } = useT();
  const [pick, setPick] = useState<Record<string, string>>({});
  const [skipped, setSkipped] = useState<Set<string>>(new Set());
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [pending, start] = useTransition();

  const chosen = view.rows.map((r) => {
    const option = r.options.find((o) => o.id === pick[r.periodId]) ?? r.options.find((o) => o.id === r.suggested) ?? r.options[0];
    return { row: r, option, keep: !skipped.has(r.periodId) };
  });
  const kept = chosen.filter((c) => c.keep);
  const used = view.adults.map((a) => ({ ...a, total: a.used + kept.reduce((s, c) => s + (c.option.leave[a.id] ?? 0), 0) }));
  const money = view.planned + kept.reduce((s, c) => s + c.option.budget, 0);

  const run = (key: string, fn: () => Promise<{ ok: boolean; message?: string }>) => {
    setBusy(key);
    setError(null);
    start(async () => {
      const r = await fn();
      if (r && !r.ok) setError(r.message ?? null);
      setBusy(null);
    });
  };

  return (
    <div className="space-y-3">
      {error && <Notice>{error}</Notice>}
      {view.rows.length === 0 && (
        <Card className="p-4">
          <Button variant="primary" disabled={pending || !agentOn} onClick={() => run("all", () => proposeYearAction(year))}>
            {busy === "all" ? t("Searching… (up to a minute)") : t("Propose my year")}
          </Button>
        </Card>
      )}
      {chosen.map(({ row, option, keep }) => (
        <Card key={row.periodId} className={clsx("flex flex-wrap gap-3 p-4 text-[13px]", !keep && "opacity-50")}>
          <div className="min-w-0 flex-1 space-y-1">
            <p className="text-xs font-semibold uppercase tracking-wide text-muted">{row.period} · {t(TYPE_LABEL[row.type])}</p>
            <p className="text-base font-extrabold">{row.card.name} <span className="text-xs font-normal text-muted">{row.card.country}</span></p>
            <p>{row.card.why}</p>
            <div className="flex flex-wrap items-center gap-2">
              <select aria-label={t("Dates")} className={clsx(inputCls, "w-auto")} value={option.id} onChange={(e) => setPick({ ...pick, [row.periodId]: e.target.value })}>
                {row.options.map((o) => <option key={o.id} value={o.id}>{o.label}: {f.range(o.from, o.to)}</option>)}
              </select>
              <span className="text-muted">{view.adults.map((a) => `${a.name}: ${option.leave[a.id] ?? 0}`).join(" · ")} · ~{f.euro(option.budget)}</span>
            </div>
          </div>
          <div className="flex items-start gap-1.5">
            <Button onClick={() => setSkipped((s) => { const n = new Set(s); if (n.has(row.periodId)) n.delete(row.periodId); else n.add(row.periodId); return n; })}>{keep ? t("Skip") : t("Keep")}</Button>
            <Button disabled={pending} onClick={() => run(row.periodId, () => proposeYearAction(year, row.periodId))}>{busy === row.periodId ? t("Searching…") : t("Change")}</Button>
          </div>
        </Card>
      ))}
      {view.rows.length > 0 && (
        <Card className="space-y-2 p-4 text-[13px]">
          {used.map((a) => (
            <p key={a.id} className={a.total > a.available ? "font-bold text-hol" : ""}>{t("Leave used by {name}", { name: a.name })}: {a.total} / {a.available}</p>
          ))}
          <p className={view.annualBudget && money > view.annualBudget ? "font-bold text-hol" : ""}>
            {view.annualBudget ? t("Planned, of {budget}", { budget: f.euro(view.annualBudget) }) : t("Budget")}: {f.euro(money)}
          </p>
          <div className="flex flex-wrap gap-2">
            <Button variant="primary" disabled={pending || !kept.length} onClick={() => run("accept", () => acceptYearAction(year, kept.map((c) => ({ periodId: c.row.periodId, variantId: c.option.id }))))}>{t("Accept the plan")}</Button>
            <Button disabled={pending || !agentOn} onClick={() => run("all", () => proposeYearAction(year))}>{busy === "all" ? t("Searching… (up to a minute)") : t("Propose again")}</Button>
          </div>
        </Card>
      )}
    </div>
  );
}

"use client";
import { useState, useTransition } from "react";
import { COUNTRIES, REGIONS, type Country } from "@/domain/calendar/regions";
import type { Attends, TripType } from "@/domain/household/types";
import { Button, Field, inputCls, Notice } from "@/components/ui";
import { useT } from "@/i18n/client";
import { msg } from "@/i18n/core";
import { TYPE_LABEL } from "@/lib/format";
import { completeOnboarding, type OnboardingInput } from "./actions";

const STEPS = [msg("Home"), msg("Family"), msg("Leave"), msg("School"), msg("Trips")] as const;
const TYPES = Object.entries(TYPE_LABEL) as Array<[TripType, string]>;
const ATTENDS: Array<[Attends, string]> = [["school", msg("School")], ["kita", msg("Kita / nursery")], ["hort", msg("Hort / after-school")], ["none", msg("None")]];

type A = OnboardingInput["adults"][number];
type C = OnboardingInput["children"][number];

export function Wizard({ locale }: { locale: OnboardingInput["locale"] }) {
  const { t, f } = useT();
  const [step, setStep] = useState(0);
  const [country, setCountry] = useState<Country>("DE");
  const [d, setD] = useState<OnboardingInput>({
    name: "", regionCode: "DE-BY", homeCity: "", visited: "", preferredTypes: ["citta"], locale,
    adults: [{ name: "", leavePerYear: 30, carryOver: 0, workDays: [1, 2, 3, 4, 5] }],
    children: [],
  });
  const [error, setError] = useState<string>();
  const [pending, start] = useTransition();
  const set = <K extends keyof OnboardingInput>(k: K, v: OnboardingInput[K]) => setD((x) => ({ ...x, [k]: v }));
  const setAdult = (i: number, p: Partial<A>) => set("adults", d.adults.map((a, j) => (j === i ? { ...a, ...p } : a)));
  const setChild = (i: number, p: Partial<C>) => set("children", d.children.map((c, j) => (j === i ? { ...c, ...p } : c)));

  const missing = (i: number) =>
    i === 0 && d.homeCity.trim().length < 2 ? t("Write the town you leave from: it is needed for distances and travel times.")
    : i === 1 && d.adults.length === 0 ? t("Add at least one adult.")
    : null;
  /** Moves to step `to`, stopping at the first earlier step that still misses something. */
  const go = (to: number) => {
    for (let i = 0; i < to; i++) {
      const m = missing(i);
      if (m) { setStep(i); setError(m); return; }
    }
    setError(undefined);
    setStep(to);
  };
  const submit = () => {
    const bad = [0, 1].map(missing).find(Boolean);
    if (bad) { go(STEPS.length - 1); return; }
    send();
  };
  const send = () => start(async () => {
    const r = await completeOnboarding(d);
    if (r?.error) setError(r.error);
  });

  return (
    <div>
      <ol className="mb-6 flex flex-wrap gap-2 text-[13px]">
        {STEPS.map((s, i) => (
          <li key={s}>
            <button type="button" onClick={() => go(i)} aria-current={i === step ? "step" : undefined}
              className={`rounded-md border px-2.5 py-1 ${i === step ? "border-blue bg-blue text-white" : i < step ? "border-green bg-green-soft text-[#1d5e4a] hover:border-green" : "border-line text-muted hover:border-blue2 hover:text-ink"}`}>
              {i + 1}. {t(s)}
            </button>
          </li>
        ))}
      </ol>

      {step === 0 && (
        <div className="space-y-4">
          <Field label={t("What should we call your family in the plan?")} hint={t("Optional, for example “The Smiths”.")}>
            <input className={inputCls} value={d.name} onChange={(e) => set("name", e.target.value)} />
          </Field>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label={t("Country")}>
              <select className={inputCls} value={country} onChange={(e) => {
                const c = e.target.value as Country;
                setCountry(c);
                set("regionCode", REGIONS.find((r) => r.country === c)!.code);
              }}>
                {(Object.keys(COUNTRIES) as Country[]).map((c) => <option key={c} value={c}>{t(COUNTRIES[c])}</option>)}
              </select>
            </Field>
            <Field label={t("Region / state")} hint={t("Sets public holidays and school holidays.")}>
              <select className={inputCls} value={d.regionCode} onChange={(e) => set("regionCode", e.target.value)}>
                {REGIONS.filter((r) => r.country === country).map((r) => <option key={r.code} value={r.code}>{r.name}</option>)}
              </select>
            </Field>
          </div>
          <Field label={t("Home town")} hint={t("Needed for distances and travel times.")}>
            <input className={inputCls} value={d.homeCity} placeholder={t("e.g. Munich")} onChange={(e) => { set("homeCity", e.target.value); setError(undefined); }} />
          </Field>
        </div>
      )}

      {step === 1 && (
        <div className="space-y-5">
          <div>
            <h3 className="mb-2 font-bold">{t("Adults")}</h3>
            {d.adults.map((a, i) => (
              <div key={i} className="mb-2 flex gap-2">
                <input className={inputCls} placeholder={t("Name of adult {n}", { n: i + 1 })} value={a.name} onChange={(e) => setAdult(i, { name: e.target.value })} />
                {d.adults.length > 1 && <Button type="button" onClick={() => set("adults", d.adults.filter((_, j) => j !== i))}>{t("Remove")}</Button>}
              </div>
            ))}
            {d.adults.length < 4 && <Button type="button" onClick={() => set("adults", [...d.adults, { name: "", leavePerYear: 30, carryOver: 0, workDays: [1, 2, 3, 4, 5] }])}>+ {t("Adult")}</Button>}
          </div>
          <div>
            <h3 className="mb-2 font-bold">{t("Children")}</h3>
            {d.children.map((c, i) => (
              <div key={i} className="mb-2 grid grid-cols-[1fr_110px_auto] gap-2">
                <input className={inputCls} placeholder={t("Name of child {n}", { n: i + 1 })} value={c.name} onChange={(e) => setChild(i, { name: e.target.value })} />
                <input className={inputCls} type="number" aria-label={t("Year of birth")} value={c.birthYear} onChange={(e) => setChild(i, { birthYear: Number(e.target.value) })} />
                <Button type="button" onClick={() => set("children", d.children.filter((_, j) => j !== i))}>{t("Remove")}</Button>
              </div>
            ))}
            <Button type="button" onClick={() => set("children", [...d.children, { name: "", birthYear: new Date().getFullYear() - 8, attends: "school", canSkip: false }])}>+ {t("Child")}</Button>
            <p className="mt-2 text-xs text-muted">{t("Name and year of birth are enough: they adapt the suggestions to their age.")}</p>
          </div>
        </div>
      )}

      {step === 2 && (
        <div className="space-y-4">
          {d.adults.map((a, i) => (
            <div key={i} className="rounded-md border border-line p-3">
              <h3 className="mb-3 font-bold">{a.name || t("Adult {n}", { n: i + 1 })}</h3>
              <div className="grid gap-3 sm:grid-cols-2">
                <Field label={t("Leave days per year")}>
                  <input className={inputCls} type="number" min={0} value={a.leavePerYear} onChange={(e) => setAdult(i, { leavePerYear: Number(e.target.value) })} />
                </Field>
                <Field label={t("Carried over from last year")}>
                  <input className={inputCls} type="number" min={0} step={0.5} value={a.carryOver} onChange={(e) => setAdult(i, { carryOver: Number(e.target.value) })} />
                </Field>
              </div>
              <div className="mt-3">
                <span className="mb-1 block text-[13px] font-semibold">{t("Working days")}</span>
                <div className="flex flex-wrap gap-1">
                  {f.weekdays.map((l, k) => {
                    const n = k + 1;
                    const on = a.workDays.includes(n);
                    return (
                      <button type="button" key={n} onClick={() => setAdult(i, { workDays: on ? a.workDays.filter((x) => x !== n) : [...a.workDays, n].sort() })}
                        className={`rounded-md border px-2 py-1 text-xs font-semibold ${on ? "border-green bg-green-soft text-[#1d5e4a]" : "border-line text-muted"}`}>{l}</button>
                    );
                  })}
                </div>
              </div>
            </div>
          ))}
          <p className="text-xs text-muted">{t("Company closures and half days can be added later, in the family settings.")}</p>
        </div>
      )}

      {step === 3 && (
        <div className="space-y-3">
          {d.children.length === 0 && <Notice tone="info">{t("No children added: the planner will use your region’s long weekends and public holidays.")}</Notice>}
          {d.children.map((c, i) => (
            <div key={i} className="rounded-md border border-line p-3">
              <h3 className="mb-2 font-bold">{c.name || t("Child {n}", { n: i + 1 })}</h3>
              <div className="flex flex-wrap gap-1">
                {ATTENDS.map(([v, l]) => (
                  <button type="button" key={v} onClick={() => setChild(i, { attends: v, canSkip: v !== "school" })}
                    className={`rounded-md border px-2 py-1 text-xs font-semibold ${c.attends === v ? "border-green bg-green-soft text-[#1d5e4a]" : "border-line text-muted"}`}>{t(l)}</button>
                ))}
              </div>
              {(c.attends === "kita" || c.attends === "hort") && (
                <label className="mt-2 flex items-center gap-2 text-[13px]">
                  <input type="checkbox" checked={c.canSkip} onChange={(e) => setChild(i, { canSkip: e.target.checked })} />
                  {t("Can miss a few days (closures are added later in the planner)")}
                </label>
              )}
              {c.attends === "school" && <p className="mt-2 text-xs text-muted">{t("We use the region’s official school calendar. No suggestion will make them miss school days.")}</p>}
            </div>
          ))}
        </div>
      )}

      {step === 4 && (
        <div className="space-y-4">
          <div>
            <span className="mb-1 block text-[13px] font-semibold">{t("What holidays do you like?")}</span>
            <div className="flex flex-wrap gap-1">
              {TYPES.map(([v, l]) => {
                const on = d.preferredTypes.includes(v);
                return <button type="button" key={v} onClick={() => set("preferredTypes", on ? d.preferredTypes.filter((x) => x !== v) : [...d.preferredTypes, v])}
                  className={`rounded-md border px-2 py-1 text-xs font-semibold ${on ? "border-green bg-green-soft text-[#1d5e4a]" : "border-line text-muted"}`}>{t(l)}</button>;
              })}
            </div>
          </div>
          <Field label={t("Where have you been already?")} hint={t("Cities or regions, comma separated. The agent will mark them as “visited”.")}>
            <textarea className={inputCls} rows={3} value={d.visited} onChange={(e) => set("visited", e.target.value)} placeholder={t("Rome, Prague, Budapest, Copenhagen…")} />
          </Field>
          <Field label={t("Rough budget for the year’s holidays (€)")} hint={t("Optional.")}>
            <input className={inputCls} type="number" min={0} value={d.annualBudget ?? ""} onChange={(e) => set("annualBudget", e.target.value ? Number(e.target.value) : undefined)} />
          </Field>
        </div>
      )}

      {error && <div className="mt-4"><Notice>{error}</Notice></div>}
      <div className="mt-8 flex justify-between">
        <Button type="button" disabled={step === 0} onClick={() => go(step - 1)}>{t("Back")}</Button>
        {step < STEPS.length - 1 ? (
          <Button type="button" variant="primary" onClick={() => go(step + 1)}>{t("Next")}</Button>
        ) : (
          <Button type="button" variant="primary" disabled={pending} onClick={submit}>{pending ? t("Saving…") : t("Create our year")}</Button>
        )}
      </div>
    </div>
  );
}

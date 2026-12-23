"use client";
import { useState, useTransition } from "react";
import { Button, Card, Field, inputCls, Notice } from "@/components/ui";
import type { Range } from "@/domain/calendar/dates";
import type { HouseholdPatch } from "@/domain/household/schema";
import type { Household, TripType } from "@/domain/household/types";
import { useT } from "@/i18n/client";
import { msg } from "@/i18n/core";
import { TYPE_LABEL } from "@/lib/format";
import { saveHouseholdAction } from "./actions";

const ATTENDS = { school: msg("School"), kita: msg("Kita / nursery"), hort: msg("Hort / after-school"), none: msg("None") } as const;
const TYPES = Object.keys(TYPE_LABEL) as TripType[];
const num = (v: string) => (v.trim() === "" ? 0 : Number(v.replace(",", ".")));

export function FamilyForm({ household, regions, countries }: { household: Household; regions: Array<{ code: string; name: string; country: string }>; countries: Array<{ code: string; name: string }> }) {
  const { t, f } = useT();
  const [h, setH] = useState<HouseholdPatch>({
    name: household.name, regionCode: household.regionCode, homeCity: household.homeCity, locale: household.locale,
    adults: household.adults, children: household.children, budgetRules: household.budgetRules, annualBudget: household.annualBudget,
    visited: household.visited, preferredTypes: household.preferredTypes,
  });
  const [visited, setVisited] = useState(household.visited.join(", "));
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [pending, start] = useTransition();
  const set = (p: Partial<HouseholdPatch>) => setH((x) => ({ ...x, ...p }));
  const setAdult = (i: number, p: Partial<HouseholdPatch["adults"][number]>) => set({ adults: h.adults.map((a, k) => (k === i ? { ...a, ...p } : a)) });
  const setChild = (i: number, p: Partial<HouseholdPatch["children"][number]>) => set({ children: h.children.map((c, k) => (k === i ? { ...c, ...p } : c)) });

  const save = () => start(async () => {
    const r = await saveHouseholdAction({ ...h, visited: visited.split(/[,\n]/).map((s) => s.trim()).filter(Boolean) });
    setMsg(r.ok ? { ok: true, text: t("Saved. The planner is up to date.") } : { ok: false, text: r.error ?? t("Could not save") });
  });

  return (
    <div className="space-y-4">
      <Card className="grid gap-3 p-5 sm:grid-cols-2">
        <Field label={t("Family name")}><input className={inputCls} value={h.name} onChange={(e) => set({ name: e.target.value })} /></Field>
        <Field label={t("Home town")}><input className={inputCls} value={h.homeCity} onChange={(e) => set({ homeCity: e.target.value })} /></Field>
        <Field label={t("Region (school calendar and public holidays)")}>
          <select className={inputCls} value={h.regionCode} onChange={(e) => set({ regionCode: e.target.value })}>
            {countries.map((c) => (
              <optgroup key={c.code} label={c.name}>
                {regions.filter((r) => r.country === c.code).map((r) => <option key={r.code} value={r.code}>{r.name}</option>)}
              </optgroup>
            ))}
          </select>
        </Field>
        <Field label={t("Language (app and agent)")}>
          <select className={inputCls} value={h.locale} onChange={(e) => set({ locale: e.target.value as Household["locale"] })}>
            <option value="it">Italiano</option><option value="de">Deutsch</option><option value="en">English</option>
          </select>
        </Field>
      </Card>

      <Card className="p-5">
        <div className="mb-3 flex items-center justify-between"><h2 className="text-sm font-bold">{t("Adults")}</h2>
          {h.adults.length < 4 && <Button onClick={() => set({ adults: [...h.adults, { id: `a${Date.now() % 1e6}`, name: t("Adult"), leavePerYear: 30, carryOver: 0, workDays: [1, 2, 3, 4, 5], companyClosures: [] }] })}>+ {t("Adult")}</Button>}
        </div>
        <div className="space-y-4">
          {h.adults.map((a, i) => (
            <div key={a.id} className="rounded-md border border-line p-3">
              <div className="grid gap-3 sm:grid-cols-4">
                <Field label={t("Name")}><input className={inputCls} value={a.name} onChange={(e) => setAdult(i, { name: e.target.value })} /></Field>
                <Field label={t("Leave days per year")}><input className={inputCls} inputMode="numeric" value={a.leavePerYear} onChange={(e) => setAdult(i, { leavePerYear: num(e.target.value) })} /></Field>
                <Field label={t("Carried over from last year")}><input className={inputCls} inputMode="numeric" value={a.carryOver} onChange={(e) => setAdult(i, { carryOver: num(e.target.value) })} /></Field>
                <Field label={t("Working days")}>
                  <div className="flex flex-wrap gap-1">
                    {f.weekdays.map((d, k) => {
                      const on = a.workDays.includes(k + 1);
                      return <button key={d} type="button" onClick={() => setAdult(i, { workDays: on ? a.workDays.filter((x) => x !== k + 1) : [...a.workDays, k + 1].sort() })}
                        className={`rounded-sm border px-1.5 py-0.5 text-xs font-semibold ${on ? "border-blue bg-blue text-white" : "border-line text-muted"}`}>{d}</button>;
                    })}
                  </div>
                </Field>
              </div>
              <Ranges label={t("Company closures (no leave needed)")} ranges={a.companyClosures} onChange={(r) => setAdult(i, { companyClosures: r })} />
              {h.adults.length > 1 && <button className="mt-2 text-xs text-muted hover:text-hol" onClick={() => set({ adults: h.adults.filter((_, k) => k !== i) })}>{t("Remove")}</button>}
            </div>
          ))}
        </div>
      </Card>

      <Card className="p-5">
        <div className="mb-3 flex items-center justify-between"><h2 className="text-sm font-bold">{t("Children")}</h2>
          {h.children.length < 8 && <Button onClick={() => set({ children: [...h.children, { id: `c${Date.now() % 1e6}`, name: t("Child"), birthYear: new Date().getFullYear() - 6, attends: "school", canSkip: false, manualClosures: [], manualOpenDays: [] }] })}>+ {t("Child")}</Button>}
        </div>
        <div className="space-y-4">
          {h.children.map((c, i) => (
            <div key={c.id} className="rounded-md border border-line p-3">
              <div className="grid gap-3 sm:grid-cols-4">
                <Field label={t("Name")}><input className={inputCls} value={c.name} onChange={(e) => setChild(i, { name: e.target.value })} /></Field>
                <Field label={t("Year of birth")}><input className={inputCls} inputMode="numeric" value={c.birthYear} onChange={(e) => setChild(i, { birthYear: num(e.target.value) })} /></Field>
                <Field label={t("Attends")}>
                  <select className={inputCls} value={c.attends} onChange={(e) => setChild(i, { attends: e.target.value as typeof c.attends, canSkip: e.target.value === "school" ? false : c.canSkip })}>
                    {Object.entries(ATTENDS).map(([k, v]) => <option key={k} value={k}>{t(v)}</option>)}
                  </select>
                </Field>
                <Field label={t("Can miss days?")} hint={c.attends === "school" ? t("Not at school: the options never touch school days.") : undefined}>
                  <label className="flex items-center gap-2 text-[13px]"><input type="checkbox" disabled={c.attends === "school"} checked={c.canSkip} onChange={(e) => setChild(i, { canSkip: e.target.checked })} /> {t("Yes")}</label>
                </Field>
              </div>
              {c.attends !== "none" && <Ranges label={c.attends === "school" ? t("Other closure days (e.g. bridge days set by the school)") : t("Kita / Hort closures")} ranges={c.manualClosures} onChange={(r) => setChild(i, { manualClosures: r })} />}
              {c.attends === "school" && <OpenDays days={c.manualOpenDays} onChange={(d) => setChild(i, { manualOpenDays: d })} />}
              <button className="mt-2 text-xs text-muted hover:text-hol" onClick={() => set({ children: h.children.filter((_, k) => k !== i) })}>{t("Remove")}</button>
            </div>
          ))}
        </div>
      </Card>

      <Card className="p-5">
        <h2 className="mb-1 text-sm font-bold">{t("Budget rules")}</h2>
        <p className="mb-3 text-xs text-muted">{t("Used for the rough budget of every option and trip.")}</p>
        <div className="grid gap-3 sm:grid-cols-3">
          <Field label={t("Car €/day")}><input className={inputCls} inputMode="decimal" value={h.budgetRules.carPerDay} onChange={(e) => set({ budgetRules: { ...h.budgetRules, carPerDay: num(e.target.value) } })} /></Field>
          <Field label={t("Consumption l/100 km")}><input className={inputCls} inputMode="decimal" value={h.budgetRules.litersPer100} onChange={(e) => set({ budgetRules: { ...h.budgetRules, litersPer100: num(e.target.value) } })} /></Field>
          <Field label={t("Fuel €/l")}><input className={inputCls} inputMode="decimal" value={h.budgetRules.fuelPrice} onChange={(e) => set({ budgetRules: { ...h.budgetRules, fuelPrice: num(e.target.value) } })} /></Field>
          <Field label={t("Lodging €/night")}><input className={inputCls} inputMode="decimal" value={h.budgetRules.lodgingPerNight} onChange={(e) => set({ budgetRules: { ...h.budgetRules, lodgingPerNight: num(e.target.value) } })} /></Field>
          <Field label={t("Spending €/day")}><input className={inputCls} inputMode="decimal" value={h.budgetRules.spendPerDay} onChange={(e) => set({ budgetRules: { ...h.budgetRules, spendPerDay: num(e.target.value) } })} /></Field>
          <Field label={t("Yearly budget (optional)")}><input className={inputCls} inputMode="decimal" value={h.annualBudget ?? ""} onChange={(e) => set({ annualBudget: e.target.value ? num(e.target.value) : undefined })} /></Field>
        </div>
      </Card>

      <Card className="space-y-3 p-5">
        <Field label={t("Places already visited")} hint={t("Comma separated. The agent will not suggest them again.")}><textarea className={`${inputCls} h-20`} value={visited} onChange={(e) => setVisited(e.target.value)} /></Field>
        <Field label={t("Trips you like")}>
          <div className="flex flex-wrap gap-1.5">
            {TYPES.map((ty) => {
              const on = h.preferredTypes.includes(ty);
              return <button key={ty} type="button" onClick={() => set({ preferredTypes: on ? h.preferredTypes.filter((x) => x !== ty) : [...h.preferredTypes, ty] })}
                className={`rounded-md border px-2 py-1 text-xs font-semibold ${on ? "border-green bg-green-soft text-[#1d5e4a]" : "border-line text-muted"}`}>{t(TYPE_LABEL[ty])}</button>;
            })}
          </div>
        </Field>
      </Card>

      <div className="sticky bottom-0 flex items-center gap-3 border-t border-line bg-bg/95 py-3 backdrop-blur">
        <Button variant="primary" disabled={pending} onClick={save}>{pending ? t("Saving…") : t("Save settings")}</Button>
        {msg && (msg.ok ? <span className="text-[13px] text-green">{msg.text}</span> : <Notice>{msg.text}</Notice>)}
      </div>
    </div>
  );
}

function Ranges({ label, ranges, onChange }: { label: string; ranges: Range[]; onChange: (r: Range[]) => void }) {
  const { t, f } = useT();
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  return (
    <div className="mt-3 text-[13px]">
      <div className="mb-1 font-semibold">{label}</div>
      <div className="flex flex-wrap gap-1.5">
        {ranges.map((r, i) => (
          <span key={i} className="rounded-sm bg-weekend px-2 py-0.5">{f.range(r.from, r.to)} {r.from.slice(0, 4)} <button className="ml-1 text-muted hover:text-hol" onClick={() => onChange(ranges.filter((_, k) => k !== i))}>×</button></span>
        ))}
      </div>
      <div className="mt-1.5 flex flex-wrap gap-1.5">
        <input type="date" className={`${inputCls} w-40`} value={from} onChange={(e) => setFrom(e.target.value)} />
        <input type="date" className={`${inputCls} w-40`} value={to} min={from} onChange={(e) => setTo(e.target.value)} />
        <Button disabled={!from} onClick={() => { onChange([...ranges, { from, to: to && to >= from ? to : from }]); setFrom(""); setTo(""); }}>{t("Add")}</Button>
      </div>
    </div>
  );
}

function OpenDays({ days, onChange }: { days: string[]; onChange: (d: string[]) => void }) {
  const { t } = useT();
  const [d, setD] = useState("");
  return (
    <div className="mt-3 text-[13px]">
      <div className="mb-1 font-semibold">{t("Days the school is open although the calendar says closed")}</div>
      <div className="flex flex-wrap gap-1.5">
        {days.map((x) => <span key={x} className="rounded-sm bg-weekend px-2 py-0.5">{x} <button className="ml-1 text-muted hover:text-hol" onClick={() => onChange(days.filter((y) => y !== x))}>×</button></span>)}
      </div>
      <div className="mt-1.5 flex gap-1.5">
        <input type="date" className={`${inputCls} w-40`} value={d} onChange={(e) => setD(e.target.value)} />
        <Button disabled={!d || days.includes(d)} onClick={() => { onChange([...days, d].sort()); setD(""); }}>{t("Add")}</Button>
      </div>
    </div>
  );
}

"use client";
import { Plus, Trash2 } from "lucide-react";
import { Card, inputCls, labelCls, useApp } from "@/components/app-shell";
import { newId } from "@/lib/local-state";

const COUNTRIES = ["DE", "IT", "AT", "CH", "NL"];
const WEEKDAYS = ["Su", "Mo", "Tu", "We", "Th", "Fr", "Sa"];
export default function ProfilePage() {
  const { t, state, update } = useApp();
  const h = state.household;
  const setH = (patch: Partial<typeof h>) => update((s) => ({ ...s, isDemo: false, household: { ...s.household, ...patch } }));
  return (
    <div className="mx-auto max-w-5xl px-4 pb-20 pt-8 sm:px-6">
      <h1 className="text-3xl font-extrabold tracking-tight">{t("profileTitle")}</h1>
      <p className="mt-2 max-w-2xl text-sm leading-6 text-ink/60">Adults have independent leave and availability; children only need age and school context. Data stays in this browser until Supabase sync is configured, then it is protected by row-level security.</p>
      <Card className="mt-6">
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <label className={labelCls}>Household name<input className={inputCls} value={h.name} onChange={(e) => setH({ name: e.target.value })} /></label>
          <label className={labelCls}>{t("homeCity")}<input className={inputCls} value={h.city} onChange={(e) => setH({ city: e.target.value })} /></label>
          <label className={labelCls}>{t("country")}
            <select className={inputCls} value={h.country} onChange={(e) => setH({ country: e.target.value })}>{COUNTRIES.map((c) => <option key={c}>{c}</option>)}</select></label>
          <label className={labelCls}>{t("region")} code<input className={inputCls} value={h.region} onChange={(e) => setH({ region: e.target.value.toUpperCase() })} placeholder="DE-BY" /></label>
          <label className={labelCls}>{t("householdBudget")} (€)<input type="number" min={0} step={100} className={inputCls} value={h.budgetEur} onChange={(e) => setH({ budgetEur: Math.max(0, Number(e.target.value)) })} /></label>
        </div>
      </Card>

      <Card className="mt-5">
        <div className="flex items-center justify-between"><h2 className="text-lg font-extrabold">{t("adults")}</h2>
          <button className="inline-flex items-center gap-1 rounded-full bg-ocean px-4 py-2 text-xs font-bold text-white"
            onClick={() => setH({ adults: [...h.adults, { id: newId("adult"), name: "Adult", annualLeaveDays: 25, workingWeekdays: [1, 2, 3, 4, 5], unavailableDates: [] }] })}><Plus size={14} />{t("add")}</button></div>
        <div className="mt-5 space-y-5">
          {h.adults.map((adult) => (
            <fieldset key={adult.id} className="rounded-2xl border border-ink/10 p-4">
              <div className="grid gap-3 sm:grid-cols-3">
                <label className={labelCls}>Name<input className={inputCls} value={adult.name} onChange={(e) => setH({ adults: h.adults.map((a) => a.id === adult.id ? { ...a, name: e.target.value } : a) })} /></label>
                <label className={labelCls}>Email<input type="email" className={inputCls} value={adult.email ?? ""} onChange={(e) => setH({ adults: h.adults.map((a) => a.id === adult.id ? { ...a, email: e.target.value } : a) })} /></label>
                <label className={labelCls}>{t("leaveAllowance")}<input type="number" min={0} max={80} className={inputCls} value={adult.annualLeaveDays}
                  onChange={(e) => setH({ adults: h.adults.map((a) => a.id === adult.id ? { ...a, annualLeaveDays: Math.max(0, Math.min(80, Number(e.target.value))) } : a) })} /></label>
              </div>
              <div className="mt-3 flex flex-wrap items-center gap-2">
                <span className="text-xs font-semibold text-ink/50">Working days:</span>
                {WEEKDAYS.map((day, idx) => {
                  const active = adult.workingWeekdays.includes(idx);
                  return <button key={day} aria-pressed={active} onClick={() => setH({ adults: h.adults.map((a) => a.id === adult.id ? { ...a, workingWeekdays: active ? a.workingWeekdays.filter((d) => d !== idx) : [...a.workingWeekdays, idx].sort() } : a) })}
                    className={`rounded-full px-3 py-1.5 text-xs font-bold ${active ? "bg-ocean text-white" : "bg-sand text-ink/55"}`}>{day}</button>;
                })}
                <label className="ml-auto text-xs font-semibold text-ink/50">Unavailable dates (YYYY-MM-DD, comma separated)
                  <input className={`${inputCls} mt-1`} value={adult.unavailableDates.join(", ")}
                    onChange={(e) => setH({ adults: h.adults.map((a) => a.id === adult.id ? { ...a, unavailableDates: e.target.value.split(",").map((x) => x.trim()).filter((x) => /^\d{4}-\d{2}-\d{2}$/.test(x)) } : a) })} /></label>
                {h.adults.length > 1 && <button aria-label={t("remove")} className="rounded-full bg-red-50 p-2 text-red-700" onClick={() => setH({ adults: h.adults.filter((a) => a.id !== adult.id) })}><Trash2 size={15} /></button>}
              </div>
            </fieldset>
          ))}
        </div>
      </Card>

      <Card className="mt-5">
        <div className="flex items-center justify-between"><h2 className="text-lg font-extrabold">{t("children")}</h2>
          <button className="inline-flex items-center gap-1 rounded-full bg-ocean px-4 py-2 text-xs font-bold text-white"
            onClick={() => setH({ children: [...h.children, { id: newId("child"), name: "Child", dateOfBirth: "2018-01-01", schoolSystem: "primary", schoolCountry: h.country, schoolRegionCode: h.region }] })}><Plus size={14} />{t("add")}</button></div>
        <div className="mt-5 space-y-4">
          {h.children.map((child) => (
            <fieldset key={child.id} className="grid gap-3 rounded-2xl border border-ink/10 p-4 sm:grid-cols-2 lg:grid-cols-5">
              <label className={labelCls}>First name<input className={inputCls} value={child.name} onChange={(e) => setH({ children: h.children.map((c) => c.id === child.id ? { ...c, name: e.target.value } : c) })} /></label>
              <label className={labelCls}>Date of birth<input type="date" className={inputCls} value={child.dateOfBirth} onChange={(e) => setH({ children: h.children.map((c) => c.id === child.id ? { ...c, dateOfBirth: e.target.value } : c) })} /></label>
              <label className={labelCls}>School type
                <select className={inputCls} value={child.schoolSystem} onChange={(e) => setH({ children: h.children.map((c) => c.id === child.id ? { ...c, schoolSystem: e.target.value } : c) })}>
                  {["kindergarten", "primary", "lower-secondary", "upper-secondary", "other"].map((x) => <option key={x}>{x}</option>)}
                </select></label>
              <label className={labelCls}>School country
                <select className={inputCls} value={child.schoolCountry} onChange={(e) => setH({ children: h.children.map((c) => c.id === child.id ? { ...c, schoolCountry: e.target.value } : c) })}>{COUNTRIES.map((c) => <option key={c}>{c}</option>)}</select></label>
              <label className={labelCls}>School region code
                <span className="flex gap-2"><input className={inputCls} value={child.schoolRegionCode} onChange={(e) => setH({ children: h.children.map((c) => c.id === child.id ? { ...c, schoolRegionCode: e.target.value.toUpperCase() } : c) })} />
                <button aria-label={t("remove")} className="rounded-xl bg-red-50 px-3 text-red-700" onClick={() => setH({ children: h.children.filter((c) => c.id !== child.id) })}><Trash2 size={15} /></button></span></label>
            </fieldset>
          ))}
          {h.children.length === 0 && <p className="text-sm text-ink/50">{t("empty")}</p>}
        </div>
      </Card>
    </div>
  );
}

"use client";
import { Baby, Home, Plus, Trash2, Users } from "lucide-react";
import { inputCls, labelCls, useApp } from "@/components/app-shell";
import { PageHero, SectionCard, SectionTitle, btnOcean } from "@/components/page-hero";
import { IMAGES } from "@/lib/images";
import { newId } from "@/lib/local-state";

const COUNTRIES = ["DE", "IT", "AT", "CH", "NL"];
const WEEKDAYS = ["Su", "Mo", "Tu", "We", "Th", "Fr", "Sa"];
export default function ProfilePage() {
  const { t, state, update } = useApp();
  const h = state.household;
  const setH = (patch: Partial<typeof h>) => update((s) => ({ ...s, isDemo: false, household: { ...s.household, ...patch } }));
  return (
    <div className="mx-auto max-w-5xl px-4 pb-20 pt-8 sm:px-6">
      <PageHero image={IMAGES.family} size="sm" eyebrow={<><Users size={13} /> {t("navProfile")}</>}
        title={t("profileTitle")}
        subtitle="Adults have independent leave and availability; children only need age and school context. Data stays in this browser until Supabase sync is configured, then it is protected by row-level security." />
      <SectionCard className="mt-6">
        <SectionTitle icon={<Home size={17} />}>{h.name || t("family")}</SectionTitle>
        <div className="mt-5 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <label className={labelCls}>Household name<input className={inputCls} value={h.name} onChange={(e) => setH({ name: e.target.value })} /></label>
          <label className={labelCls}>{t("homeCity")}<input className={inputCls} value={h.city} onChange={(e) => setH({ city: e.target.value })} /></label>
          <label className={labelCls}>{t("country")}
            <select className={inputCls} value={h.country} onChange={(e) => setH({ country: e.target.value })}>{COUNTRIES.map((c) => <option key={c}>{c}</option>)}</select></label>
          <label className={labelCls}>{t("region")} code<input className={inputCls} value={h.region} onChange={(e) => setH({ region: e.target.value.toUpperCase() })} placeholder="DE-BY" /></label>
          <label className={labelCls}>{t("householdBudget")} (€)<input type="number" min={0} step={100} className={inputCls} value={h.budgetEur} onChange={(e) => setH({ budgetEur: Math.max(0, Number(e.target.value)) })} /></label>
        </div>
      </SectionCard>

      <SectionCard className="mt-5">
        <div className="flex flex-wrap items-center justify-between gap-3"><SectionTitle icon={<Users size={17} />}>{t("adults")}</SectionTitle>
          <button className={btnOcean}
            onClick={() => setH({ adults: [...h.adults, { id: newId("adult"), name: "Adult", annualLeaveDays: 25, workingWeekdays: [1, 2, 3, 4, 5], unavailableDates: [] }] })}><Plus size={14} />{t("add")}</button></div>
        <div className="mt-5 space-y-5">
          {h.adults.map((adult) => (
            <fieldset key={adult.id} className="rounded-[1.4rem] border border-ink/5 bg-sand/50 p-4 sm:p-5">
              <div className="mb-4 flex items-center gap-3">
                <span className="grid h-11 w-11 shrink-0 place-items-center rounded-full bg-ocean text-base font-extrabold text-white">{(adult.name || "A").slice(0, 1).toUpperCase()}</span>
                <span className="min-w-0"><strong className="block truncate">{adult.name}</strong><span className="text-xs font-semibold text-ink/50">{adult.annualLeaveDays} · {t("leaveAllowance")}</span></span>
              </div>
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
                    className={`min-h-10 rounded-full px-3.5 text-xs font-bold transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ocean/50 ${active ? "bg-ocean text-white shadow-sm" : "bg-white text-ink/55 hover:bg-sky"}`}>{day}</button>;
                })}
                <label className="w-full text-xs font-semibold text-ink/50 sm:ml-auto sm:w-auto">Unavailable dates (YYYY-MM-DD, comma separated)
                  <input className={`${inputCls} mt-1`} value={adult.unavailableDates.join(", ")}
                    onChange={(e) => setH({ adults: h.adults.map((a) => a.id === adult.id ? { ...a, unavailableDates: e.target.value.split(",").map((x) => x.trim()).filter((x) => /^\d{4}-\d{2}-\d{2}$/.test(x)) } : a) })} /></label>
                {h.adults.length > 1 && <button aria-label={t("remove")} className="grid h-11 w-11 shrink-0 place-items-center rounded-full bg-red-50 text-red-700 transition hover:bg-red-100" onClick={() => setH({ adults: h.adults.filter((a) => a.id !== adult.id) })}><Trash2 size={15} /></button>}
              </div>
            </fieldset>
          ))}
        </div>
      </SectionCard>

      <SectionCard className="mt-5">
        <div className="flex flex-wrap items-center justify-between gap-3"><SectionTitle icon={<Baby size={17} />}>{t("children")}</SectionTitle>
          <button className={btnOcean}
            onClick={() => setH({ children: [...h.children, { id: newId("child"), name: "Child", dateOfBirth: "2018-01-01", schoolSystem: "primary", schoolCountry: h.country, schoolRegionCode: h.region }] })}><Plus size={14} />{t("add")}</button></div>
        <div className="mt-5 space-y-4">
          {h.children.map((child) => (
            <fieldset key={child.id} className="grid gap-3 rounded-[1.4rem] border border-ink/5 bg-sand/50 p-4 sm:grid-cols-2 sm:p-5 lg:grid-cols-5">
              <div className="flex items-center gap-3 sm:col-span-2 lg:col-span-5">
                <span className="grid h-11 w-11 shrink-0 place-items-center rounded-full bg-coral text-base font-extrabold text-white">{(child.name || "C").slice(0, 1).toUpperCase()}</span>
                <strong className="truncate">{child.name}</strong>
              </div>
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
                <button aria-label={t("remove")} className="grid min-h-11 w-11 shrink-0 place-items-center rounded-full bg-red-50 text-red-700 transition hover:bg-red-100" onClick={() => setH({ children: h.children.filter((c) => c.id !== child.id) })}><Trash2 size={15} /></button></span></label>
            </fieldset>
          ))}
          {h.children.length === 0 && <p className="text-sm text-ink/50">{t("empty")}</p>}
        </div>
      </SectionCard>
    </div>
  );
}

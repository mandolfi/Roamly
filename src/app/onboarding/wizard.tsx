"use client";
import { useState, useTransition } from "react";
import { COUNTRIES, REGIONS, type Country } from "@/domain/calendar/regions";
import type { Attends, TripType } from "@/domain/household/types";
import { Button, Field, inputCls, Notice } from "@/components/ui";
import { completeOnboarding, type OnboardingInput } from "./actions";

const STEPS = ["Casa", "Famiglia", "Ferie", "Scuola", "Viaggi"] as const;
const TYPES: Array<[TripType, string]> = [["citta", "Città"], ["mare", "Mare"], ["montagna", "Montagna"], ["roadtrip", "Road trip"], ["campeggio", "Campeggio"], ["altro", "Altro"]];
const DAYS = [[1, "Lun"], [2, "Mar"], [3, "Mer"], [4, "Gio"], [5, "Ven"], [6, "Sab"], [7, "Dom"]] as const;
const ATTENDS: Array<[Attends, string]> = [["school", "Scuola"], ["kita", "Kita / nido / materna"], ["hort", "Hort / doposcuola"], ["none", "Niente"]];

type A = OnboardingInput["adults"][number];
type C = OnboardingInput["children"][number];

export function Wizard({ locale }: { locale: OnboardingInput["locale"] }) {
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
    i === 0 && d.homeCity.trim().length < 2 ? "Scrivete la città da cui partite: serve per distanze e tempi di viaggio."
    : i === 1 && d.adults.length === 0 ? "Aggiungete almeno un adulto."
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
              {i + 1}. {s}
            </button>
          </li>
        ))}
      </ol>

      {step === 0 && (
        <div className="space-y-4">
          <Field label="Come si chiama la vostra famiglia nel piano?" hint="Facoltativo, per esempio «Famiglia Rossi».">
            <input className={inputCls} value={d.name} onChange={(e) => set("name", e.target.value)} />
          </Field>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Paese">
              <select className={inputCls} value={country} onChange={(e) => {
                const c = e.target.value as Country;
                setCountry(c);
                set("regionCode", REGIONS.find((r) => r.country === c)!.code);
              }}>
                {(Object.keys(COUNTRIES) as Country[]).map((c) => <option key={c} value={c}>{COUNTRIES[c]}</option>)}
              </select>
            </Field>
            <Field label="Regione / Land" hint="Decide festivi e vacanze scolastiche.">
              <select className={inputCls} value={d.regionCode} onChange={(e) => set("regionCode", e.target.value)}>
                {REGIONS.filter((r) => r.country === country).map((r) => <option key={r.code} value={r.code}>{r.name}</option>)}
              </select>
            </Field>
          </div>
          <Field label="Città di partenza" hint="Serve per distanze e tempi di viaggio.">
            <input className={inputCls} value={d.homeCity} placeholder="es. München" onChange={(e) => { set("homeCity", e.target.value); setError(undefined); }} />
          </Field>
        </div>
      )}

      {step === 1 && (
        <div className="space-y-5">
          <div>
            <h3 className="mb-2 font-bold">Adulti</h3>
            {d.adults.map((a, i) => (
              <div key={i} className="mb-2 flex gap-2">
                <input className={inputCls} placeholder={`Nome adulto ${i + 1}`} value={a.name} onChange={(e) => setAdult(i, { name: e.target.value })} />
                {d.adults.length > 1 && <Button type="button" onClick={() => set("adults", d.adults.filter((_, j) => j !== i))}>Rimuovi</Button>}
              </div>
            ))}
            {d.adults.length < 4 && <Button type="button" onClick={() => set("adults", [...d.adults, { name: "", leavePerYear: 30, carryOver: 0, workDays: [1, 2, 3, 4, 5] }])}>+ Adulto</Button>}
          </div>
          <div>
            <h3 className="mb-2 font-bold">Figli</h3>
            {d.children.map((c, i) => (
              <div key={i} className="mb-2 grid grid-cols-[1fr_110px_auto] gap-2">
                <input className={inputCls} placeholder={`Nome figlio ${i + 1}`} value={c.name} onChange={(e) => setChild(i, { name: e.target.value })} />
                <input className={inputCls} type="number" aria-label="Anno di nascita" value={c.birthYear} onChange={(e) => setChild(i, { birthYear: Number(e.target.value) })} />
                <Button type="button" onClick={() => set("children", d.children.filter((_, j) => j !== i))}>Rimuovi</Button>
              </div>
            ))}
            <Button type="button" onClick={() => set("children", [...d.children, { name: "", birthYear: new Date().getFullYear() - 8, attends: "school", canSkip: false }])}>+ Figlio</Button>
            <p className="mt-2 text-xs text-muted">Bastano nome e anno di nascita: servono per adattare le proposte all'età.</p>
          </div>
        </div>
      )}

      {step === 2 && (
        <div className="space-y-4">
          {d.adults.map((a, i) => (
            <div key={i} className="rounded-md border border-line p-3">
              <h3 className="mb-3 font-bold">{a.name || `Adulto ${i + 1}`}</h3>
              <div className="grid gap-3 sm:grid-cols-2">
                <Field label="Giorni di ferie all'anno">
                  <input className={inputCls} type="number" min={0} value={a.leavePerYear} onChange={(e) => setAdult(i, { leavePerYear: Number(e.target.value) })} />
                </Field>
                <Field label="Ferie avanzate dall'anno prima">
                  <input className={inputCls} type="number" min={0} step={0.5} value={a.carryOver} onChange={(e) => setAdult(i, { carryOver: Number(e.target.value) })} />
                </Field>
              </div>
              <div className="mt-3">
                <span className="mb-1 block text-[13px] font-semibold">Giorni lavorativi</span>
                <div className="flex flex-wrap gap-1">
                  {DAYS.map(([n, l]) => {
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
          <p className="text-xs text-muted">Chiusure aziendali e mezze giornate si aggiungono dopo, dalle impostazioni della famiglia.</p>
        </div>
      )}

      {step === 3 && (
        <div className="space-y-3">
          {d.children.length === 0 && <Notice tone="info">Nessun figlio inserito: il planner userà ponti e festivi della tua regione.</Notice>}
          {d.children.map((c, i) => (
            <div key={i} className="rounded-md border border-line p-3">
              <h3 className="mb-2 font-bold">{c.name || `Figlio ${i + 1}`}</h3>
              <div className="flex flex-wrap gap-1">
                {ATTENDS.map(([v, l]) => (
                  <button type="button" key={v} onClick={() => setChild(i, { attends: v, canSkip: v !== "school" })}
                    className={`rounded-md border px-2 py-1 text-xs font-semibold ${c.attends === v ? "border-green bg-green-soft text-[#1d5e4a]" : "border-line text-muted"}`}>{l}</button>
                ))}
              </div>
              {(c.attends === "kita" || c.attends === "hort") && (
                <label className="mt-2 flex items-center gap-2 text-[13px]">
                  <input type="checkbox" checked={c.canSkip} onChange={(e) => setChild(i, { canSkip: e.target.checked })} />
                  Può saltare qualche giorno (le chiusure si inseriscono dopo nel planner)
                </label>
              )}
              {c.attends === "school" && <p className="mt-2 text-xs text-muted">Useremo il calendario scolastico ufficiale della regione. Nessuna proposta gli farà perdere giorni di scuola.</p>}
            </div>
          ))}
        </div>
      )}

      {step === 4 && (
        <div className="space-y-4">
          <div>
            <span className="mb-1 block text-[13px] font-semibold">Che vacanze vi piacciono?</span>
            <div className="flex flex-wrap gap-1">
              {TYPES.map(([v, l]) => {
                const on = d.preferredTypes.includes(v);
                return <button type="button" key={v} onClick={() => set("preferredTypes", on ? d.preferredTypes.filter((x) => x !== v) : [...d.preferredTypes, v])}
                  className={`rounded-md border px-2 py-1 text-xs font-semibold ${on ? "border-green bg-green-soft text-[#1d5e4a]" : "border-line text-muted"}`}>{l}</button>;
              })}
            </div>
          </div>
          <Field label="Dove siete già stati?" hint="Città o regioni separate da virgola. L'agente le segnerà come «già visitate».">
            <textarea className={inputCls} rows={3} value={d.visited} onChange={(e) => set("visited", e.target.value)} placeholder="Roma, Praga, Budapest, Copenaghen…" />
          </Field>
          <Field label="Budget indicativo per le vacanze dell'anno (€)" hint="Facoltativo.">
            <input className={inputCls} type="number" min={0} value={d.annualBudget ?? ""} onChange={(e) => set("annualBudget", e.target.value ? Number(e.target.value) : undefined)} />
          </Field>
        </div>
      )}

      {error && <div className="mt-4"><Notice>{error}</Notice></div>}
      <div className="mt-8 flex justify-between">
        <Button type="button" disabled={step === 0} onClick={() => go(step - 1)}>Indietro</Button>
        {step < STEPS.length - 1 ? (
          <Button type="button" variant="primary" onClick={() => go(step + 1)}>Avanti</Button>
        ) : (
          <Button type="button" variant="primary" disabled={pending} onClick={submit}>{pending ? "Salvataggio…" : "Crea il nostro anno"}</Button>
        )}
      </div>
    </div>
  );
}

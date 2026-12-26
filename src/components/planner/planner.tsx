"use client";
import clsx from "clsx";
import Link from "next/link";
import { RemoveTrip } from "@/components/remove-trip";
import { useRouter } from "next/navigation";
import { useMemo, useState, useTransition } from "react";
import { STATUS_ORDER } from "@/domain/trips/types";
import type { Variant } from "@/domain/planner/variants";
import { addManualPeriodAction, customVariantAction, removeManualPeriod, shiftVariantAction } from "@/app/year/actions";
import { addDays, rangeDays } from "@/domain/calendar/dates";
import { IdeasBoard } from "./ideas";
import { Button, inputCls, Notice, Pill, LinkButton } from "@/components/ui";
import { STATUS_LABEL, TYPE_LABEL } from "@/lib/format";
import { useT } from "@/i18n/client";
import type { T } from "@/i18n/core";
import type { PlannerData } from "@/server/planner";

type P = PlannerData["periods"][number];

/** Where the family stands with a period: free, ideas, destination chosen, planned. */
function periodStatus(p: P, data: PlannerData, t: T): { label: string; tone: "muted" | "warn" | "blue" | "green" } {
  const trips = data.trips.filter((t) => t.from <= p.to && t.to >= p.from && t.status !== "idea");
  if (trips.some((t) => STATUS_ORDER.indexOf(t.status) >= STATUS_ORDER.indexOf("pianificato"))) return { label: t("Planned"), tone: "green" };
  if (trips.length) return { label: t("Destination chosen"), tone: "blue" };
  const n = data.boards[p.id]?.saved?.length ?? 0;
  if (n) return { label: n === 1 ? t("1 idea") : t("{n} ideas", { n }), tone: "warn" };
  return { label: t("Free"), tone: "muted" };
}

export function Planner({ data, initialPeriod }: { data: PlannerData; initialPeriod?: string }) {
  const { t } = useT();
  const [view, setView] = useState<"calendario" | "elenco">("calendario");
  const firstUseful = data.periods.find((p) => p.kind === "school" && p.to >= new Date().toISOString().slice(0, 10)) ?? data.periods[0];
  const [selected, setSelected] = useState<string | undefined>(data.periods.some((p) => p.id === initialPeriod) ? initialPeriod : firstUseful?.id);
  const [preChosen, setPreChosen] = useState<string | undefined>();
  const period = data.periods.find((p) => p.id === selected);
  const [draft, setDraft] = useState<Draft>();
  const [custom, setCustom] = useState<Custom>();
  const [, startCustom] = useTransition();

  /** Custom dates for a period: computed on the server (leave per adult needs each adult's working days). */
  const loadCustom = (periodId: string, from: string, to: string) => {
    setCustom((c) => ({ periodId, from, to, v: c?.periodId === periodId ? c.v : undefined, budget: c?.periodId === periodId ? c.budget : undefined }));
    startCustom(async () => {
      const r = await customVariantAction(data.year, periodId, from, to);
      setCustom((c) => {
        if (!c || c.periodId !== periodId || c.from !== from || c.to !== to) return c;
        // On error, go back to the last valid dates and say why.
        return "error" in r ? { ...c, from: c.v?.from ?? c.from, to: c.v?.to ?? c.to, error: r.error } : { ...c, v: r.variant, budget: r.budget, error: undefined };
      });
    });
  };

  /** Inside the selected period, clicks pick custom dates: departure, then return day. */
  const pickInPeriod = (pid: string, d: string) => {
    if (!custom || custom.periodId !== pid || custom.to || d <= custom.from) { setCustom({ periodId: pid, from: d, v: custom?.periodId === pid ? custom.v : undefined }); return; }
    loadCustom(pid, custom.from, d);
  };
  const [draftError, setDraftError] = useState<string>();

  /** First click on a free day starts new holidays, second click sets the last day. */
  const pickFree = (d: string) => {
    setDraftError(undefined);
    if (!draft || draft.to || d < draft.from) { setDraft({ from: d }); return; }
    const clash = data.periods.find((p) => p.from <= d && draft.from <= p.to);
    if (clash) { setDraftError(t("Overlaps with “{name}”: pick it directly in the calendar.", { name: clash.name })); setDraft({ from: d }); return; }
    setDraft({ from: draft.from, to: d });
  };

  const dayToPeriod = useMemo(() => {
    const m = new Map<string, string>();
    for (const p of data.periods) for (const c of data.days) if (c.d >= p.from && c.d <= p.to) m.set(c.d, p.id);
    return m;
  }, [data]);

  return (
    <div>
      <div className="flex flex-wrap items-center gap-3 border-b border-line bg-white px-4 py-2.5 text-xs text-muted">
        <div className="mr-auto flex rounded-md border border-line p-0.5 text-[13px] font-semibold">
          {(["calendario", "elenco"] as const).map((v) => (
            <button key={v} onClick={() => setView(v)} className={clsx("rounded px-3 py-1", view === v ? "bg-blue text-white" : "text-ink")}>{v === "calendario" ? t("Calendar") : t("List")}</button>
          ))}
        </div>
        <span><i className="mr-1 inline-block h-3 w-3 rounded-sm bg-school align-[-2px]" />{t("School closed")}</span>
        <span><i className="mr-1 inline-block h-3 w-3 rounded-sm bg-weekend align-[-2px]" />{t("Weekend")}</span>
        <span><b className="mr-1 text-hol">12</b>{t("Public holiday")}</span>
        <span><i className="mr-1 inline-block h-3 w-3 rounded-sm border border-line align-[-2px] shadow-[inset_0_-3px_0_var(--color-leave)]" />{t("Leave day")}</span>
        <span><i className="mr-1 inline-block h-3 w-3 rounded-sm bg-blue2 align-[-2px]" />{t("Trip")}</span>
      </div>

      {view === "calendario" ? (
        <div className="grid md:grid-cols-[1fr_380px]">
          <div>
            <p className="px-4 pt-3 text-[13px] text-muted">
              {t("Click a coloured period to see the options, or any day and then the return day to add your own holidays.")}
            </p>
            <YearCalendar
              data={data} selected={draft ? undefined : period} draft={draft} dayToPeriod={dayToPeriod}
              custom={custom?.periodId === selected ? custom : undefined}
              onSelect={(id, d) => {
                if (id === selected && !draft) { pickInPeriod(id, d); return; }
                setSelected(id); setPreChosen(undefined); setDraft(undefined); setDraftError(undefined); setCustom(undefined);
              }}
              onFree={pickFree}
            />
          </div>
          <aside className="border-t border-line bg-[#fbfcfc] p-4 md:sticky md:top-14 md:max-h-[calc(100vh-3.5rem)] md:self-start md:overflow-y-auto md:border-l md:border-t-0">
            {draft || draftError ? (
              <NewPeriodPanel
                key={`${draft?.from}-${draft?.to}`} draft={draft} error={draftError} data={data}
                onCancel={() => { setDraft(undefined); setDraftError(undefined); }}
                onAdded={(id) => { setDraft(undefined); setSelected(id); }}
              />
            ) : period ? (
              <PeriodPanel
                key={period.id + (preChosen ?? "")} p={period} data={data} initialChosen={preChosen} onRemoved={() => setSelected(undefined)}
                custom={custom?.periodId === period.id ? custom : undefined}
                onCustom={(from, to) => loadCustom(period.id, from, to)}
                onClearCustom={() => setCustom(undefined)}
              />
            ) : (
              <p className="text-muted">{t("Click a coloured period in the calendar, or a free day to add your own holidays.")}</p>
            )}
          </aside>
        </div>
      ) : (
        <PeriodList data={data} onPick={(pid, vid) => { setSelected(pid); setPreChosen(vid || undefined); setView("calendario"); }} />
      )}
    </div>
  );
}

type Draft = { from: string; to?: string };
/** Dates the family set by hand for a period; `v` is the last computed result (may lag behind from/to while loading). */
type Custom = { periodId: string; from: string; to?: string; v?: Variant; budget?: number; error?: string };

function YearCalendar({ data, selected, draft, custom, dayToPeriod, onSelect, onFree }: {
  data: PlannerData; selected?: P; draft?: Draft; custom?: Custom; dayToPeriod: Map<string, string>; onSelect: (id: string, d: string) => void; onFree: (d: string) => void;
}) {
  const { t, f } = useT();
  // A small star on the first day of each period that has saved ideas.
  const ideaStarts = new Map(data.periods.flatMap((p) => {
    const n = data.boards[p.id]?.saved?.length ?? 0;
    return n ? [[p.from, n] as const] : [];
  }));
  return (
    <div className="grid grid-cols-1 gap-4 p-4 sm:grid-cols-2 xl:grid-cols-3">
      {f.monthsLong.map((m, mi) => {
        const days = data.days.filter((c) => Number(c.d.slice(5, 7)) === mi + 1);
        const offset = (new Date(`${days[0].d}T00:00:00Z`).getUTCDay() + 6) % 7;
        return (
          <div key={m}>
            <h4 className="mb-1 text-[13px] font-bold">{m}</h4>
            <div className="grid grid-cols-7 gap-0.5 text-center text-[11px]">
              {f.weekdays.map((x) => x.slice(0, f.locale === "de" ? 2 : 1)).map((x, i) => <div key={i} className="text-[10px] text-muted">{x}</div>)}
              {Array.from({ length: offset }, (_, i) => <div key={`o${i}`} />)}
              {days.map((c) => {
                const pid = dayToPeriod.get(c.d);
                const ideas = ideaStarts.get(c.d);
                const inSel = selected && c.d >= selected.from && c.d <= selected.to;
                const inDraft = (draft && c.d >= draft.from && c.d <= (draft.to ?? draft.from)) || (custom && c.d >= custom.from && c.d <= (custom.to ?? custom.from));
                return (
                  <button
                    key={c.d}
                    title={c.hol ?? undefined}
                    onClick={() => (pid ? onSelect(pid, c.d) : onFree(c.d))}
                    className={clsx(
                      "relative cursor-pointer rounded-[3px] py-[3px] hover:outline hover:outline-1 hover:outline-blue2",
                      c.we && "bg-weekend",
                      c.school && "bg-school",
                      c.hol && "font-bold text-hol",
                      c.trip && "!bg-blue2 text-white",
                      c.leave && "shadow-[inset_0_-3px_0_var(--color-leave)]",
                      inSel && "outline outline-2 -outline-offset-1 outline-blue",
                      inDraft && "!bg-leave text-ink",
                    )}
                  >
                    {Number(c.d.slice(8, 10))}
                    {ideas && <span className="absolute -right-0.5 -top-1 text-[9px] leading-none text-[#e0a400]" aria-label={t("{n} ideas", { n: ideas })}>★</span>}
                  </button>
                );
              })}
            </div>
          </div>
        );
      })}
    </div>
  );
}

function leaveText(v: Variant, adults: PlannerData["household"]["adults"], t: T) {
  const vals = adults.map((a) => v.leave[a.id] ?? 0);
  if (vals.every((x) => x === vals[0])) return adults.length > 1 ? t("{n} leave days each", { n: vals[0] }) : t("{n} leave days", { n: vals[0] });
  return t("Leave: {list}", { list: adults.map((a) => `${a.name} ${v.leave[a.id]}`).join(" · ") });
}

function NewPeriodPanel({ draft, error, data, onCancel, onAdded }: {
  draft?: Draft; error?: string; data: PlannerData; onCancel: () => void; onAdded: (id: string) => void;
}) {
  const { t, f } = useT();
  const [name, setName] = useState("");
  const [err, setErr] = useState(error);
  const [pending, start] = useTransition();
  const router = useRouter();
  if (!draft) return <div className="space-y-3"><Notice>{error}</Notice><Button onClick={onCancel}>{t("Close")}</Button></div>;
  const days = data.days.filter((c) => c.d >= draft.from && c.d <= (draft.to ?? draft.from));
  const leave = days.filter((c) => !c.we && !c.hol).length;
  const add = () => start(async () => {
    const r = await addManualPeriodAction(data.year, { name, from: draft.from, to: draft.to! });
    if ("error" in r) { setErr(r.error); return; }
    router.refresh();
    onAdded(r.id);
  });
  return (
    <div>
      <h3 className="text-base font-bold">{t("New holidays")}</h3>
      {err && <div className="mt-2"><Notice>{err}</Notice></div>}
      {!draft.to ? (
        <p className="mt-2 text-[13px]">{t("Departure")} <b>{f.day(draft.from)}</b>. {t("Now click the return day.")}</p>
      ) : (
        <div className="mt-2 space-y-3">
          <p className="text-[13px]"><b>{f.range(draft.from, draft.to)}</b>: {t("{n} days", { n: days.length })}, {data.household.adults.length > 1 ? t("{n} leave days each", { n: leave }) : t("{n} leave days", { n: leave })}.</p>
          <input className={inputCls} placeholder={t("Name, e.g. Weekend at the lake")} value={name} onChange={(e) => setName(e.target.value)} />
          <Button variant="primary" className="w-full" disabled={pending} onClick={add}>{pending ? t("Adding…") : t("Add to the plan")}</Button>
        </div>
      )}
      <Button variant="ghost" className="mt-2" onClick={onCancel}>{t("Cancel")}</Button>
    </div>
  );
}

function PeriodPanel({ p, data, initialChosen, onRemoved, custom, onCustom, onClearCustom }: {
  p: P; data: PlannerData; initialChosen?: string; onRemoved: () => void;
  custom?: Custom; onCustom: (from: string, to: string) => void; onClearCustom: () => void;
}) {
  const { t, f } = useT();
  const [variants, setVariants] = useState<Variant[]>(p.variants);
  const [chosen, setChosen] = useState<string | undefined>(initialChosen ?? (p.variants.find((v) => v.best) ?? p.variants[0])?.id);
  const [pending, start] = useTransition();
  const router = useRouter();
  const trips = data.trips.filter((t) => t.from <= p.to && t.to >= p.from);
  const remove = () => start(async () => {
    await removeManualPeriod(p.id.replace(/^manual:/, ""), data.year);
    router.refresh();
    onRemoved();
  });
  const status = periodStatus(p, data, t);
  const picked = variants.find((x) => x.id === chosen) ?? variants[0];
  const customReady = custom?.v && custom.to && custom.v.from === custom.from && custom.v.to === custom.to ? custom.v : undefined;
  const v = custom ? (customReady ?? custom.v ?? picked) : picked;
  const fixed = trips.find((t) => t.status !== "idea");
  const canShift = p.kind === "school" && (new Date(p.to).getTime() - new Date(p.from).getTime()) / 86_400_000 > 17;

  const shift = (i: number, weeks: number) =>
    start(async () => {
      const v = variants[i];
      const nv = await shiftVariantAction(data.year, p.id, v.from, v.to, v.label, weeks);
      if (nv) setVariants(variants.map((x, j) => (j === i ? { ...nv, best: x.best } : x)));
    });

  return (
    <div>
      <div className="flex items-start justify-between gap-2">
        <div>
          <h3 className="text-base font-bold">{p.name}</h3>
          <div className="text-xs text-muted">
            {p.kind === "school" ? t("School closed") : p.kind === "bridge" ? t("Long weekend") : t("Added by you")} · {f.range(p.from, p.to)}
          </div>
        </div>
        <Pill tone={status.tone}>{status.label}</Pill>
      </div>
      <div className="mt-3 text-xs text-muted">{t("Pick the dates that suit you best. Ideas below use these dates.")}</div>
      <div className="mt-1.5 space-y-2">
        {variants.map((v, i) => (
          <div key={v.id} className={clsx("rounded-md border bg-white p-3", !custom && chosen === v.id ? "border-green bg-[#f2faf6]" : "border-line")}>
            <button className="w-full text-left" onClick={() => { setChosen(v.id); onClearCustom(); }}>
              <div className="flex items-center justify-between gap-2">
                <span className="font-bold">{v.label}</span>
                {v.best ? <Pill>{t("best value")}</Pill> : <Pill tone="muted">{t("0 school days lost")}</Pill>}
              </div>
              <div className="mt-1 text-xs text-muted">
                {f.range(v.from, v.to)} · <b className="text-ink">{t("{n} days off", { n: v.days })}</b> · {leaveText(v, data.household.adults, t)}
              </div>
              <div className="mt-0.5 text-xs text-muted">{t("Lodging and spending: from ~{amount} (travel excluded)", { amount: f.euro(p.roughBudget[v.id] ?? 0) })}</div>
            </button>
            {canShift && (
              <div className="mt-2 flex gap-1">
                <Button disabled={pending} onClick={() => shift(i, -1)} aria-label={t("One week earlier")}>◀ {t("week earlier")}</Button>
                <Button disabled={pending} onClick={() => shift(i, 1)} aria-label={t("One week later")}>{t("week later")} ▶</Button>
              </div>
            )}
          </div>
        ))}
        {variants.length === 0 && <Notice>{t("No options without missing school days.")}</Notice>}
        <CustomDates p={p} data={data} custom={custom} base={picked ?? { from: p.from, to: p.to }} onCustom={onCustom} />
      </div>

      {v && (
        <IdeasBoard
          key={data.boards[p.id]?.updatedAt ?? "new"}
          target={{ year: data.year, periodId: p.id, from: v.from, to: v.to, label: v.label }}
          board={data.boards[p.id]} agent={data.agent} searchesLeft={data.searchesLeft}
          defaultPrefs={data.searchPrefs} roughBudget={custom?.budget ?? p.roughBudget[v.id]}
          trip={fixed ? { id: fixed.id, title: fixed.title } : undefined}
        />
      )}

      {p.kind === "manual" && trips.length === 0 && (
        <Button variant="danger" className="mt-3" disabled={pending} onClick={remove}>{t("Remove this period")}</Button>
      )}

      {trips.length > 0 && (
        <div className="mt-4 border-t border-dashed border-line pt-3">
          <h4 className="mb-2 text-[13px] font-bold">{t("Trips in this period")}</h4>
          {trips.map((x) => (
            <Link key={x.id} href={`/trips/${x.id}`} className="mb-2 block rounded-md border border-line bg-white p-2.5 hover:border-blue2">
              <div className="flex justify-between"><b>{x.title}</b><Pill tone="blue">{t(STATUS_LABEL[x.status])}</Pill></div>
              <div className="text-xs text-muted">{f.range(x.from, x.to)} · {t(TYPE_LABEL[x.type])} · {f.euro(x.budget)}</div>
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}

function CustomDates({ p, data, custom, base, onCustom }: {
  p: P; data: PlannerData; custom?: Custom; base: { from: string; to: string }; onCustom: (from: string, to: string) => void;
}) {
  const { t, f } = useT();
  if (!custom) {
    return (
      <div className="rounded-md border border-dashed border-line bg-white p-3">
        <button className="w-full text-left text-[13px] font-semibold text-blue2" onClick={() => onCustom(base.from, base.to)}>+ {t("Custom dates")}</button>
        <p className="mt-0.5 text-xs text-muted">{t("Choose how many nights and when to leave, or click the departure and the return day in the calendar.")}</p>
      </div>
    );
  }
  if (!custom.to) {
    return (
      <div className="rounded-md border border-green bg-[#f2faf6] p-3 text-[13px]">
        <b>{t("Custom dates")}</b>
        <p className="mt-1">{t("Departure")} <b>{f.day(custom.from)}</b>. {t("Now click the return day.")}</p>
      </div>
    );
  }
  const to = custom.to;
  const nights = rangeDays({ from: custom.from, to }) - 1;
  const v = custom.v;
  const fresh = v && v.from === custom.from && v.to === to;
  return (
    <div className="rounded-md border border-green bg-[#f2faf6] p-3">
      <div className="flex items-center justify-between gap-2">
        <span className="font-bold">{t("Custom dates")}</span>
        {v && v.schoolDaysMissed > 0 ? <Pill tone="warn">⚠ {v.schoolDaysMissed === 1 ? t("1 school day lost") : t("{n} school days lost", { n: v.schoolDaysMissed })}</Pill> : <Pill tone="muted">{t("0 school days lost")}</Pill>}
      </div>
      <div className={clsx("mt-1 text-xs text-muted", !fresh && "opacity-50")}>
        {f.range(custom.from, to)} · <b className="text-ink">{nights === 1 ? t("1 night") : t("{n} nights", { n: nights })}</b>
        {v && <> · {leaveText(v, data.household.adults, t)}</>}
      </div>
      {custom.budget != null && <div className={clsx("mt-0.5 text-xs text-muted", !fresh && "opacity-50")}>{t("Lodging and spending: from ~{amount} (travel excluded)", { amount: f.euro(custom.budget) })}</div>}
      {(custom.from < p.from || to > p.to) && <p className="mt-1 text-xs text-[#8a6500]">{t("Outside the {name} dates: check leave and school above.", { name: p.name })}</p>}
      <div className="mt-2 flex flex-wrap items-center gap-1 text-xs">
        <span className="mr-1 font-semibold">{t("Nights")}</span>
        <Button className="!px-2 !py-0.5" disabled={nights <= 1} onClick={() => onCustom(custom.from, addDays(to, -1))} aria-label={t("One night less")}>−</Button>
        <span className="w-6 text-center font-bold">{nights}</span>
        <Button className="!px-2 !py-0.5" onClick={() => onCustom(custom.from, addDays(to, 1))} aria-label={t("One night more")}>+</Button>
        <span className="ml-3 mr-1 font-semibold">{t("Departure")}</span>
        <Button className="!px-2 !py-0.5" onClick={() => onCustom(addDays(custom.from, -1), addDays(to, -1))} aria-label={t("One day earlier")}>◀</Button>
        <Button className="!px-2 !py-0.5" onClick={() => onCustom(addDays(custom.from, 1), addDays(to, 1))} aria-label={t("One day later")}>▶</Button>
      </div>
      {custom.error && <div className="mt-2"><Notice>{custom.error}</Notice></div>}
    </div>
  );
}

function PeriodList({ data, onPick }: { data: PlannerData; onPick: (periodId: string, variantId: string) => void }) {
  const { t, f } = useT();
  return (
    <div className="divide-y divide-line bg-white px-4">
      {data.periods.map((p) => {
        const trips = data.trips.filter((t) => t.from <= p.to && t.to >= p.from);
        return (
          <div key={p.id} className="grid gap-3 py-3 md:grid-cols-[170px_1fr_260px] md:items-center">
            <div>
              <div className="font-bold">{p.name}</div>
              <div className="text-xs text-muted">{f.range(p.from, p.to)}</div>
            </div>
            <div className="flex flex-wrap gap-1.5">
              {p.variants.map((v) => (
                <button key={v.id} onClick={() => onPick(p.id, v.id)} title={t("Open in the calendar and choose the trip")}
                  className={clsx("rounded-md border px-2.5 py-1 text-left text-[13px] hover:border-blue2", v.best ? "border-green bg-green-soft" : "border-line bg-white")}>
                  <b>{v.label}</b> <span className="text-muted">· {t("{n} days", { n: v.days })} · {leaveText(v, data.household.adults, t)}</span>
                </button>
              ))}
            </div>
            <div className="text-[13px]">
              <div className="mb-1"><Pill tone={periodStatus(p, data, t).tone}>{periodStatus(p, data, t).label}</Pill></div>
              {trips.length ? trips.map((x) => (
                <div key={x.id} className="mb-1.5">
                  <Link href={`/trips/${x.id}`} className="block hover:underline"><b>{x.title}</b> <span className="text-muted">· {f.euro(x.budget)}</span></Link>
                  <div className="mt-1 flex gap-2">
                    <LinkButton href={`/trips/${x.id}?plan=1`} variant="primary">{t("Plan trip")}</LinkButton>
                    <RemoveTrip id={x.id} title={x.title} />
                  </div>
                </div>
              )) : (data.boards[p.id]?.saved?.length ?? 0) > 0 ? (
                <button onClick={() => onPick(p.id, "")} className="text-left hover:underline">
                  {data.boards[p.id]!.saved!.map((c) => `★ ${c.name}`).join("  ")}
                </button>
              ) : <span className="text-muted">{t("No ideas yet")}</span>}
            </div>
          </div>
        );
      })}
    </div>
  );
}

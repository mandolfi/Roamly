import { hasRoadRoute } from "@/domain/trips/route";
import { notFound, redirect } from "next/navigation";
import { PrintBar } from "@/components/print/print-bar";
import { STATUS_ORDER } from "@/domain/trips/types";
import { getLocale } from "@/i18n";
import { bindT, formats } from "@/i18n/core";
import { tripPhoto } from "@/lib/photos";
import type { KidsMission } from "@/server/agent/tasks";
import { check } from "@/server/billing";
import { requireHousehold } from "@/server/session";
import { GenerateMission } from "./generate";

export const maxDuration = 300;

function H({ children }: { children: React.ReactNode }) {
  return <h2 className="mb-2 mt-4 text-xl font-extrabold text-green">{children}</h2>;
}

export default async function MissionPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const { household, store } = await requireHousehold(`/trips/${id}/mission`);
  const t = await store.getTrip(household.id, id);
  if (!t) notFound();
  if (!(await check(store, household.id, "kidsPdf", t.year, t.id)).ok) redirect("/pricing");
  if (STATUS_ORDER.indexOf(t.status) < STATUS_ORDER.indexOf("pianificato") || !household.children.length) redirect(`/trips/${t.id}`);
  const m = t.kidsMission as KidsMission | undefined;
  const appLang = await getLocale();
  if (!m) return (<div className="bg-bg"><PrintBar back={`/trips/${t.id}`} /><GenerateMission tripId={t.id} defaultLang={appLang} /></div>);
  // The sheet is for the children: its headings follow the language the Mission was written in.
  const lang = m.lang ?? "it";
  const tr = bindT(lang);
  const f = formats(lang);
  const route = [household.homeCity, ...(hasRoadRoute(t) ? t.stops.map((s) => s.name) : []), t.destination?.name].filter(Boolean) as string[];

  return (
    <div className="bg-bg text-[13px] leading-relaxed text-ink">
      <PrintBar back={`/trips/${t.id}`} />
      <GenerateMission tripId={t.id} defaultLang={lang} again />
      <section className="sheet">
        <div className="h-[80mm] rounded-md bg-cover bg-center" style={{ backgroundImage: `linear-gradient(180deg, rgba(46,139,110,.25), rgba(11,79,108,.8)), url("${tripPhoto(t).url}")` }}>
          <div className="flex h-full flex-col justify-end p-6 text-white">
            <div className="text-sm font-bold uppercase tracking-widest">{tr("Top secret")}</div>
            <h1 className="text-4xl font-extrabold">{m.title}</h1>
            <div>{tr("Agents: {names}", { names: household.children.map((c) => c.name).join(", ") })} · {f.range(t.from, t.to)} {t.year}</div>
          </div>
        </div>
        <p className="mt-5 text-base">{m.intro}</p>
        <H>{tr("The route")}</H>
        <div className="flex flex-wrap items-center gap-2">
          {route.map((r, i) => (
            <span key={i} className="flex items-center gap-2"><span className="rounded-full border-2 border-blue px-3 py-1 font-bold">{r}</span>{i < route.length - 1 && <span className="text-blue">→</span>}</span>
          ))}
        </div>
        {m.words.length > 0 && <>
          <H>{tr("First words")}</H>
          <table className="w-full">
            <tbody>{m.words.map((w, i) => <tr key={i} className="border-t border-line"><td className="py-1 font-bold">{w.word}</td><td className="italic text-muted">{tr("say “{word}”", { word: w.say })}</td><td>{w.meaning}</td></tr>)}</tbody>
          </table>
        </>}
      </section>
      {m.chapters.map((c, i) => (
        <section key={i} className="sheet">
          <div className="text-xs font-bold uppercase text-muted">{tr("Chapter {n}", { n: i + 1 })}</div>
          <h2 className="text-2xl font-extrabold text-blue">{c.place}</h2>
          <p className="mt-2">{c.story}</p>
          <H>{tr("Challenges")}</H>
          <ul className="space-y-3">{c.challenges.map((x, k) => <li key={k} className="flex gap-3"><span className="mt-1 inline-block h-4 w-4 shrink-0 border-2 border-ink" />{x}</li>)}</ul>
          <H>{tr("Did you know?")}</H>
          <ul className="list-disc pl-5">{c.facts.map((x, k) => <li key={k}>{x}</li>)}</ul>
          <div className="mt-4 h-[60mm] rounded-md border-2 border-dashed border-line p-2 text-xs text-muted">{tr("Draw what you saw here")}</div>
        </section>
      ))}
      <section className="sheet">
        <H>{tr("Quiz")}</H>
        <ol className="list-decimal space-y-3 pl-5">{m.quiz.map((q, i) => <li key={i}>{q.q}<div className="mt-1 h-5 border-b border-dotted border-muted" /></li>)}</ol>
        <H>{tr("Family challenge")}</H>
        <p>{m.familyChallenge}</p>
        <H>{tr("Pack your suitcase")}</H>
        <div className="grid grid-cols-2 gap-4">
          <ul className="space-y-1">{m.packing.map((x, i) => <li key={i} className="flex gap-2"><span className="mt-1 inline-block h-3.5 w-3.5 border border-ink" />{x}</li>)}</ul>
          <div className="h-[55mm] rounded-xl border-2 border-dashed border-line p-2 text-xs text-muted">{tr("Draw your suitcase")}</div>
        </div>
        <div className="mt-8 rotate-180 border-t border-line pt-2 text-[11px] text-muted">
          <b>{tr("Answers:")}</b> {m.quiz.map((q, i) => `${i + 1}. ${q.a}`).join(" · ")}
        </div>
      </section>
    </div>
  );
}

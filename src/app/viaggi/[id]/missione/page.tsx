import { notFound, redirect } from "next/navigation";
import { PrintBar } from "@/components/print/print-bar";
import { STATUS_ORDER } from "@/domain/trips/types";
import { fmtRange } from "@/lib/format";
import { photoForType } from "@/lib/photos";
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
  const { household, store } = await requireHousehold(`/viaggi/${id}/missione`);
  const t = await store.getTrip(household.id, id);
  if (!t) notFound();
  if (!(await check(store, household.id, "kidsPdf", t.year, t.id)).ok) redirect("/prezzi");
  if (STATUS_ORDER.indexOf(t.status) < STATUS_ORDER.indexOf("pianificato") || !household.children.length) redirect(`/viaggi/${t.id}`);
  const m = t.kidsMission as KidsMission | undefined;
  if (!m) return (<div className="bg-bg"><PrintBar back={`/viaggi/${t.id}`} /><GenerateMission tripId={t.id} /></div>);
  const route = [household.homeCity, ...t.stops.map((s) => s.name), t.destination?.name].filter(Boolean) as string[];

  return (
    <div className="bg-bg text-[13px] leading-relaxed text-ink">
      <PrintBar back={`/viaggi/${t.id}`} />
      <section className="sheet">
        <div className="h-[80mm] rounded-md bg-cover bg-center" style={{ backgroundImage: `linear-gradient(180deg, rgba(46,139,110,.25), rgba(11,79,108,.8)), url("${t.photoUrl ?? photoForType(t.type).url}")` }}>
          <div className="flex h-full flex-col justify-end p-6 text-white">
            <div className="text-sm font-bold uppercase tracking-widest">Top secret</div>
            <h1 className="text-4xl font-extrabold">{m.title}</h1>
            <div>Agenti: {household.children.map((c) => c.name).join(", ")} · {fmtRange(t.from, t.to)} {t.year}</div>
          </div>
        </div>
        <p className="mt-5 text-base">{m.intro}</p>
        <H>La rotta</H>
        <div className="flex flex-wrap items-center gap-2">
          {route.map((r, i) => (
            <span key={i} className="flex items-center gap-2"><span className="rounded-full border-2 border-blue px-3 py-1 font-bold">{r}</span>{i < route.length - 1 && <span className="text-blue">→</span>}</span>
          ))}
        </div>
        {m.words.length > 0 && <>
          <H>Le prime parole</H>
          <table className="w-full">
            <tbody>{m.words.map((w, i) => <tr key={i} className="border-t border-line"><td className="py-1 font-bold">{w.word}</td><td className="italic text-muted">si dice “{w.say}”</td><td>{w.meaning}</td></tr>)}</tbody>
          </table>
        </>}
      </section>
      {m.chapters.map((c, i) => (
        <section key={i} className="sheet">
          <div className="text-xs font-bold uppercase text-muted">Capitolo {i + 1}</div>
          <h2 className="text-2xl font-extrabold text-blue">{c.place}</h2>
          <p className="mt-2">{c.story}</p>
          <H>Le sfide</H>
          <ul className="space-y-3">{c.challenges.map((x, k) => <li key={k} className="flex gap-3"><span className="mt-1 inline-block h-4 w-4 shrink-0 border-2 border-ink" />{x}</li>)}</ul>
          <H>Lo sapevi?</H>
          <ul className="list-disc pl-5">{c.facts.map((x, k) => <li key={k}>{x}</li>)}</ul>
          <div className="mt-4 h-[60mm] rounded-md border-2 border-dashed border-line p-2 text-xs text-muted">Disegna qui quello che hai visto</div>
        </section>
      ))}
      <section className="sheet">
        <H>Quiz</H>
        <ol className="list-decimal space-y-3 pl-5">{m.quiz.map((q, i) => <li key={i}>{q.q}<div className="mt-1 h-5 border-b border-dotted border-muted" /></li>)}</ol>
        <H>Sfida in famiglia</H>
        <p>{m.familyChallenge}</p>
        <H>Prepara il trolley</H>
        <div className="grid grid-cols-2 gap-4">
          <ul className="space-y-1">{m.packing.map((x, i) => <li key={i} className="flex gap-2"><span className="mt-1 inline-block h-3.5 w-3.5 border border-ink" />{x}</li>)}</ul>
          <div className="h-[55mm] rounded-xl border-2 border-dashed border-line p-2 text-xs text-muted">Disegna il tuo trolley</div>
        </div>
        <div className="mt-8 rotate-180 border-t border-line pt-2 text-[11px] text-muted">
          <b>Risposte:</b> {m.quiz.map((q, i) => `${i + 1}. ${q.a}`).join(" · ")}
        </div>
      </section>
    </div>
  );
}

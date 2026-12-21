"use client";
import { useRef, useState } from "react";
import { Compass, Loader2, Send, Sparkles } from "lucide-react";
import { Badge, useApp } from "@/components/app-shell";
import { PageHero, SectionCard, btnPrimary } from "@/components/page-hero";
import { IMAGES } from "@/lib/images";
import { buildHouseholdCalendar } from "@/domain/planner/calendars";
import { generateOpportunities } from "@/domain/planner/opportunities";
import { optimizeAnnualPlan } from "@/domain/planner/optimizer";

interface Msg { role: "user" | "assistant"; text: string; source?: string }
export default function AdvisorPage() {
  const { t, state, language } = useApp();
  const [messages, setMessages] = useState<Msg[]>([]);
  const [input, setInput] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const endRef = useRef<HTMLDivElement>(null);

  async function send(text?: string) {
    const message = (text ?? input).trim();
    if (!message || busy) return;
    setInput(""); setError(""); setBusy(true);
    setMessages((m) => [...m, { role: "user", text: message }]);
    try {
      const res = await fetch("/api/advisor", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          message, locale: language,
          context: (() => {
            const built = buildHouseholdCalendar({
              year: state.year, countryCode: state.household.country, regionCode: state.household.region,
              adults: state.household.adults.map((a) => ({ id: a.id, name: a.name, annualLeaveDays: a.annualLeaveDays, workingWeekdays: a.workingWeekdays, unavailableDates: a.unavailableDates })),
              children: state.household.children.map((c) => ({ id: c.id, name: c.name })),
            });
            const opps = generateOpportunities(built.calendar, { maxDays: 14, maxExtensionDays: 4, minimumDays: 3 });
            const plan = optimizeAnnualPlan(built.calendar, opps, { mode: state.mode, annualBudgetEur: state.household.budgetEur, maxTrips: 8 });
            return {
              locale: language,
              profile: {
                homeCity: state.household.city, homeCountry: state.household.country,
                adults: state.household.adults.length, children: state.household.children.length,
                annualBudgetEur: state.household.budgetEur, interests: state.profile.interests,
                travelStyles: state.profile.interests, preferredTransport: state.profile.transport, pace: state.profile.pace,
              },
              opportunities: plan.selected.slice(0, 8).map((o) => ({
                title: o.title, startDate: o.startDate, endDate: o.endDate, calendarDays: o.calendarDays,
                estimatedCostEur: o.estimatedCostEur, costConfidence: o.costConfidence,
                leaveDaysTotal: Object.values(o.leaveByAdult).reduce((a, b) => a + b, 0), explanation: o.explanation,
              })),
              plan: {
                mode: state.mode, totalCalendarDays: plan.totalCalendarDays,
                totalEstimatedCostEur: plan.totalEstimatedCostEur, unusedBudgetEur: plan.unusedBudgetEur,
                selectedTitles: plan.selected.map((o) => o.title), searchComplete: plan.searchComplete,
              },
            };
          })(),
          history: messages.slice(-8),
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data?.error ?? data?.message ?? `Advisor unavailable (${res.status})`);
      const reply = data.reply ?? data.message ?? data.text ?? "";
      if (!reply) throw new Error("Empty advisor reply.");
      setMessages((m) => [...m, { role: "assistant", text: String(reply), source: data.source ?? (data.configured === false ? "deterministic-fallback" : "ai") }]);
    } catch (e) {
      setError(e instanceof Error ? e.message : t("error"));
    } finally {
      setBusy(false);
      setTimeout(() => endRef.current?.scrollIntoView({ behavior: "smooth" }), 50);
    }
  }
  const starters = [
    "Why is the balanced plan a good fit for our family?",
    "Suggest a less crowded alternative to Paris for a city break.",
    "How can we travel more sustainably this year?",
    "Which trips should we prioritize with our budget?",
  ];
  return (
    <div className="mx-auto max-w-4xl px-4 pb-20 pt-8 sm:px-6">
      <PageHero image={IMAGES.train} size="sm" eyebrow={<><Sparkles size={13} /> {t("navAdvisor")}</>}
        title={t("advisorTitle")} subtitle={t("advisorSub")}>
        <div className="flex flex-wrap gap-2">
          <Badge kind="verified">{t("verified")}</Badge>
          <Badge kind="estimate">{t("estimate")}</Badge>
          <Badge kind="ai">{t("aiSuggestion")}</Badge>
        </div>
      </PageHero>
      <SectionCard className="mt-6 !bg-[#FFFDF8]">
        <div className="max-h-[55vh] space-y-4 overflow-y-auto pr-1" aria-live="polite">
          {messages.length === 0 && (
            <div className="py-2">
              <div className="flex items-start gap-3">
                <span className="grid h-11 w-11 shrink-0 place-items-center rounded-full bg-gradient-to-br from-ocean to-leaf text-white shadow-sm"><Compass size={20} /></span>
                <div className="rounded-[1.4rem] rounded-tl-md bg-sand px-5 py-4">
                  <p className="text-sm font-semibold leading-6 text-ink/75">{t("advisorSub")}</p>
                </div>
              </div>
              <div className="mt-5 flex flex-wrap gap-2 pl-0 sm:pl-14">
                {starters.map((s) => (
                  <button key={s} onClick={() => send(s)}
                    className="inline-flex min-h-11 items-center gap-2 rounded-full border border-ocean/20 bg-white px-4 py-2 text-left text-[13px] font-semibold text-ink/75 shadow-sm transition hover:-translate-y-0.5 hover:border-ocean/50 hover:text-ocean focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ocean/50">
                    <Sparkles size={14} className="shrink-0 text-coral" />{s}
                  </button>
                ))}
              </div>
            </div>
          )}
          {messages.map((m, i) => (
            <div key={i} className={`flex items-start gap-3 ${m.role === "user" ? "flex-row-reverse" : ""}`}>
              {m.role === "assistant"
                ? <span className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-gradient-to-br from-ocean to-leaf text-white shadow-sm"><Compass size={18} /></span>
                : <span className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-coral text-sm font-extrabold text-white shadow-sm">{(state.household.adults[0]?.name ?? "R").slice(0, 1).toUpperCase()}</span>}
              <div className={`max-w-[82%] whitespace-pre-wrap px-5 py-3.5 text-sm leading-6 shadow-sm ${m.role === "user" ? "rounded-[1.4rem] rounded-tr-md bg-ocean text-white" : "rounded-[1.4rem] rounded-tl-md bg-sand text-ink"}`}>
                {m.text}
                {m.role === "assistant" && m.source && (
                  <div className="mt-2"><Badge kind={m.source.includes("fallback") ? "estimate" : "ai"}>{m.source.includes("fallback") ? "Deterministic explanation (AI not configured)" : t("aiSuggestion")}</Badge></div>
                )}
              </div>
            </div>
          ))}
          {busy && <div className="flex items-center gap-3"><span className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-gradient-to-br from-ocean to-leaf text-white"><Compass size={18} /></span><p className="flex items-center gap-2 rounded-[1.4rem] rounded-tl-md bg-sand px-5 py-3.5 text-sm font-semibold text-ink/60"><Loader2 className="animate-spin" size={16} />{t("loading")}</p></div>}
          <div ref={endRef} />
        </div>
        {error && <p role="alert" className="mt-4 rounded-xl bg-red-50 px-4 py-3 text-sm text-red-700">{error}</p>}
        <form className="mt-5 flex flex-col gap-2 border-t border-ink/5 pt-5 sm:flex-row" onSubmit={(e) => { e.preventDefault(); send(); }}>
          <label className="sr-only" htmlFor="advisor-input">{t("advisorTitle")}</label>
          <input id="advisor-input" value={input} maxLength={2000} onChange={(e) => setInput(e.target.value)} placeholder={t("advisorPlaceholder")}
            className="min-h-12 flex-1 rounded-full border border-ink/10 bg-sand/70 px-5 py-3 text-sm outline-none transition placeholder:text-ink/40 focus:border-ocean focus:bg-white focus:ring-2 focus:ring-ocean/25" />
          <button disabled={busy || !input.trim()} className={`${btnPrimary} shrink-0 px-6`}>
            <Send size={15} />{t("send")}
          </button>
        </form>
      </SectionCard>
    </div>
  );
}

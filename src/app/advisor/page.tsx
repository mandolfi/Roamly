"use client";
import { useRef, useState } from "react";
import { Loader2, Send, Sparkles } from "lucide-react";
import { Badge, Card, inputCls, useApp } from "@/components/app-shell";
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
      <h1 className="flex items-center gap-2 text-3xl font-extrabold tracking-tight"><Sparkles className="text-ocean" />{t("advisorTitle")}</h1>
      <p className="mt-2 text-sm leading-6 text-ink/60">{t("advisorSub")}</p>
      <div className="mt-3 flex flex-wrap gap-2"><Badge kind="verified">{t("verified")}</Badge><Badge kind="estimate">{t("estimate")}</Badge><Badge kind="ai">{t("aiSuggestion")}</Badge></div>
      <Card className="mt-6">
        <div className="max-h-[55vh] space-y-4 overflow-y-auto pr-1" aria-live="polite">
          {messages.length === 0 && (
            <div>
              <p className="text-sm text-ink/55">{t("empty")}</p>
              <div className="mt-4 flex flex-wrap gap-2">
                {starters.map((s) => <button key={s} onClick={() => send(s)} className="rounded-full bg-sand px-4 py-2 text-left text-xs font-semibold text-ink/70 hover:bg-sky">{s}</button>)}
              </div>
            </div>
          )}
          {messages.map((m, i) => (
            <div key={i} className={`flex ${m.role === "user" ? "justify-end" : "justify-start"}`}>
              <div className={`max-w-[85%] whitespace-pre-wrap rounded-3xl px-5 py-3.5 text-sm leading-6 ${m.role === "user" ? "bg-ocean text-white" : "bg-sand text-ink"}`}>
                {m.text}
                {m.role === "assistant" && m.source && (
                  <div className="mt-2"><Badge kind={m.source.includes("fallback") ? "estimate" : "ai"}>{m.source.includes("fallback") ? "Deterministic explanation (AI not configured)" : t("aiSuggestion")}</Badge></div>
                )}
              </div>
            </div>
          ))}
          {busy && <p className="flex items-center gap-2 text-sm text-ink/50"><Loader2 className="animate-spin" size={16} />{t("loading")}</p>}
          <div ref={endRef} />
        </div>
        {error && <p role="alert" className="mt-4 rounded-xl bg-red-50 px-4 py-3 text-sm text-red-700">{error}</p>}
        <form className="mt-5 flex gap-2" onSubmit={(e) => { e.preventDefault(); send(); }}>
          <label className="sr-only" htmlFor="advisor-input">{t("advisorTitle")}</label>
          <input id="advisor-input" className={inputCls} value={input} maxLength={2000} onChange={(e) => setInput(e.target.value)} placeholder={t("advisorPlaceholder")} />
          <button disabled={busy || !input.trim()} className="inline-flex shrink-0 items-center gap-2 rounded-xl bg-coral px-5 py-2.5 text-sm font-bold text-white disabled:opacity-40">
            <Send size={15} />{t("send")}
          </button>
        </form>
      </Card>
    </div>
  );
}

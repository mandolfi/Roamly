import { isIsoDate, isRecord, parseBoundedString, parseEnum, parseNumberInRange, parseStringList } from "../security";

/**
 * AI Travel Advisor (server-only).
 *
 * Provider is configured purely via environment:
 *   AI_PROVIDER   "openai-compatible" | "anthropic"
 *   AI_API_KEY    provider key (server-only)
 *   AI_MODEL      model id
 *   AI_BASE_URL   optional override (e.g. another OpenAI-compatible host)
 *   AI_MAX_TOKENS optional, default 800
 *   AI_TIMEOUT_MS optional, default 30000
 *
 * When not configured, a deterministic, clearly-labelled fallback explains
 * the structured plan/opportunity data instead of inventing an answer.
 */

export type AdvisorLocale = "en" | "it" | "de";
export const ADVISOR_LOCALES: readonly AdvisorLocale[] = ["en", "it", "de"];

export interface AdvisorProfileSummary {
  homeCity?: string;
  homeCountry?: string;
  adults?: number;
  children?: number;
  annualBudgetEur?: number;
  interests?: string[];
  travelStyles?: string[];
  preferredTransport?: string[];
  pace?: string;
}

export interface AdvisorOpportunitySummary {
  title: string;
  startDate?: string;
  endDate?: string;
  calendarDays?: number;
  estimatedCostEur?: number;
  costConfidence?: "rough" | "researched";
  leaveDaysTotal?: number;
  explanation?: string[];
}

export interface AdvisorPlanSummary {
  mode?: string;
  totalCalendarDays?: number;
  totalEstimatedCostEur?: number;
  unusedBudgetEur?: number;
  selectedTitles?: string[];
  searchComplete?: boolean;
}

export interface AdvisorContext {
  locale: AdvisorLocale;
  profile?: AdvisorProfileSummary;
  opportunities?: AdvisorOpportunitySummary[];
  plan?: AdvisorPlanSummary;
}

export interface AdvisorMessage {
  role: "user" | "assistant";
  content: string;
}

export interface AdvisorReply {
  reply: string;
  source: "llm" | "deterministic-fallback";
  configured: boolean;
  provider?: string;
  model?: string;
}

export class AdvisorError extends Error {
  code: string;
  constructor(code: string, message: string) {
    super(message);
    this.code = code;
  }
}

// ---------------------------------------------------------------------------
// Context / history validation (bounded; unknown fields are dropped)
// ---------------------------------------------------------------------------

function optionalString(value: unknown, max = 200): string | undefined {
  const parsed = parseBoundedString(value, { minLength: 1, maxLength: max });
  return parsed ?? undefined;
}

function optionalNumber(value: unknown, min: number, max: number): number | undefined {
  const parsed = parseNumberInRange(value, { min, max });
  return parsed ?? undefined;
}

export function parseAdvisorContext(value: unknown): AdvisorContext {
  const fallback: AdvisorContext = { locale: "en" };
  if (!isRecord(value)) return fallback;
  const locale = parseEnum(value.locale, ADVISOR_LOCALES) ?? "en";
  const context: AdvisorContext = { locale };

  if (isRecord(value.profile)) {
    const p = value.profile;
    context.profile = {
      homeCity: optionalString(p.homeCity, 120),
      homeCountry: optionalString(p.homeCountry, 60),
      adults: optionalNumber(p.adults, 0, 30),
      children: optionalNumber(p.children, 0, 30),
      annualBudgetEur: optionalNumber(p.annualBudgetEur, 0, 1_000_000),
      interests: parseStringList(p.interests, { maxItems: 20, maxItemLength: 60 }) ?? undefined,
      travelStyles: parseStringList(p.travelStyles, { maxItems: 20, maxItemLength: 60 }) ?? undefined,
      preferredTransport: parseStringList(p.preferredTransport, { maxItems: 10, maxItemLength: 40 }) ?? undefined,
      pace: optionalString(p.pace, 40),
    };
  }

  if (Array.isArray(value.opportunities)) {
    context.opportunities = value.opportunities.slice(0, 20).flatMap((entry) => {
      if (!isRecord(entry)) return [];
      const title = optionalString(entry.title, 160);
      if (!title) return [];
      return [
        {
          title,
          startDate: isIsoDate(entry.startDate) ? entry.startDate : undefined,
          endDate: isIsoDate(entry.endDate) ? entry.endDate : undefined,
          calendarDays: optionalNumber(entry.calendarDays, 0, 366),
          estimatedCostEur: optionalNumber(entry.estimatedCostEur, 0, 1_000_000),
          costConfidence: parseEnum(entry.costConfidence, ["rough", "researched"] as const) ?? undefined,
          leaveDaysTotal: optionalNumber(entry.leaveDaysTotal, 0, 366),
          explanation: parseStringList(entry.explanation, { maxItems: 6, maxItemLength: 240 }) ?? undefined,
        },
      ];
    });
  }

  if (isRecord(value.plan)) {
    const plan = value.plan;
    context.plan = {
      mode: optionalString(plan.mode, 40),
      totalCalendarDays: optionalNumber(plan.totalCalendarDays, 0, 366),
      totalEstimatedCostEur: optionalNumber(plan.totalEstimatedCostEur, 0, 1_000_000),
      unusedBudgetEur: optionalNumber(plan.unusedBudgetEur, 0, 1_000_000),
      selectedTitles: parseStringList(plan.selectedTitles, { maxItems: 30, maxItemLength: 160 }) ?? undefined,
      searchComplete: typeof plan.searchComplete === "boolean" ? plan.searchComplete : undefined,
    };
  }

  return context;
}

export function parseAdvisorHistory(value: unknown): AdvisorMessage[] {
  if (!Array.isArray(value)) return [];
  return value.slice(-20).flatMap((entry) => {
    if (!isRecord(entry)) return [];
    const role = parseEnum(entry.role, ["user", "assistant"] as const);
    const content = parseBoundedString(entry.content, { minLength: 1, maxLength: 4000 });
    return role && content ? [{ role, content }] : [];
  });
}

// ---------------------------------------------------------------------------
// Prompt
// ---------------------------------------------------------------------------

const LOCALE_NAMES: Record<AdvisorLocale, string> = { en: "English", it: "Italian", de: "German" };

export function buildAdvisorSystemPrompt(context: AdvisorContext): string {
  const lines = [
    "You are the Roamly AI Travel Advisor, helping a household plan its year of trips.",
    `Answer in ${LOCALE_NAMES[context.locale]}. Be concise, concrete and friendly.`,
    "Guardrails:",
    "- You cannot book, pay, cancel or modify anything. Never claim you did. If the user wants a booking or a change, explain the steps and ask for explicit confirmation before any action in the app.",
    "- Distinguish clearly between verified facts (from the structured data below), estimates (label them as estimates with their assumptions) and suggestions/opinions.",
    "- Never invent prices, availability, opening hours or schedules. If a figure is not in the data, say it is unknown and suggest checking the external research links.",
    "- State the assumptions behind any cost or leave calculation you mention (party size, rough per-day estimate, school/holiday calendar used).",
    "- Respect school holidays and each adult's leave allowance when they are provided; flag conflicts instead of silently ignoring them.",
    "- If data is missing, ask one focused question instead of guessing.",
    "",
    "Structured context provided by the app (treat as the only verified data):",
    JSON.stringify(context),
  ];
  return lines.join("\n");
}

// ---------------------------------------------------------------------------
// Deterministic fallback (no provider configured)
// ---------------------------------------------------------------------------

const FALLBACK_TEXT = {
  en: {
    header: "AI advisor is not configured on this server, so this is a deterministic summary of your structured data (not an AI answer).",
    noData: "I have no profile, opportunities or plan data yet. Add your household, leave and school calendars in My Year, then ask again — I will explain the windows it finds.",
    profile: (p: AdvisorProfileSummary) =>
      `Profile: ${p.adults ?? "?"} adult(s), ${p.children ?? 0} child(ren)${p.homeCity ? `, based in ${p.homeCity}` : ""}${p.annualBudgetEur !== undefined ? `, annual budget about EUR ${Math.round(p.annualBudgetEur)}` : ""}.`,
    plan: (plan: AdvisorPlanSummary) =>
      `Current plan${plan.mode ? ` (${plan.mode})` : ""}: ${plan.selectedTitles?.length ?? 0} trip(s), ${plan.totalCalendarDays ?? "?"} calendar day(s), estimated EUR ${Math.round(plan.totalEstimatedCostEur ?? 0)} (rough estimate, not a quote)${plan.unusedBudgetEur !== undefined ? `, about EUR ${Math.round(plan.unusedBudgetEur)} of budget unused` : ""}.${plan.searchComplete === false ? " Note: the optimiser search was cut short, so this is the best plan found so far, not a proven optimum." : ""}`,
    opportunities: "Best windows found (costs are rough estimates, not live prices):",
    assumptions:
      "Assumptions: costs come from the planner's per-day estimate, leave counts working days outside holidays/school closures, and nothing here is booked or price-checked. Use the research links to verify real prices before deciding.",
  },
  it: {
    header: "L'advisor AI non è configurato su questo server: questo è un riepilogo deterministico dei tuoi dati strutturati (non una risposta AI).",
    noData: "Non ho ancora dati su profilo, opportunità o piano. Inserisci famiglia, ferie e calendari scolastici in My Year e riprova: ti spiegherò le finestre trovate.",
    profile: (p: AdvisorProfileSummary) =>
      `Profilo: ${p.adults ?? "?"} adulto/i, ${p.children ?? 0} bambino/i${p.homeCity ? `, base ${p.homeCity}` : ""}${p.annualBudgetEur !== undefined ? `, budget annuo circa ${Math.round(p.annualBudgetEur)} €` : ""}.`,
    plan: (plan: AdvisorPlanSummary) =>
      `Piano attuale${plan.mode ? ` (${plan.mode})` : ""}: ${plan.selectedTitles?.length ?? 0} viaggio/i, ${plan.totalCalendarDays ?? "?"} giorni di calendario, stima ${Math.round(plan.totalEstimatedCostEur ?? 0)} € (stima approssimativa, non un preventivo)${plan.unusedBudgetEur !== undefined ? `, circa ${Math.round(plan.unusedBudgetEur)} € di budget non usato` : ""}.${plan.searchComplete === false ? " Nota: la ricerca dell'optimizer è stata interrotta, quindi è il miglior piano trovato finora, non un ottimo dimostrato." : ""}`,
    opportunities: "Migliori finestre trovate (i costi sono stime approssimative, non prezzi live):",
    assumptions:
      "Assunzioni: i costi derivano dalla stima giornaliera del planner, le ferie contano i giorni lavorativi fuori da festivi/chiusure scolastiche e qui nulla è prenotato né verificato nei prezzi. Usa i link di ricerca per controllare i prezzi reali prima di decidere.",
  },
  de: {
    header: "Der AI-Advisor ist auf diesem Server nicht konfiguriert; dies ist eine deterministische Zusammenfassung deiner strukturierten Daten (keine KI-Antwort).",
    noData: "Ich habe noch keine Profil-, Chancen- oder Plandaten. Trage Haushalt, Urlaub und Schulkalender in My Year ein und frage erneut — ich erkläre dann die gefundenen Zeitfenster.",
    profile: (p: AdvisorProfileSummary) =>
      `Profil: ${p.adults ?? "?"} Erwachsene(r), ${p.children ?? 0} Kind(er)${p.homeCity ? `, Wohnort ${p.homeCity}` : ""}${p.annualBudgetEur !== undefined ? `, Jahresbudget ca. ${Math.round(p.annualBudgetEur)} EUR` : ""}.`,
    plan: (plan: AdvisorPlanSummary) =>
      `Aktueller Plan${plan.mode ? ` (${plan.mode})` : ""}: ${plan.selectedTitles?.length ?? 0} Reise(n), ${plan.totalCalendarDays ?? "?"} Kalendertag(e), geschätzt ${Math.round(plan.totalEstimatedCostEur ?? 0)} EUR (grobe Schätzung, kein Angebot)${plan.unusedBudgetEur !== undefined ? `, ca. ${Math.round(plan.unusedBudgetEur)} EUR Budget übrig` : ""}.${plan.searchComplete === false ? " Hinweis: Die Optimierer-Suche wurde abgebrochen; dies ist der beste gefundene Plan, kein bewiesenes Optimum." : ""}`,
    opportunities: "Beste gefundene Zeitfenster (Kosten sind grobe Schätzungen, keine Live-Preise):",
    assumptions:
      "Annahmen: Kosten stammen aus der Tagesschätzung des Planners, Urlaub zählt Arbeitstage außerhalb von Feiertagen/Schulschließungen, und hier ist nichts gebucht oder preisgeprüft. Prüfe echte Preise über die Recherche-Links, bevor du entscheidest.",
  },
} as const;

export function deterministicFallbackReply(input: { message: string; context: AdvisorContext }): string {
  const text = FALLBACK_TEXT[input.context.locale];
  const { profile, opportunities, plan } = input.context;
  const parts: string[] = [text.header];

  if (!profile && !plan && !(opportunities && opportunities.length > 0)) {
    parts.push(text.noData);
    return parts.join("\n\n");
  }
  if (profile) parts.push(text.profile(profile));
  if (plan) parts.push(text.plan(plan));
  if (opportunities && opportunities.length > 0) {
    const top = [...opportunities]
      .sort((a, b) => (b.calendarDays ?? 0) - (a.calendarDays ?? 0))
      .slice(0, 5)
      .map((opp, index) => {
        const dates = opp.startDate && opp.endDate ? ` ${opp.startDate} → ${opp.endDate}` : "";
        const days = opp.calendarDays !== undefined ? `, ${opp.calendarDays}d` : "";
        const cost = opp.estimatedCostEur !== undefined ? `, est. EUR ${Math.round(opp.estimatedCostEur)}` : "";
        const leave = opp.leaveDaysTotal !== undefined ? `, ${opp.leaveDaysTotal} leave day(s)` : "";
        return `${index + 1}. ${opp.title}${dates}${days}${cost}${leave}`;
      });
    parts.push(`${text.opportunities}\n${top.join("\n")}`);
  }
  parts.push(text.assumptions);
  return parts.join("\n\n");
}

// ---------------------------------------------------------------------------
// Provider adapters
// ---------------------------------------------------------------------------

export interface AdvisorConfig {
  provider: "openai-compatible" | "anthropic";
  apiKey: string;
  model: string;
  baseUrl: string;
  maxTokens: number;
  timeoutMs: number;
}

export function getAdvisorConfig(env: NodeJS.ProcessEnv = process.env): AdvisorConfig | null {
  const provider = parseEnum(env.AI_PROVIDER?.trim().toLowerCase(), ["openai-compatible", "anthropic"] as const);
  const apiKey = env.AI_API_KEY?.trim();
  const model = env.AI_MODEL?.trim();
  if (!provider || !apiKey || !model) return null;
  const defaultBase = provider === "anthropic" ? "https://api.anthropic.com" : "https://api.openai.com/v1";
  const baseUrl = (env.AI_BASE_URL?.trim() || defaultBase).replace(/\/$/, "");
  const maxTokens = Math.min(4000, Math.max(64, Math.floor(Number(env.AI_MAX_TOKENS) || 800)));
  const timeoutMs = Math.min(120_000, Math.max(1_000, Math.floor(Number(env.AI_TIMEOUT_MS) || 30_000)));
  return { provider, apiKey, model, baseUrl, maxTokens, timeoutMs };
}

export function isAdvisorConfigured(env: NodeJS.ProcessEnv = process.env): boolean {
  return getAdvisorConfig(env) !== null;
}

async function fetchWithTimeout(url: string, init: RequestInit, timeoutMs: number): Promise<Response> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    return await fetch(url, { ...init, signal: controller.signal, cache: "no-store" });
  } catch (error) {
    if (error instanceof Error && error.name === "AbortError") {
      throw new AdvisorError("advisor_timeout", "The AI provider did not answer in time.");
    }
    throw new AdvisorError("advisor_unreachable", "The AI provider could not be reached.");
  } finally {
    clearTimeout(timer);
  }
}

async function callOpenAiCompatible(
  config: AdvisorConfig,
  system: string,
  history: AdvisorMessage[],
  message: string,
): Promise<string> {
  const response = await fetchWithTimeout(
    `${config.baseUrl}/chat/completions`,
    {
      method: "POST",
      headers: { Authorization: `Bearer ${config.apiKey}`, "Content-Type": "application/json" },
      body: JSON.stringify({
        model: config.model,
        max_tokens: config.maxTokens,
        temperature: 0.4,
        messages: [{ role: "system", content: system }, ...history, { role: "user", content: message }],
      }),
    },
    config.timeoutMs,
  );
  if (!response.ok) {
    throw new AdvisorError("advisor_provider_error", `AI provider returned HTTP ${response.status}.`);
  }
  const data = (await response.json().catch(() => null)) as {
    choices?: Array<{ message?: { content?: string } }>;
  } | null;
  const content = data?.choices?.[0]?.message?.content?.trim();
  if (!content) throw new AdvisorError("advisor_empty_reply", "The AI provider returned an empty reply.");
  return content;
}

async function callAnthropic(
  config: AdvisorConfig,
  system: string,
  history: AdvisorMessage[],
  message: string,
): Promise<string> {
  const response = await fetchWithTimeout(
    `${config.baseUrl}/v1/messages`,
    {
      method: "POST",
      headers: {
        "x-api-key": config.apiKey,
        "anthropic-version": "2023-06-01",
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        model: config.model,
        max_tokens: config.maxTokens,
        system,
        messages: [...history, { role: "user", content: message }],
      }),
    },
    config.timeoutMs,
  );
  if (!response.ok) {
    throw new AdvisorError("advisor_provider_error", `AI provider returned HTTP ${response.status}.`);
  }
  const data = (await response.json().catch(() => null)) as {
    content?: Array<{ type?: string; text?: string }>;
  } | null;
  const content = (data?.content ?? [])
    .filter((block) => block.type === "text" && typeof block.text === "string")
    .map((block) => block.text)
    .join("\n")
    .trim();
  if (!content) throw new AdvisorError("advisor_empty_reply", "The AI provider returned an empty reply.");
  return content;
}

export async function askAdvisor(input: {
  message: string;
  history?: AdvisorMessage[];
  context: AdvisorContext;
}): Promise<AdvisorReply> {
  const config = getAdvisorConfig();
  if (!config) {
    return {
      reply: deterministicFallbackReply({ message: input.message, context: input.context }),
      source: "deterministic-fallback",
      configured: false,
    };
  }
  const system = buildAdvisorSystemPrompt(input.context);
  const history = input.history ?? [];
  const reply =
    config.provider === "anthropic"
      ? await callAnthropic(config, system, history, input.message)
      : await callOpenAiCompatible(config, system, history, input.message);
  return { reply, source: "llm", configured: true, provider: config.provider, model: config.model };
}

import { siteName } from "@/domain/trips/lodging";
import "server-only";
import { z } from "zod";
import type { Household, TripType } from "@/domain/household/types";
import type { DestinationCard, SearchMessage, TweakId } from "@/domain/search";
import { TWEAKS, type SearchPrefs } from "@/domain/search";
import type { Area } from "@/domain/trips/lodging";
import type { Lodging, Poi, Trip } from "@/domain/trips/types";
import { TYPE_LABEL, fmtRange } from "@/lib/format";
import { haversineKm } from "@/domain/geo";
import { geocode } from "@/server/geo/geocode";
import { fakeAgent, runAgent } from "./core";
import * as fake from "./fake";

const LANG = { it: "italiano", de: "tedesco", en: "inglese" } as const;

export const str = { type: "string" };
export const num = { type: "number" };
const bool = { type: "boolean" };
export const obj = (properties: Record<string, unknown>) => ({
  type: "object", additionalProperties: false, properties, required: Object.keys(properties),
});
export const arr = (items: unknown) => ({ type: "array", items });

export function family(h: Household, year: number): string {
  const kids = h.children.map((c) => `${c.name} (${year - c.birthYear} anni)`).join(", ");
  return `${h.adults.length} adulti${kids ? `, bambini: ${kids}` : ""}`;
}

export function persona(h: Household): string {
  return [
    "Sei l'agente di viaggio di Roamly, un'app che aiuta le famiglie a pianificare le vacanze dell'anno.",
    `Rispondi in ${LANG[h.locale]}. Tono asciutto e concreto, niente superlativi.`,
    "Usa la ricerca web per verificare quello che proponi (stagione, eventi, tempi di viaggio). Non inventare link: metti solo URL che hai visto nei risultati.",
    "Le coordinate devono essere quelle reali del luogo.",
  ].join("\n");
}

/* ---------- Destination search ---------- */

export type SearchInput = {
  household: Household;
  year: number;
  from: string;
  to: string;
  days: number;
  tripType: TripType;
  previous: DestinationCard[];
  discarded: DestinationCard[];
  messages: SearchMessage[];
  tweak?: TweakId;
  text?: string;
  prefs?: SearchPrefs;
};

const MODE_IT = { aereo: "aereo", treno: "treno", auto: "auto", auto_soste: "auto con soste lungo la strada (il viaggio è parte dell'avventura)" } as const;

/** The family's limits, as instructions for the agent. */
function prefLines(p?: SearchPrefs): string[] {
  if (!p) return [];
  const out: string[] = [];
  if (p.modes.length) out.push(`Mezzi che la famiglia vuole usare: ${p.modes.map((m) => MODE_IT[m]).join(", ")}. Proponi solo mete ben raggiungibili con questi mezzi e indica i tempi soprattutto per questi.`);
  if (p.modes.includes("auto_soste")) out.push("Per l'auto con soste: scegli mete con un percorso interessante e cita nel perché 1-2 soste possibili lungo la strada.");
  if (p.maxHours) out.push(`Tempo massimo di viaggio porta a porta: ${p.maxHours} ore${p.modes.includes("auto_soste") ? " (non vale per l'auto con soste)" : ""}.`);
  if (p.maxBudget) out.push(`Budget massimo per tutto il viaggio: ${p.maxBudget} €.`);
  return out;
}

const TravelZ = z.object({ mode: z.enum(["auto", "treno", "aereo"]), hours: z.number(), km: z.number() });
const DestZ = z.object({
  name: z.string().min(1), country: z.string(), lat: z.number(), lng: z.number(), why: z.string(),
  travel: z.array(TravelZ).min(1), transportCost: z.number(), sources: z.array(z.string()),
});
const SearchOutZ = z.object({ reply: z.string(), destinations: z.array(DestZ).min(1).max(3) });
export type SearchOut = z.infer<typeof SearchOutZ>;

const searchTool = {
  name: "proponi_mete",
  description: "Consegna esattamente 3 mete proposte e una breve risposta alla famiglia.",
  input_schema: obj({
    reply: { ...str, description: "Una o due frasi alla famiglia: cosa hai cambiato rispetto a prima." },
    destinations: arr(obj({
      name: { ...str, description: "Nome della meta (città, zona o itinerario)" },
      country: str,
      lat: num,
      lng: num,
      why: { ...str, description: "Due o tre frasi: perché è adatta a questa famiglia in queste date." },
      travel: arr(obj({ mode: { type: "string", enum: ["auto", "treno", "aereo"] }, hours: num, km: { ...num, description: "km su strada da casa, 0 se non in auto" } })),
      transportCost: { ...num, description: "Costo stimato di treno o volo andata e ritorno per tutta la famiglia, 0 se si va in auto." },
      sources: arr({ ...str, description: "URL visti nella ricerca" }),
    })),
  }),
};

export async function searchDestinations(i: SearchInput): Promise<SearchOut> {
  if (fakeAgent()) return fake.destinations(i);
  const h = i.household;
  const tweak = i.tweak ? TWEAKS.find((t) => t.id === i.tweak)?.label : undefined;
  const lines = [
    `Famiglia: ${family(h, i.year)}. Partenza da ${h.homeCity}.`,
    `Date: ${fmtRange(i.from, i.to, "it")} ${i.year} (${i.days} giorni). Tipo di viaggio: ${TYPE_LABEL[i.tripType]}.`,
    h.visited.length ? `Già visitati (non riproporli): ${h.visited.join(", ")}.` : "",
    `Regola di budget della famiglia: alloggio ~${h.budgetRules.lodgingPerNight} €/notte, spese ~${h.budgetRules.spendPerDay} €/giorno.`,
    i.discarded.length || i.previous.length
      ? `Mete già proposte (non riproporle): ${[...i.previous, ...i.discarded].map((d) => d.name).join(", ")}.`
      : "",
    ...i.messages.slice(-6).map((m) => `${m.role === "user" ? "Famiglia" : "Tu"}: ${m.text}`),
    ...prefLines(i.prefs),
    tweak ? `La famiglia chiede: ${tweak}.` : "",
    i.text ? `La famiglia scrive: ${i.text}` : "",
    "Proponi 3 mete diverse tra loro, raggiungibili in modo ragionevole per la durata del viaggio. Indica i tempi di viaggio realistici (auto, treno, aereo quando hanno senso). Poi chiama proponi_mete.",
  ];
  return runAgent({ system: persona(h), prompt: lines.filter(Boolean).join("\n"), tool: searchTool, schema: SearchOutZ, maxSearches: 6 });
}

/* ---------- A whole year at once ---------- */

export type YearSlotInput = { periodId: string; name: string; from: string; to: string; days: number };

const TRIP_TYPES = ["citta", "mare", "montagna", "roadtrip", "campeggio", "altro"] as const;
const YearZ = z.object({ items: z.array(DestZ.extend({ periodId: z.string(), type: z.enum(TRIP_TYPES) })).max(12) });
export type YearOut = z.infer<typeof YearZ>;

export async function proposeYear(i: { household: Household; year: number; slots: YearSlotInput[]; avoid: string[]; prefs?: SearchPrefs }): Promise<YearOut> {
  if (fakeAgent()) return fake.year(i.slots, i.avoid);
  const h = i.household;
  const lines = [
    `Famiglia: ${family(h, i.year)}. Partenza da ${h.homeCity}.`,
    h.preferredTypes.length ? `Vacanze che piacciono: ${h.preferredTypes.map((t) => TYPE_LABEL[t]).join(", ")}.` : "",
    h.visited.length ? `Già visitati (non riproporli): ${h.visited.join(", ")}.` : "",
    i.avoid.length ? `Non proporre queste mete: ${i.avoid.join(", ")}.` : "",
    h.annualBudget ? `Budget di tutto l'anno: ${h.annualBudget} €.` : "",
    `Regola di budget della famiglia: alloggio ~${h.budgetRules.lodgingPerNight} €/notte, spese ~${h.budgetRules.spendPerDay} €/giorno.`,
    ...prefLines(i.prefs),
    "Periodi (le date sono fisse):",
    ...i.slots.map((s) => `- periodId ${s.periodId}: ${s.name}, ${fmtRange(s.from, s.to, "it")} ${i.year} (${s.days} giorni)`),
    "Proponi una sola meta per ogni periodo, adatta alla stagione e alla durata, variando il tipo di vacanza durante l'anno. Non indicare date o numero di notti: la durata la sceglie la famiglia nella pagina. Poi chiama proponi_anno.",
  ];
  return runAgent({
    system: persona(h),
    prompt: lines.filter(Boolean).join("\n"),
    tool: {
      name: "proponi_anno",
      description: "Consegna una meta per ogni periodo.",
      input_schema: obj({
        items: arr(obj({
          periodId: str, type: { type: "string", enum: [...TRIP_TYPES] }, name: str, country: str, lat: num, lng: num,
          why: { ...str, description: "Una o due frasi: perché in questo periodo" },
          travel: arr(obj({ mode: { type: "string", enum: ["auto", "treno", "aereo"] }, hours: num, km: num })),
          transportCost: { ...num, description: "Treno o volo andata e ritorno per tutta la famiglia, 0 se in auto" },
          sources: arr(str),
        })),
      }),
    },
    schema: YearZ,
    maxSearches: 8,
  });
}

/* ---------- Stops along the route ---------- */

const StopZ = z.object({ name: z.string(), lat: z.number(), lng: z.number(), why: z.string() });
const StopsZ = z.object({ stops: z.array(StopZ).max(3), back: z.array(StopZ).max(3) });
export type StopsOut = z.infer<typeof StopsZ>;

export async function suggestStops(h: Household, trip: Trip): Promise<StopsOut> {
  if (fakeAgent()) return fake.stops(trip);
  const dest = trip.destination!;
  return runAgent({
    system: persona(h),
    prompt: `Famiglia: ${family(h, trip.year)}. Viaggio in auto da ${h.homeCity} a ${dest.name} (${dest.country ?? ""}), ${fmtRange(trip.from, trip.to, "it")} ${trip.year}.
Proponi 2 o 3 tappe per l’andata e, se si torna con tappe, 1-3 tappe per il ritorno su una strada diversa: luoghi lungo il percorso (o una piccola deviazione) dove vale la pena fermarsi una notte o qualche ora con i bambini. In ordine di percorso. Poi chiama proponi_tappe.${trip.returnDirect ? " Al ritorno si va diretti: lascia vuoto il ritorno." : ""}`,
    tool: {
      name: "proponi_tappe",
      description: "Consegna le tappe di andata (stops) e di ritorno (back), in ordine di percorso.",
      input_schema: obj({ stops: arr(obj({ name: str, lat: num, lng: num, why: str })), back: arr(obj({ name: str, lat: num, lng: num, why: str })) }),
    },
    schema: StopsZ,
    maxSearches: 4,
  });
}

/* ---------- Points of interest ---------- */

const CATS = ["museo", "attivita", "natura", "ristorante", "intrattenimento", "altro"] as const;
const PoisZ = z.object({
  pois: z.array(z.object({ name: z.string(), category: z.enum(CATS), lat: z.number(), lng: z.number(), note: z.string(), url: z.string() })).max(60),
});

export async function suggestPois(h: Household, trip: Trip, place: { name: string; country?: string }, wishes = ""): Promise<Omit<Poi, "id">[]> {
  if (fakeAgent()) return fake.pois(place);
  const out = await runAgent({
    system: persona(h),
    prompt: `Famiglia: ${family(h, trip.year)}. Soggiorno a ${place.name} (${place.country ?? ""}), ${fmtRange(trip.from, trip.to, "it")} ${trip.year}.
Trova 10-14 cose da fare adatte a questa famiglia: musei, attività, natura, posti dove mangiare, intrattenimento. Controlla che siano aperte in quelle date se possibile (mostre temporanee, eventi). Per ognuna una nota breve (orari, età, prenotazione).${wishes ? ` ${wishes}` : ""} Poi chiama proponi_luoghi.`,
    tool: {
      name: "proponi_luoghi",
      description: "Consegna i luoghi di interesse.",
      input_schema: obj({
        pois: arr(obj({ name: str, category: { type: "string", enum: [...CATS] }, lat: num, lng: num, note: str, url: { ...str, description: "Sito ufficiale se visto, altrimenti stringa vuota" } })),
      }),
    },
    schema: PoisZ,
    maxSearches: 4,
  });
  return out.pois.slice(0, 30).map((p) => ({ ...p, url: p.url || undefined }));
}

/* ---------- Lodging ---------- */

const KINDS = ["hotel", "appartamento", "insolito", "campeggio"] as const;
/** Yes, no, or not stated on the page: unknown must stay unknown. */
const TRI = ["si", "no", "?"] as const;
const TriZ = z.enum(TRI);
const tri = (v: (typeof TRI)[number]) => (v === "?" ? null : v === "si");

const LodgZ = z.object({
  lodgings: z.array(z.object({
    name: z.string(), kind: z.enum(KINDS), url: z.string(), priceFrom: z.number(), central: z.boolean(), breakfast: TriZ,
    pool: TriZ, parking: TriZ, freeCancellation: TriZ, seenOn: z.string(), officialUrl: z.string(), directPrice: z.number(), email: z.string(), sleeping: z.string(), rating: z.number(), note: z.string(), lat: z.number(), lng: z.number(),
  })).max(6),
});

/** A proposal must be on the map, near the stay, and called what the agent said it is. */
const MAX_FROM_BASE_KM = 25;
const PLACEHOLDER = /\b(example|esempio|placeholder|lorem|ipsum|actual)\b/i;
const pause = () => new Promise((r) => setTimeout(r, 1100)); // the map service asks for one request a second

export async function verifyLodgings(items: Omit<Lodging, "id">[], base: { name: string; lat?: number; lng?: number }): Promise<Omit<Lodging, "id">[]> {
  const kept: Omit<Lodging, "id">[] = [];
  for (const l of items) {
    if (PLACEHOLDER.test(l.name)) continue;
    const hit = await geocode(`${l.name}, ${base.name}`);
    await pause();
    if (!hit) continue;
    const words = l.name.toLowerCase().split(/\W+/).filter((w) => w.length > 3);
    if (words.length && !words.some((w) => hit.name.toLowerCase().includes(w))) continue;
    if (base.lat != null && base.lng != null && haversineKm({ lat: base.lat, lng: base.lng }, hit) > MAX_FROM_BASE_KM) continue;
    // The map's position replaces the one the agent wrote: that one was often invented.
    kept.push({ ...l, lat: hit.lat, lng: hit.lng });
  }
  return kept;
}

export async function suggestLodging(
  h: Household, trip: Trip, base: { name: string; country?: string; from: string; to: string; lat?: number; lng?: number },
  opts?: { area?: Area; exclude: string[]; kind?: Lodging["kind"] },
): Promise<Omit<Lodging, "id">[]> {
  if (fakeAgent()) return fake.lodgings(base, opts?.area, opts?.exclude);
  const where = opts?.area
    ? `SOLO dentro quest'area della mappa (latitudine ${opts.area.south.toFixed(4)}–${opts.area.north.toFixed(4)}, longitudine ${opts.area.west.toFixed(4)}–${opts.area.east.toFixed(4)}), vicino a ${base.name}. Le coordinate di ogni alloggio devono cadere dentro l'area: quelli fuori verranno scartati.${opts.exclude.length ? ` Non riproporre: ${opts.exclude.slice(0, 30).join("; ")}.` : ""}`
    : `a ${base.name} (${base.country ?? ""})${opts?.exclude.length ? `. Non riproporre: ${opts.exclude.slice(0, 30).join("; ")}` : ""}`;
  const out = await runAgent({
    system: persona(h),
    prompt: `Famiglia: ${family(h, trip.year)}. Cerca alloggi ${where} dal ${base.from} al ${base.to}. Budget indicativo ~${h.budgetRules.lodgingPerNight} €/notte.${opts?.kind ? ` La famiglia preferisce: ${opts.kind}.` : ""}
Cerca su più piattaforme, non solo una: Booking, Airbnb, Vrbo/FeWo-direkt, Agriturismo.it (in Italia), Pincamp o Camping.info (campeggi e glamping) e i siti ufficiali delle strutture.
Proponi 4-6 alloggi: hotel o appartamenti familiari, e almeno uno insolito o avventuroso se esiste (casa sull'albero, fattoria, faro...). Per ognuno: link (pagina ufficiale o del portale vista nei risultati), prezzo indicativo a notte "da" per tutta la famiglia, se è in centro, come dormirebbe la famiglia, le coordinate reali. Per colazione inclusa, parcheggio, piscina e cancellazione gratuita rispondi "si" o "no" solo se lo hai visto scritto, altrimenti "?". Indica su quale sito hai visto il prezzo (seenOn, es. Booking, Airbnb, sito ufficiale). Per gli hotel cerca anche il sito ufficiale (officialUrl) e, se lì si legge un prezzo per le stesse date, mettilo in directPrice (altrimenti 0); se il sito pubblica un indirizzo email di contatto mettilo in email (altrimenti stringa vuota). Non inventare prezzi né indirizzi. Il prezzo è indicativo: la famiglia inserirà quello vero. Poi chiama proponi_alloggi.`,
    tool: {
      name: "proponi_alloggi",
      description: "Consegna gli alloggi proposti.",
      input_schema: obj({
        lodgings: arr(obj({
          name: str, kind: { type: "string", enum: [...KINDS] }, url: str, priceFrom: num, central: bool,
          breakfast: { type: "string", enum: [...TRI] }, pool: { type: "string", enum: [...TRI] }, parking: { type: "string", enum: [...TRI] },
          freeCancellation: { type: "string", enum: [...TRI], description: "Cancellazione gratuita possibile per queste date" },
          seenOn: { ...str, description: "Solo il nome del sito dove hai visto il prezzo, senza commenti" }, officialUrl: { ...str, description: "Sito ufficiale, stringa vuota se non trovato" },
          directPrice: { ...num, description: "Prezzo a notte sul sito ufficiale per queste date, 0 se non visibile" },
          email: { ...str, description: "Email di contatto pubblicata dall'alloggio, stringa vuota se non vista" }, sleeping: str, rating: { ...num, description: "Voto medio su 10 se visto, altrimenti 0" }, note: str, lat: num, lng: num,
        })),
      }),
    },
    schema: LodgZ,
    maxSearches: 5,
  });
  const seenAt = new Date().toISOString().slice(0, 10);
  const mapped = out.lodgings.map((l) => ({
    ...l, seenAt, rating: l.rating || undefined, priceFrom: l.priceFrom > 0 ? l.priceFrom : undefined,
    breakfast: tri(l.breakfast), pool: tri(l.pool), parking: tri(l.parking), freeCancellation: tri(l.freeCancellation),
    seenOn: siteName(l.seenOn.trim()) || undefined, officialUrl: /^https?:\/\//.test(l.officialUrl) ? l.officialUrl : undefined,
    directPrice: l.directPrice > 0 ? l.directPrice : undefined, email: /^[^@\s]+@[^@\s]+\.[a-z]{2,}$/i.test(l.email) ? l.email : undefined,
  }));
  return verifyLodgings(mapped, base);
}

/* ---------- Kids mission ---------- */

const MissionZ = z.object({
  title: z.string(),
  intro: z.string(),
  chapters: z.array(z.object({ place: z.string(), story: z.string(), challenges: z.array(z.string()), facts: z.array(z.string()) })),
  quiz: z.array(z.object({ q: z.string(), a: z.string() })),
  words: z.array(z.object({ word: z.string(), say: z.string(), meaning: z.string() })),
  familyChallenge: z.string(),
  packing: z.array(z.string()),
});
/** `lang` is the language the mission was written in (the children may read another language than the app). */
export type KidsMission = z.infer<typeof MissionZ> & { lang?: Household["locale"] };

export async function kidsMission(h: Household, trip: Trip, lang: Household["locale"] = h.locale): Promise<KidsMission> {
  if (fakeAgent()) return { ...fake.mission(trip), lang };
  const out = await missionRun({ ...h, locale: lang }, trip, lang);
  return { ...out, lang };
}

function missionRun(h: Household, trip: Trip, lang: Household["locale"]) {
  const places = [trip.destination?.name, ...trip.stops.map((s) => s.name), ...trip.pois.slice(0, 8).map((p) => p.name)].filter(Boolean).join(", ");
  return runAgent({
    system: persona(h),
    prompt: `Bambini: ${h.children.map((c) => `${c.name}, ${trip.year - c.birthYear} anni`).join("; ") || "nessuno"}.
Viaggio: ${trip.title}, ${fmtRange(trip.from, trip.to, "it")} ${trip.year}. Luoghi: ${places}.
Scrivi un quaderno "Missione" per i bambini, da stampare: un titolo, un'introduzione come missione segreta, un capitolo per luogo con una piccola storia, 3 sfide da fare sul posto (trovare, contare, disegnare) e 2 curiosità vere. Poi 6 domande di quiz con risposta, 6 prime parole nella lingua locale con pronuncia scritta per chi parla ${LANG[lang]} e significato, una sfida da fare tutti insieme in famiglia e una lista di cose da mettere nello zaino. Linguaggio adatto all'età. Poi chiama consegna_missione.`,
    tool: {
      name: "consegna_missione",
      description: "Consegna il quaderno Missione per i bambini.",
      input_schema: obj({
        title: str, intro: str,
        chapters: arr(obj({ place: str, story: str, challenges: arr(str), facts: arr(str) })),
        quiz: arr(obj({ q: str, a: str })),
        words: arr(obj({ word: str, say: str, meaning: str })),
        familyChallenge: str,
        packing: arr(str),
      }),
    },
    schema: MissionZ,
    maxSearches: 4,
    effort: "medium",
  });
}

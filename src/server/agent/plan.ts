import "server-only";
import { z } from "zod";
import type { Household } from "@/domain/household/types";
import type { PlanPrefs, TripEvent } from "@/domain/trips/plan";
import type { Trip } from "@/domain/trips/types";
import { travelTimes } from "@/domain/trips/travel";
import { byCar, returnStopsOf } from "@/domain/trips/route";
import { fmtRange } from "@/lib/format";
import { fakeAgent, runAgent } from "./core";
import * as fake from "./fake";
import { arr, family, num, obj, persona, str } from "./tasks";

const PACE = { calm: "tranquillo: poche cose al giorno, tempo libero", normal: "normale", full: "pieno: si vuole vedere molto" } as const;

export const prefsLine = (p: PlanPrefs) => `Ritmo ${PACE[p.pace]}.${p.mustSee ? ` Da non perdere: ${p.mustSee}.` : ""}`;

const Iso = z.string().regex(/^\d{4}-\d{2}-\d{2}$/);
const RouteZ = z.object({
  bases: z.array(z.object({ name: z.string(), country: z.string(), lat: z.number(), lng: z.number(), from: Iso, to: Iso })).max(8),
  days: z.array(z.object({ date: Iso, stops: z.array(z.string()), note: z.string() })).max(62),
});
export type RouteOut = z.infer<typeof RouteZ>;

/** The first and last day are mostly travel: said to the agent with the times. */
function halfDays(trip: Trip): string {
  const { arrive, leave } = travelTimes(trip);
  return `La famiglia arriva il ${trip.from} verso le ${arrive} e riparte il ${trip.to} verso le ${leave}: il primo giorno al massimo 1-2 cose leggere dopo l’arrivo e vicino all’alloggio (nessuna se arrivano la sera), l’ultimo solo ciò che sta comodo prima della partenza.`;
}

export async function planRoute(h: Household, trip: Trip, prefs: PlanPrefs): Promise<RouteOut> {
  if (fakeAgent()) return fake.route(trip);
  const dest = trip.destination!;
  const fixed = trip.bases.map((b) => `${b.place.name} dal ${b.from} al ${b.to}`).join("; ");
  return runAgent({
    system: persona(h),
    prompt: `Famiglia: ${family(h, trip.year)}. Viaggio a ${dest.name} (${dest.country ?? ""}), dal ${trip.from} al ${trip.to} (${fmtRange(trip.from, trip.to, "it")}), partenza da ${h.homeCity}${trip.transportMode ? `, mezzo: ${trip.transportMode}` : ""}.${byCar(trip.transportMode) && trip.stops.length ? ` Tappe all’andata: ${trip.stops.map((s) => s.name).join(", ")}. Al ritorno: ${returnStopsOf(trip).map((s) => s.name).join(", ") || "diretti a casa"}. I primi e gli ultimi giorni seguono queste tappe.` : ""}
${prefsLine(prefs)}
${fixed ? `Le basi sono già decise, non cambiarle: ${fixed}.` : "Decidi dove dormire (1 base se la meta è una città; poche basi per un itinerario), con date consecutive che coprono tutto il viaggio."}
Poi un programma per ogni giorno: 1-4 tappe o visite in ordine e una nota breve. ${halfDays(trip)} Se la meta è un paese o una regione, le basi sono città vere, con arrivo e partenza scelti per non rifare la stessa strada. Chiama proponi_itinerario.`,
    tool: {
      name: "proponi_itinerario",
      description: "Consegna basi e programma giorno per giorno. Date in formato AAAA-MM-GG.",
      input_schema: obj({
        bases: arr(obj({ name: str, country: str, lat: num, lng: num, from: str, to: str })),
        days: arr(obj({ date: str, stops: arr(str), note: str })),
      }),
    },
    schema: RouteZ,
    maxSearches: 4,
  });
}

const EventsZ = z.object({ events: z.array(z.object({ name: z.string(), place: z.string(), date: z.string(), url: z.string(), note: z.string() })).max(12) });

export async function suggestEvents(h: Household, trip: Trip): Promise<Omit<TripEvent, "id">[]> {
  if (fakeAgent()) return fake.events(trip);
  const places = [...new Set([trip.destination?.name, ...trip.bases.map((b) => b.place.name)].filter(Boolean))].join(", ");
  const out = await runAgent({
    system: persona(h),
    prompt: `Famiglia: ${family(h, trip.year)}. Cerca eventi a ${places} tra il ${trip.from} e il ${trip.to}: feste, mercati, mostre temporanee, spettacoli adatti ai bambini. Solo eventi di cui hai visto la data in una pagina web: per ognuno la data (AAAA-MM-GG, dentro il viaggio) e l'URL di quella pagina. Se non ne trovi, lista vuota. In place scrivi la città dell’evento.${trip.bases.length > 1 ? ` La famiglia è a: ${trip.bases.map((b) => `${b.place.name} dal ${b.from} al ${b.to}`).join("; ")}. La data deve essere un giorno in cui è in quella città; per una festa di più giorni scegli il primo giorno utile.` : ""} ${halfDays(trip)} Nel giorno di arrivo e di partenza proponi al massimo un evento, solo se l’orario lo permette. Chiama proponi_eventi.`,
    tool: {
      name: "proponi_eventi",
      description: "Consegna gli eventi con data e fonte.",
      input_schema: obj({ events: arr(obj({ name: str, place: str, date: str, url: str, note: str })) }),
    },
    schema: EventsZ,
    maxSearches: 5,
  });
  return out.events.map((e) => ({ ...e, note: e.note || undefined }));
}

import "server-only";
import { addDays } from "@/domain/calendar/dates";
import type { TripEvent } from "@/domain/trips/plan";
import type { Lodging, Poi, Trip } from "@/domain/trips/types";
import type { RouteOut } from "./plan";
import type { DocumentInput, RawConfirmation } from "./confirmation";
import type { KidsMission, SearchInput, SearchOut, StopsOut, YearOut, YearSlotInput } from "./tasks";

/** Deterministic answers used only in local development (ROAMLY_FAKE_AGENT=1). */
const POOL = [
  { name: "Lago di Garda", country: "Italia", lat: 45.6, lng: 10.63, km: 420 },
  { name: "Strasburgo", country: "Francia", lat: 48.573, lng: 7.752, km: 370 },
  { name: "Salisburgo", country: "Austria", lat: 47.809, lng: 13.055, km: 145 },
  { name: "Lubiana", country: "Slovenia", lat: 46.056, lng: 14.505, km: 400 },
  { name: "Praga", country: "Cechia", lat: 50.075, lng: 14.437, km: 380 },
  { name: "Dolomiti di Brenta", country: "Italia", lat: 46.17, lng: 10.86, km: 390 },
  { name: "Colmar", country: "Francia", lat: 48.079, lng: 7.358, km: 420 },
  { name: "Lucerna", country: "Svizzera", lat: 47.05, lng: 8.309, km: 370 },
  { name: "Trieste", country: "Italia", lat: 45.65, lng: 13.777, km: 520 },
];

export function destinations(i: SearchInput): SearchOut {
  const used = new Set([...i.previous, ...i.discarded].map((d) => d.name));
  const free = POOL.filter((p) => !used.has(p.name)).slice(0, 3);
  return {
    reply: i.tweak || i.text ? "Ecco tre alternative che tengono conto della richiesta." : "Ecco tre idee per queste date.",
    destinations: free.map((p) => ({
      name: p.name, country: p.country, lat: p.lat, lng: p.lng,
      why: `Raggiungibile in giornata, adatta ai bambini, con abbastanza da fare per ${i.days} giorni.`,
      travel: [
        { mode: "auto", hours: Math.round((p.km / 85) * 10) / 10, km: p.km },
        { mode: "treno", hours: Math.round((p.km / 70) * 10) / 10, km: 0 },
        ...(p.km >= 400 ? [{ mode: "aereo" as const, hours: 3.5, km: 0 }] : []),
      ],
      transportCost: 0, sources: [],
    })),
  };
}

export function year(slots: YearSlotInput[], avoid: string[]): YearOut {
  const free = POOL.filter((p) => !avoid.includes(p.name));
  const types = ["citta", "montagna", "mare"] as const;
  return {
    items: slots.map((s, i) => {
      const p = free[i % Math.max(1, free.length)] ?? POOL[0];
      return {
        periodId: s.periodId, type: types[i % types.length], name: p.name, country: p.country, lat: p.lat, lng: p.lng,
        why: `Adatta a ${s.days} giorni in questa stagione.`,
        travel: [{ mode: "auto" as const, hours: Math.round((p.km / 85) * 10) / 10, km: p.km }], transportCost: 0, sources: [],
      };
    }),
  };
}

/** A rough reader for local development: enough to try the flow with a sample confirmation. */
export function confirmation(doc: DocumentInput): RawConfirmation {
  const text = "pdf" in doc ? doc.pdf.toString("latin1") : doc.text;
  const dates = text.match(/\d{4}-\d{2}-\d{2}/g) ?? [];
  const find = (re: RegExp) => text.match(re)?.[1]?.trim() ?? "";
  return {
    isConfirmation: /confirm|conferma|bestätig|booking|buchung|prenota/i.test(text),
    provider: find(/(?:Provider|Fornitore|Anbieter):\s*([^\n)]+)/i),
    number: find(/(?:number|numero|nummer|PNR)[:\s#]+([A-Z0-9-]{4,})/i),
    from: dates[0] ?? "", to: dates[1] ?? "", names: [], people: Number(find(/(\d+)\s*(?:people|persone|Personen)/i)),
    place: find(/(?:Place|Luogo|Ort):\s*([^\n)]+)/i), price: Number(find(/(\d+(?:\.\d+)?)\s*(?:EUR|€)/)), currency: /EUR|€/.test(text) ? "EUR" : "",
    cancelBy: find(/(?:Cancel by|Cancellazione fino al|Storno bis)[:\s]*(\d{4}-\d{2}-\d{2})/i),
  };
}

export function stops(trip: Trip): StopsOut {
  const d = trip.destination!;
  return { stops: [{ name: `Tappa verso ${d.name}`, lat: (48.14 + d.lat) / 2, lng: (11.58 + d.lng) / 2, why: "A metà strada, buona per una pausa pranzo." }],
    back: trip.returnDirect ? [] : [{ name: `Tappa al ritorno da ${d.name}`, lat: (48.14 + d.lat) / 2 + 1, lng: (11.58 + d.lng) / 2 + 1, why: "Un’altra strada per tornare." }] };
}

export function pois(place: { name: string; country?: string }): Omit<Poi, "id">[] {
  const base = { lat: 48.14, lng: 11.58 };
  const cats: Poi["category"][] = ["museo", "attivita", "natura", "ristorante", "intrattenimento"];
  return cats.map((category, k) => ({ name: `${place.name}: ${category} ${k + 1}`, category, lat: base.lat + k * 0.01, lng: base.lng + k * 0.012, note: "Esempio locale" }));
}

export function route(trip: Trip): RouteOut {
  const d = trip.destination!;
  const days: RouteOut["days"] = [];
  for (let day = trip.from; day <= trip.to; day = addDays(day, 1)) days.push({ date: day, stops: [`${d.name}: centro`], note: "Giornata in città." });
  return { bases: [{ name: d.name, country: d.country ?? "", lat: d.lat, lng: d.lng, from: trip.from, to: trip.to }], days };
}

export function events(trip: Trip): Omit<TripEvent, "id">[] {
  return [{ name: "Festa di paese", date: trip.from, url: "https://example.com/festa", note: "Esempio locale" }];
}

export function lodgings(b: { name: string }, area?: { south: number; west: number; north: number; east: number }, exclude: string[] = []): Omit<Lodging, "id">[] {
  if (area) {
    const lat = (area.south + area.north) / 2;
    const lng = (area.west + area.east) / 2;
    const n = Math.round(lat * 1000 + lng * 1000) % 1000;
    return [
      { name: `Agriturismo ${n} vicino a ${b.name}`, kind: "appartamento", url: "https://example.com/agri", priceFrom: 150, seenOn: "Agriturismo.it", central: false, breakfast: true, parking: true, pool: true, freeCancellation: null, sleeping: "Appartamento 2 camere", lat, lng, seenAt: new Date().toISOString().slice(0, 10) },
      { name: `Camping ${n} sul lago`, kind: "campeggio", url: "https://example.com/camp", priceFrom: 90, seenOn: "Pincamp", central: false, breakfast: false, parking: true, pool: null, freeCancellation: true, sleeping: "Mobile home 4 posti", lat: lat + (area.north - lat) / 2, lng, seenAt: new Date().toISOString().slice(0, 10) },
      { name: `Outside the box ${n}`, kind: "hotel", url: "https://example.com/out", priceFrom: 120, central: false, lat: area.north + 1, lng, seenAt: new Date().toISOString().slice(0, 10) },
    ];
  }
  // A later request gets different names, as the real agent does.
  const round = exclude.length ? ` ${exclude.length}` : "";
  return [
    { name: `Hotel Centrale ${b.name}${round}`, kind: "hotel", url: "https://example.com/hotel", priceFrom: 180, seenOn: "Booking", officialUrl: "https://example.com/hotel-centrale", directPrice: 165, email: "info@example.com", central: true, breakfast: true, parking: false, pool: false, freeCancellation: true, sleeping: "Camera familiare 4 letti", lat: 45.64, lng: 10.65, seenAt: new Date().toISOString().slice(0, 10) },
    { name: `Casa sull'albero vicino a ${b.name}${round}`, kind: "insolito", url: "https://example.com/albero", priceFrom: 260, central: false, parking: true, breakfast: null, freeCancellation: null, sleeping: "2 camere", lat: 45.58, lng: 10.6, seenAt: new Date().toISOString().slice(0, 10) },
    { name: `Appartamento Piazza ${b.name}${round}`, kind: "appartamento", url: "https://example.com/appartamento", priceFrom: 140, central: true, breakfast: false, parking: null, freeCancellation: true, sleeping: "2 camere", lat: 45.6, lng: 10.62, seenAt: new Date().toISOString().slice(0, 10) },
  ];
}

export function mission(trip: Trip): KidsMission {
  return {
    title: `Missione ${trip.destination?.name ?? trip.title}`,
    intro: "Agenti, la vostra missione segreta inizia ora.",
    chapters: [{ place: trip.destination?.name ?? trip.title, story: "Una città piena di segreti.", challenges: ["Conta i ponti", "Disegna una torre", "Trova un leone di pietra"], facts: ["Curiosità 1", "Curiosità 2"] }],
    quiz: [{ q: "Quanti ponti hai contato?", a: "Dipende!" }],
    words: [{ word: "Dobro jutro", say: "dòbro iùtro", meaning: "Buongiorno" }],
    familyChallenge: "Chi trova per primo tre fontane sceglie il gelato.",
    packing: ["Taccuino", "Matite colorate", "Borraccia"],
  };
}

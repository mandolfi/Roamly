import { z } from "zod";

const date = z.string().regex(/^\d{4}-\d{2}-\d{2}$/);
const txt = (n = 200) => z.string().max(n);
const money = z.number().min(0).max(1_000_000);
const url = z.string().max(1000).refine((u) => u === "" || /^https?:\/\//.test(u), "URL non valido");
const coord = { lat: z.number().min(-90).max(90), lng: z.number().min(-180).max(180) };

export const PlaceZ = z.object({ name: txt(), country: txt().optional(), ...coord });

export const PoiZ = z.object({
  id: txt(40), name: txt(), category: z.enum(["museo", "attivita", "natura", "ristorante", "intrattenimento", "altro"]),
  note: txt(600).optional(), url: url.optional(), day: z.number().int().min(0).max(60).optional(), price: money.optional(), ...coord,
});

export const LodgingZ = z.object({
  id: txt(40), name: txt(), kind: z.enum(["hotel", "appartamento", "insolito", "campeggio"]), url,
  priceFrom: money.optional(), priceTotal: money.optional(), seenAt: date.optional(), central: z.boolean().optional(),
  freeCancellationUntil: date.optional(), breakfast: z.boolean().nullable().optional(), pool: z.boolean().nullable().optional(), parking: z.boolean().nullable().optional(),
  freeCancellation: z.boolean().nullable().optional(),
  seenOn: txt(60).optional(), officialUrl: url.optional(), directPrice: money.optional(), email: z.string().email().max(120).optional().or(z.literal("")),
  directOffer: z.boolean().optional(),
  address: txt().optional(), sleeping: txt().optional(), rating: z.number().min(0).max(10).optional(), note: txt(600).optional(),
  lat: coord.lat.optional(), lng: coord.lng.optional(), chosen: z.boolean().optional(),
});

export const BaseZ = z.object({ id: txt(40), place: PlaceZ, from: date, to: date, lodgings: z.array(LodgingZ).max(30), spots: z.array(z.object({ id: txt(40), name: txt(), ...coord })).max(10).optional() });

const cost = money.optional();
export const DayZ = z.object({
  date, start: txt().optional(), stops: z.array(txt()).max(20), end: txt().optional(),
  km: z.number().min(0).max(5000).optional(), driveHours: z.number().min(0).max(48).optional(),
  costs: z.object({ fuel: cost, tolls: cost, parking: cost, food: cost, activities: cost, other: cost }), note: txt(1000).optional(), edited: z.boolean().optional(),
});

export const BookingZ = z.object({
  id: txt(40), baseId: txt(40).optional(), kind: z.enum(["volo", "treno", "auto", "alloggio", "biglietti", "assicurazione", "altro"]), title: txt(),
  dates: txt(80).optional(), on: date.optional(), until: date.optional(), url: url.optional(), seenPrice: money.optional(), realPrice: money.optional(),
  status: z.enum(["da_prenotare", "prenotato"]), confirmation: txt(80).optional(), cancelBy: date.optional(), bookFrom: date.optional(), skipped: z.number().min(0).optional(), later: date.optional(), original: z.enum(["pdf", "text"]).optional(), note: txt(600).optional(),
});

/** Fields of a trip the client may change. Ids, household and year never come from the client. */
export const TripPatchZ = z.object({
  title: txt(80).min(1),
  status: z.enum(["idea", "scelto", "in_pianificazione", "pianificato", "prenotato", "fatto"]),
  statusManual: z.boolean(),
  arriveAt: z.string().regex(/^(\d{2}:\d{2})?$/),
  leaveAt: z.string().regex(/^(\d{2}:\d{2})?$/),
  localTransport: z.enum(["noleggio", "treno"]),
  type: z.enum(["citta", "mare", "montagna", "roadtrip", "campeggio", "altro"]),
  destination: PlaceZ.optional(),
  transportMode: z.enum(["aereo", "treno", "notte", "auto", "auto_soste"]).optional(),
  returnDirect: z.boolean().optional(),
  stops: z.array(PlaceZ).max(30),
  returnStops: z.array(PlaceZ).max(30),
  bases: z.array(BaseZ).max(30),
  pois: z.array(PoiZ).max(200),
  days: z.array(DayZ).max(62),
  bookings: z.array(BookingZ).max(100),
  events: z.array(z.object({ id: txt(40), name: txt(), date, url, note: txt(600).optional(), place: txt(80).optional() })).max(30),
  decisions: z.array(txt(300)).max(50),
  openQuestions: z.array(txt(300)).max(50),
  budget: z.object({ transport: money, useCar: z.boolean(), km: z.number().min(0).max(50000), lodging: z.boolean() }),
}).partial();
export type TripPatch = z.infer<typeof TripPatchZ>;

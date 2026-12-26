import { expect, test } from "vitest";
import { elsewhere } from "./plan";
import { legs, needsLocal, retravel, travelEnds, travelTimes } from "./travel";
import type { Base, TripDay } from "./types";

const base = (name: string, lat: number, lng: number, from: string, to: string): Base => ({ id: name, place: { name, lat, lng }, from, to, lodgings: [] });
const bases = [base("Stockholm", 59.33, 18.07, "2027-08-14", "2027-08-17"), base("Gothenburg", 57.71, 11.97, "2027-08-17", "2027-08-20"), base("Malmö", 55.6, 13.0, "2027-08-20", "2027-08-22")];
const day = (date: string, stops: string[], extra: Partial<TripDay> = {}): TripDay => ({ date, stops, costs: {}, ...extra });
const q = { home: "München", arrive: "Madrid", depart: "Madrid", first: "2027-05-15", last: "2027-05-23", label: "Train" };

test("a change of transport rewrites only the journey on the first and last day", () => {
  const out = retravel([day(q.first, ["Flight Munich (MUC) – Madrid (MAD)", "Plaza Mayor"]), day("2027-05-18", ["AVE train to Toledo"]), day(q.last, ["Walk", "Flight Madrid – Munich"])], q);
  expect(out.map((d) => d.stops)).toEqual([["Train: München – Madrid", "Plaza Mayor"], ["AVE train to Toledo"], ["Walk", "Train: Madrid – München"]]);
  expect(retravel([day(q.first, ["Flight there"], { edited: true })], q)[0].stops).toEqual(["Flight there"]);
});

test("arrival and departure times follow the mode unless the family sets them", () => {
  expect(travelTimes({ transportMode: "aereo" })).toEqual({ arrive: "13:00", leave: "15:00" });
  expect(travelTimes({ transportMode: "treno" }, 20).arrive).toBe("22:00");
  expect(travelTimes({ transportMode: "aereo", arriveAt: "18:30" }).arrive).toBe("18:30");
});

test("a tour has legs between its bases and arrives and leaves at its ends", () => {
  expect(legs(bases).map((l) => `${l.from.place.name}>${l.to.place.name} ${l.date}`)).toEqual(["Stockholm>Gothenburg 2027-08-17", "Gothenburg>Malmö 2027-08-20"]);
  expect(travelEnds({ bases, destination: { name: "Svezia", lat: 60, lng: 15 } })).toEqual({ arrive: "Stockholm", depart: "Malmö" });
  expect(needsLocal({ bases, transportMode: "aereo" })).toBe(true);
  expect(needsLocal({ bases, transportMode: "auto" })).toBe(false);
});

test("the way home starts where the tour ends, or at the airport of the transfer before", () => {
  const tour = { ...q, arrive: "Stockholm", depart: "Malmö", label: "Flight" };
  const last = (stops: string[]) => retravel([day(q.last, stops)], tour)[0].stops.at(-1);
  expect(last(["Flight Malmö – Munich"])).toBe("Flight: Malmö – München");
  expect(last(["Train Malmö – Copenhagen Airport", "Flight Copenhagen – Munich"])).toBe("Flight: Copenhagen – München");
});

test("an event dated while the family is in another city is flagged", () => {
  const e = { name: "Malmöfestivalen (Malmö)", date: "2027-08-14" };
  expect(elsewhere({ bases }, e)?.place.name).toBe("Malmö");
  expect(elsewhere({ bases }, { ...e, date: "2027-08-20" })).toBeUndefined();
});

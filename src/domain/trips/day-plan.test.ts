import { expect, test } from "vitest";
import { moveActivity, rewriteDays, sameActivity, scheduled } from "./day-plan";
import type { Trip } from "./types";

const poi = (id: string, name: string) => ({ id, name, category: "museo" as const, lat: 0, lng: 0 });
const trip = (): Pick<Trip, "from" | "to" | "days" | "pois" | "destination" | "bases"> => ({
  from: "2027-08-14", to: "2027-08-16", destination: { name: "Svezia", lat: 0, lng: 0 },
  bases: [{ id: "b", place: { name: "Stockholm", lat: 0, lng: 0 }, from: "2027-08-14", to: "2027-08-16", lodgings: [] }],
  days: [{ date: "2027-08-14", stops: ["Flight: München – Stockholm"], costs: {} }, { date: "2027-08-15", stops: ["Vasa Museum", "Skansen open-air museum"], costs: {} }],
  pois: [poi("1", "Vasa Museum (Vasamuseet)"), poi("2", "Skansen"), poi("3", "Stockholm Toy Museum")],
});

test("the list knows the day from the day-by-day plan", () => {
  expect(scheduled(trip()).map((p) => p.day)).toEqual([1, 1, undefined]);
  expect(sameActivity("Stockholm City Hall", "Flight: München – Stockholm", new Set(["stockholm"]))).toBe(false);
});

test("moving an activity changes both, adding the day if needed", () => {
  const moved = moveActivity(trip(), "Skansen", 2);
  expect(moved.days.map((d) => d.stops)).toEqual([["Flight: München – Stockholm"], ["Vasa Museum"], ["Skansen open-air museum"]]);
  expect(moved.pois[1].day).toBe(2);
  const off = moveActivity(trip(), "Skansen", null);
  expect(off.days[1].stops).toEqual(["Vasa Museum"]);
  expect(off.pois[1].day).toBeUndefined();
});

test("redoing the days keeps the edited ones and frees the activities of the rest", () => {
  const t = trip();
  t.days[0].edited = true;
  t.pois = scheduled(t);
  const next = rewriteDays(t as Trip, [{ date: "2027-08-14", stops: ["Other"], note: "" }, { date: "2027-08-15", stops: ["Skansen"], note: "" }]);
  expect(next.days.map((d) => d.stops)).toEqual([["Flight: München – Stockholm"], ["Skansen"]]);
  expect(next.pois[0].day).toBeUndefined();
});

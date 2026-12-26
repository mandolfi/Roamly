import { expect, test } from "vitest";
import { hasRoadRoute, returnStopsOf } from "./route";
import { transportScenarios } from "./transport";

const a = { name: "Lyon", lat: 45.76, lng: 4.83 };
const b = { name: "Girona", lat: 41.98, lng: 2.82 };
const c = { name: "Zaragoza", lat: 41.65, lng: -0.89 };

test("stops are shown only when driving, or for an undecided tour", () => {
  expect(hasRoadRoute({ type: "citta", stops: [a], transportMode: "aereo" })).toBe(false);
  expect(hasRoadRoute({ type: "citta", stops: [], transportMode: "auto" })).toBe(true);
  expect(hasRoadRoute({ type: "roadtrip", stops: [] })).toBe(true);
  expect(hasRoadRoute({ type: "citta", stops: [] })).toBe(false);
});

test("the way back is its own list, else the way out reversed, else nothing", () => {
  expect(returnStopsOf({ stops: [a, b] })).toEqual([b, a]);
  expect(returnStopsOf({ stops: [a, b], returnStops: [c] })).toEqual([c]);
  expect(returnStopsOf({ stops: [a], returnStops: [c], returnDirect: true })).toEqual([]);
});

test("a different way back changes nights and km", () => {
  const q = {
    home: { name: "München", lat: 48.14, lng: 11.58 }, dest: { name: "Madrid", lat: 40.42, lng: -3.7 }, homeCountry: "DE",
    from: "2027-05-15", to: "2027-05-23", party: { adults: 2, childAges: [8, 10] },
    rules: { lodgingPerNight: 100, spendPerDay: 100, carPerDay: 0, fuelPrice: 2, litersPer100: 7 }, stops: [a, b],
  };
  const soste = (extra: object) => transportScenarios({ ...q, ...extra }).find((s) => s.mode === "auto_soste")!;
  expect(soste({}).extraDays).toBe(4);
  expect(soste({ returnStops: [c] }).extraDays).toBe(3);
  expect(soste({ returnStops: [c] }).km).not.toBe(soste({}).km);
});

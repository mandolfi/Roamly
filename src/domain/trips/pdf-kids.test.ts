import { describe, expect, it } from "vitest";
import { countPdfPages } from "./pdf";
import {
  buildKidsMissionLines,
  buildKidsMissions,
  buildKidsQuiz,
  childrenFromTrip,
  firstWordsForTrip,
  generateKidsMissionPdf,
  missionDestination,
  missionTier,
} from "./pdf-kids";
import type { TripPlan } from "./types";

const tour: TripPlan = {
  id: "t1", title: "Riviera tour", kind: "tour",
  startDate: "2027-07-18", endDate: "2027-07-26",
  travellers: [
    { id: "a1", displayName: "Anna", ageBand: "adult" },
    { id: "c1", displayName: "Mia", ageBand: "child" },
    { id: "c2", displayName: "Leo", ageBand: "child" },
  ],
  stops: [
    { id: "s1", name: "Verona", countryCode: "IT", latitude: 45.44, longitude: 10.99, arrivalDate: "2027-07-18", departureDate: "2027-07-19" },
    { id: "s2", name: "Nice", countryCode: "FR", latitude: 43.71, longitude: 7.26, arrivalDate: "2027-07-24", departureDate: "2027-07-26" },
  ],
  transportLegs: [{ id: "l1", fromStopId: "s1", toStopId: "s2", mode: "car", distanceKm: 510, travellers: 3 }],
  accommodations: [],
  activities: [{ id: "ac1", stopId: "s2", date: "2027-07-25", title: "Beach day", category: "family", estimatedCostEur: 0 }],
  days: [], budgetEur: 2450, currency: "EUR",
};
const children = [{ name: "Mia", age: 10 }, { name: "Leo", age: 7 }];

describe("kids mission PDF", () => {
  it("builds a complete mission document with route, missions, quiz, words, trolley and stamps", () => {
    const bytes = generateKidsMissionPdf(tour, children, [], { language: "it" });
    const text = new TextDecoder("latin1").decode(bytes);
    expect(text.startsWith("%PDF-1.4")).toBe(true);
    for (const needle of [
      "MISSIONE", "Verona -> Nice", "Mia", "Leo", "La nostra rotta",
      "grande X", "Le tue missioni", "Quiz dell'esploratore",
      "Prime parole", "Bonjour", "Disegna il tuo trolley",
      "Timbri e sticker", "DIPLOMA",
    ]) expect(text).toContain(needle);
    // Italian words are skipped for an Italian PDF; French ones remain.
    expect(text).not.toContain("GRAHT-see-eh");
    expect(countPdfPages(bytes)).toBeGreaterThanOrEqual(8);
  });

  it("missions are age-tiered by the youngest child and reference planned activities", () => {
    expect(missionTier([{ name: "A", age: 4 }])).toBe("young");
    expect(missionTier(children)).toBe("mid");
    expect(missionTier([{ name: "A", age: 12 }])).toBe("older");
    expect(missionTier([{ name: "A" }])).toBe("mid");
    const missions = buildKidsMissions(tour, children, "en");
    expect(missions).toHaveLength(2);
    expect(missions[0].missions.length).toBeGreaterThanOrEqual(3);
    expect(missions[1].missions.join(" ")).toContain("Beach day");
    const young = buildKidsMissions(tour, [{ name: "A", age: 4 }], "en");
    expect(young[0].missions.join(" ")).toContain("Colour hunt");
  });

  it("quiz answers come only from trip data", () => {
    const quiz = buildKidsQuiz(tour, "en");
    expect(quiz.map((q) => q.answer)).toContain("2");
    expect(quiz.map((q) => q.answer)).toContain("Verona");
    expect(quiz.map((q) => q.answer)).toContain("Nice");
    expect(quiz.map((q) => q.answer)).toContain("8"); // nights
    expect(quiz.map((q) => q.answer).join(" ")).toContain("510 km");
  });

  it("first words only for curated countries, generic otherwise", () => {
    expect(firstWordsForTrip(tour).map((w) => w.languageName)).toEqual(["Italiano", "Français"]);
    const sweden: TripPlan = {
      ...tour,
      stops: [{ id: "s1", name: "Stockholm", countryCode: "SE", arrivalDate: "2027-08-14", departureDate: "2027-08-16" }],
    };
    const lines = buildKidsMissionLines(sweden, children, "it").join("\n");
    expect(lines).toContain("Hej (hay) - Ciao");
    expect(lines).toContain("Glass (glahss) - Gelato");
    const unknown: TripPlan = {
      ...tour,
      stops: [{ id: "s1", name: "Reykjavik", countryCode: "IS", arrivalDate: "2027-08-14", departureDate: "2027-08-16" }],
    };
    expect(firstWordsForTrip(unknown)).toEqual([]);
    expect(buildKidsMissionLines(unknown, children, "it").join("\n")).toContain("chiedi a una persona del posto");
  });

  it("derives children from travellers and destination from first/last stop", () => {
    expect(childrenFromTrip(tour)).toEqual([{ name: "Mia" }, { name: "Leo" }]);
    expect(missionDestination(tour)).toBe("Verona -> Nice");
    expect(missionDestination({ ...tour, stops: [tour.stops[0]] })).toBe("Verona");
  });
});

import { describe, expect, it } from "vitest";
import { budgetFit, lodgingTotal, platformLinks } from "./lodging";
import { areaDiagonalKm, inArea, MAX_AREA_KM, validArea } from "./lodging";
import type { Lodging } from "./types";

const l = (p: Partial<Lodging>): Lodging => ({ id: "x", name: "H", kind: "hotel", url: "", ...p });

describe("lodging totals", () => {
  it("uses the exact price when entered, the estimate otherwise", () => {
    expect(lodgingTotal(l({ priceFrom: 280 }), 9)).toEqual({ total: 2520, exact: false });
    expect(lodgingTotal(l({ priceFrom: 280, priceTotal: 2300 }), 9)).toEqual({ total: 2300, exact: true });
    expect(lodgingTotal(l({}), 9)).toBeNull();
  });

  it("compares with the family's lodging rule", () => {
    expect(budgetFit(1800, 9, 200)?.kind).toBe("within");
    expect(budgetFit(2000, 9, 200)).toEqual({ kind: "above", pct: 11 });
    expect(budgetFit(2520, 9, 200)).toEqual({ kind: "over", pct: 40 });
  });
});

describe("platformLinks", () => {
  it("carries dates, adults and each child's age", () => {
    const [booking, airbnb, vrbo] = platformLinks({ place: "Rome", from: "2027-03-20", to: "2027-03-29", party: { adults: 2, childAges: [7, 10] } });
    expect(booking.url).toContain("checkin=2027-03-20");
    expect(booking.url).toContain("group_children=2");
    expect(booking.url).toContain("age=7&age=10");
    expect(airbnb.url).toContain("/s/Rome/homes");
    expect(airbnb.url).toContain("children=2");
    expect(vrbo.url).toContain("children=1_7%2C1_10");
  });
});

describe("map area search", () => {
  const box = { south: 45.5, west: 10.5, north: 45.7, east: 10.8 };
  it("keeps only proposals inside the box", () => {
    expect(inArea({ lat: 45.6, lng: 10.6 }, box)).toBe(true);
    expect(inArea({ lat: 46.6, lng: 10.6 }, box)).toBe(false);
    expect(inArea({}, box)).toBe(false);
  });
  it("measures the area and rejects nonsense", () => {
    expect(areaDiagonalKm(box)).toBeGreaterThan(25);
    expect(areaDiagonalKm(box)).toBeLessThan(MAX_AREA_KM + 5);
    expect(validArea(box)).toBe(true);
    expect(validArea({ south: 46, west: 10, north: 45, east: 11 })).toBe(false);
    expect(validArea({ south: "x" })).toBe(false);
  });
});

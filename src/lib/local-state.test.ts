import { describe, expect, it } from "vitest";
import { canCreateDetailedTrip, defaultState, validateState } from "./local-state";
import { formatDate, formatEur, messages, translate } from "@/i18n/messages";

describe("local state validation", () => {
  it("falls back to demo state on garbage", () => {
    expect(validateState(null).household.adults.length).toBeGreaterThan(0);
    expect(validateState({ version: 99 }).version).toBe(2);
  });
  it("sanitizes invalid fields", () => {
    const s = validateState({ version: 2, household: { name: "X", budgetEur: -5, adults: [{ id: "a", name: "A", annualLeaveDays: 999, workingWeekdays: [1, 9], unavailableDates: ["bad", "2027-01-01"] }], children: [] } });
    expect(s.household.budgetEur).toBe(0);
    expect(s.household.adults[0].annualLeaveDays).toBe(80);
    expect(s.household.adults[0].workingWeekdays).toEqual([1]);
    expect(s.household.adults[0].unavailableDates).toEqual(["2027-01-01"]);
  });
  it("first detailed trip free, then payment required", () => {
    const s = defaultState();
    expect(canCreateDetailedTrip(s)).toEqual({ allowed: true, reason: "first-free" });
    s.trips = [{ id: "t1" } as never];
    expect(canCreateDetailedTrip(s).allowed).toBe(false);
    s.paidEntitlements = 1;
    expect(canCreateDetailedTrip(s)).toEqual({ allowed: true, reason: "paid-entitlement" });
  });
});
describe("i18n", () => {
  it("has complete EN/IT/DE dictionaries with same keys", () => {
    const keys = Object.keys(messages.en).sort();
    expect(Object.keys(messages.it).sort()).toEqual(keys);
    expect(Object.keys(messages.de).sort()).toEqual(keys);
    expect(translate("it", "navYear")).toBe("Il mio anno");
    expect(translate("de", "navYear")).toBe("Mein Jahr");
  });
  it("formats dates and currency per locale", () => {
    expect(formatEur("en", 2450)).toContain("2,450");
    expect(formatDate("de", "2027-07-18")).toContain("2027");
  });
});

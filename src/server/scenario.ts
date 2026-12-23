import "server-only";
import type { Household } from "@/domain/household/types";

/** What the transport comparison needs from the family; null without a home position. */
export function scenarioContext(h: Household, year: number) {
  if (h.homeLat == null || h.homeLng == null) return null;
  return {
    home: { lat: h.homeLat, lng: h.homeLng, name: h.homeCity }, homeCountry: h.regionCode.slice(0, 2), rules: h.budgetRules,
    party: { adults: h.adults.length, childAges: h.children.map((c) => Math.max(0, year - c.birthYear)) },
  };
}

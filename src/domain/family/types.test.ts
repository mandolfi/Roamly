import { describe, expect, it } from "vitest";
import { ageOnDate } from "./types";
import { translate } from "../../i18n/messages";

describe("family and localization primitives", () => {
  it("calculates age before and after a birthday correctly", () => {
    expect(ageOnDate("2015-12-21","2026-12-20")).toBe(10);
    expect(ageOnDate("2015-12-20","2026-12-20")).toBe(11);
  });
  it("provides all supported language labels", () => {
    expect(translate("it","annualPlanner")).toBe("Pianificatore annuale");
    expect(translate("de","annualPlanner")).toBe("Jahresplanung");
    expect(translate("en","annualPlanner")).toBe("Annual planner");
  });
});

import { describe, expect, it } from "vitest";
import {
  SUPPORTED_MARKETS,
  buildHouseholdCalendar,
  easterSunday,
  getPublicHolidays,
  getSchoolHolidays,
  listRegions,
} from "./index";

const names = (country: string, region: string | null, year: number) =>
  getPublicHolidays(country, region, year).events.map((e) => `${e.startDate} ${e.name}`);

describe("rule-based public holidays", () => {
  it("computes Easter Sunday for 2026-2028", () => {
    expect(easterSunday(2026)).toBe("2026-04-05");
    expect(easterSunday(2027)).toBe("2027-03-28");
    expect(easterSunday(2028)).toBe("2028-04-16");
  });

  it("lists all launch markets and their regions", () => {
    expect(SUPPORTED_MARKETS.map((m) => m.countryCode)).toEqual(["DE", "IT", "AT", "CH", "NL"]);
    expect(listRegions("DE")).toHaveLength(16);
    expect(listRegions("IT")).toHaveLength(20);
    expect(listRegions("AT")).toHaveLength(9);
    expect(listRegions("CH")).toHaveLength(26);
    expect(listRegions("NL")).toHaveLength(12);
    expect(listRegions("FR")).toEqual([]);
  });

  it("DE-BY includes Bavarian holidays with confidence and notes", () => {
    const result = getPublicHolidays("DE", "DE-BY", 2027);
    expect(result.supported).toBe(true);
    const dates = names("DE", "DE-BY", 2027);
    expect(dates).toContain("2027-01-06 Epiphany");
    expect(dates).toContain("2027-03-26 Good Friday");
    expect(dates).toContain("2027-03-29 Easter Monday");
    expect(dates).toContain("2027-05-27 Corpus Christi");
    expect(dates).toContain("2027-11-01 All Saints' Day");
    const assumption = result.events.find((e) => e.name === "Assumption Day");
    expect(assumption?.startDate).toBe("2027-08-15");
    expect(assumption?.confidence).toBe("medium");
    expect(assumption?.note).toContain("Catholic majority");
    expect(result.events.every((e) => e.sourceName && e.confidence)).toBe(true);
  });

  it("DE regional holidays differ per Land", () => {
    expect(names("DE", "DE-BE", 2027)).toContain("2027-03-08 International Women's Day");
    expect(names("DE", "DE-BE", 2027).some((d) => d.includes("Epiphany"))).toBe(false);
    expect(names("DE", "DE-SN", 2026)).toContain("2026-11-18 Repentance Day (Buß- und Bettag)");
    expect(names("DE", null, 2027)).toHaveLength(9);
  });

  it("IT national holidays plus municipal patron saint, explicitly labelled", () => {
    const dates = names("IT", "IT-62", 2027);
    expect(dates).toContain("2027-03-29 Easter Monday");
    expect(dates).toContain("2027-04-25 Liberation Day");
    expect(dates).toContain("2027-06-02 Republic Day");
    expect(dates).toContain("2027-08-15 Ferragosto (Assumption Day)");
    expect(dates).toContain("2027-12-08 Immaculate Conception");
    const patron = getPublicHolidays("IT", "IT-62", 2027).events
      .find((e) => e.name.includes("Pietro e Paolo"));
    expect(patron?.startDate).toBe("2027-06-29");
    expect(patron?.confidence).toBe("medium");
    expect(patron?.note).toContain("municipality only");
    const noPatron = getPublicHolidays("IT", "IT-23", 2027);
    expect(noPatron.note).toContain("municipal");
  });

  it("AT national and Land patron days", () => {
    expect(names("AT", "AT-9", 2027)).toContain("2027-05-27 Corpus Christi");
    expect(names("AT", "AT-9", 2027)).toContain("2027-10-26 National Day");
    expect(names("AT", "AT-9", 2027)).toContain("2027-11-15 St Leopold's Day (Landespatron)");
    expect(names("AT", "AT-7", 2027)).toContain("2027-03-19 St Joseph's Day (Landespatron)");
  });

  it("CH cantonal holidays, federal-only without a canton", () => {
    expect(names("CH", "CH-ZH", 2027)).toContain("2027-01-02 Berchtold's Day");
    expect(names("CH", "CH-ZH", 2027)).toContain("2027-08-01 Swiss National Day");
    expect(names("CH", "CH-TI", 2027).some((d) => d.includes("Good Friday"))).toBe(false);
    expect(names("CH", "CH-TI", 2027)).toContain("2027-05-27 Corpus Christi");
    expect(names("CH", "CH-GE", 2027)).toContain("2027-09-09 Jeûne genevois");
    expect(getPublicHolidays("CH", null, 2027).events).toHaveLength(3);
    expect(getPublicHolidays("CH", "CH-ZH", 2027).confidence).toBe("medium");
  });

  it("NL national holidays with Liberation Day caveat", () => {
    const result = getPublicHolidays("NL", "NL-NH", 2027);
    expect(names("NL", "NL-NH", 2027)).toContain("2027-04-27 King's Day");
    expect(names("NL", "NL-NH", 2026)).toContain("2026-04-03 Good Friday");
    const liberation = result.events.find((e) => e.name === "Liberation Day");
    expect(liberation?.confidence).toBe("medium");
    expect(liberation?.note).toContain("lustrum");
  });

  it("is explicit about unsupported countries and years", () => {
    expect(getPublicHolidays("FR", null, 2027).supported).toBe(false);
    expect(getPublicHolidays("DE", "DE-BY", 2030).supported).toBe(false);
    expect(getPublicHolidays("DE", "DE-BY", 2030).events).toEqual([]);
    const unknownRegion = getPublicHolidays("DE", "DE-XX", 2027);
    expect(unknownRegion.supported).toBe(true);
    expect(unknownRegion.note).toContain("not a known");
  });
});

describe("school holidays: verified data or explicit unsupported", () => {
  it("returns the verified KMK dataset for DE 2027 per Land", () => {
    const result = getSchoolHolidays("DE", "DE-BY", 2027);
    expect(result.supported).toBe(true);
    expect(result.confidence).toBe("high");
    expect(result.sourceName).toContain("KMK");
    expect(result.events.some((e) => e.startDate === "2027-08-02" && e.endDate === "2027-09-13")).toBe(true);
  });

  it("never invents school dates for other countries/years", () => {
    for (const [country, region, year] of [
      ["DE", "DE-BY", 2026], ["DE", "DE-BY", 2028], ["IT", "IT-52", 2027],
      ["AT", "AT-9", 2027], ["CH", "CH-ZH", 2027], ["NL", "NL-UT", 2027],
      ["DE", null, 2027],
    ] as const) {
      const result = getSchoolHolidays(country, region, year);
      expect(result.supported).toBe(false);
      expect(result.events).toEqual([]);
      expect(result.note.length).toBeGreaterThan(20);
    }
  });

  it("buildHouseholdCalendar wires holidays, school closures and warnings", () => {
    const built = buildHouseholdCalendar({
      year: 2027, countryCode: "DE", regionCode: "DE-BY",
      adults: [{ id: "a", name: "Alex", annualLeaveDays: 30, workingWeekdays: [1, 2, 3, 4, 5] }],
      children: [{ id: "c", name: "Kid" }],
    });
    expect(built.warnings).toEqual([]);
    expect(built.calendar.events.some((e) => e.kind === "public-holiday")).toBe(true);
    expect(built.calendar.schoolCalendars[0].closedDates).toContain("2027-08-02");

    const italian = buildHouseholdCalendar({
      year: 2027, countryCode: "IT", regionCode: "IT-52",
      adults: [{ id: "a", name: "Alex", annualLeaveDays: 30, workingWeekdays: [1, 2, 3, 4, 5] }],
      children: [{ id: "c", name: "Kid" }],
    });
    expect(italian.schoolHolidays.supported).toBe(false);
    expect(italian.calendar.schoolCalendars[0].closedDates).toEqual([]);
    expect(italian.warnings.join(" ")).toContain("No verified school-holiday data");
  });
});

import { describe, expect, it } from "vitest";
import { easterSunday, publicHolidays } from "./holidays";

const dates = (code: string, y: number) => publicHolidays(code, y).map((h) => h.date);

describe("easterSunday", () => {
  it("matches known dates", () => {
    expect(easterSunday(2026)).toBe("2026-04-05");
    expect(easterSunday(2027)).toBe("2027-03-28");
    expect(easterSunday(2028)).toBe("2028-04-16");
  });
});

describe("publicHolidays", () => {
  it("Bavaria 2027", () => {
    expect(dates("DE-BY", 2027)).toEqual([
      "2027-01-01", "2027-01-06", "2027-03-26", "2027-03-29", "2027-05-01", "2027-05-06",
      "2027-05-17", "2027-05-27", "2027-08-15", "2027-10-03", "2027-11-01", "2027-12-25", "2027-12-26",
    ]);
  });
  it("Berlin 2027 has Women's Day, no Epiphany", () => {
    const d = dates("DE-BE", 2027);
    expect(d).toContain("2027-03-08");
    expect(d).not.toContain("2027-01-06");
  });
  it("Saxony has Repentance Day (Wednesday before 23 Nov)", () => {
    expect(dates("DE-SN", 2027)).toContain("2027-11-17");
  });
  it("Austria 2027", () => {
    const d = dates("AT-9", 2027);
    for (const x of ["2027-10-26", "2027-12-08", "2027-08-15", "2027-03-29", "2027-05-27"]) expect(d).toContain(x);
    expect(d).not.toContain("2027-03-26");
  });
  it("Italy 2027", () => {
    const d = dates("IT-25", 2027);
    for (const x of ["2027-04-25", "2027-06-02", "2027-08-15", "2027-12-08", "2027-03-29", "2027-01-06"]) expect(d).toContain(x);
    expect(d).not.toContain("2027-03-26");
  });
  it("South Tyrol has Whit Monday", () => {
    expect(dates("IT-32-BZ", 2027)).toContain("2027-05-17");
    expect(dates("IT-25", 2027)).not.toContain("2027-05-17");
  });
  it("is sorted and unique", () => {
    const d = dates("DE-BY", 2028);
    expect([...new Set(d)].sort()).toEqual(d);
  });
});

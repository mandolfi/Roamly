import { describe, expect, it } from "vitest";
import { REGIONS } from "../regions";
import { schoolClosures } from "./index";

describe("schoolClosures", () => {
  it("every region has 2027 data", () => {
    for (const r of REGIONS) expect(schoolClosures(r.code, 2027).blocks.length, r.code).toBeGreaterThan(0);
  });
  it("Bavaria 2027 is complete and verified", () => {
    const s = schoolClosures("DE-BY", 2027);
    expect(s.missing).toBe(false);
    expect(s.unverified).toBe(false);
    expect(s.blocks.find((b) => b.name === "Estate")).toMatchObject({ from: "2027-08-02", to: "2027-09-13" });
  });
  it("unknown year is missing", () => {
    expect(schoolClosures("DE-BY", 2031)).toMatchObject({ missing: true, blocks: [] });
  });
  it("Italy is partial and unverified", () => {
    const s = schoolClosures("IT-25", 2027);
    expect(s.unverified).toBe(true);
    expect(s.missing).toBe(true);
    expect(s.coveredUntil).toBe("2027-08-31");
  });
  it("blocks are inside the year and ordered", () => {
    for (const r of REGIONS) {
      const b = schoolClosures(r.code, 2027).blocks;
      for (const x of b) expect(x.from <= x.to && x.from >= "2027-01-01" && x.to <= "2027-12-31", `${r.code} ${x.name}`).toBe(true);
    }
  });
});

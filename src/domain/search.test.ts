import { describe, expect, it } from "vitest";
import { boardFor, type DestinationSearch } from "./search";

const s = (id: string, periodId: string, updatedAt: string) => ({ id, periodId, updatedAt }) as DestinationSearch;

describe("boardFor", () => {
  it("picks the most recently updated search of the period", () => {
    const list = [s("a", "p1", "2027-01-01"), s("b", "p1", "2027-02-01"), s("c", "p2", "2027-03-01")];
    expect(boardFor(list, "p1")?.id).toBe("b");
    expect(boardFor(list, "p3")).toBeUndefined();
  });
});

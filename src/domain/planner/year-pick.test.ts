import { describe, expect, it } from "vitest";
import type { Variant } from "./variants";
import { pickVariants } from "./year-pick";

const v = (id: string, days: number, leave: number): Variant =>
  ({ id, periodId: id.split("-")[0], label: id, from: "2027-01-01", to: "2027-01-02", days, leave: { a: leave }, schoolDaysMissed: 0, yield: 1, best: false });
const slots = [
  { periodId: "easter", variants: [v("easter-short", 4, 1), v("easter-long", 9, 5)] },
  { periodId: "summer", variants: [v("summer-1", 9, 5), v("summer-2", 16, 10), v("summer-3", 23, 15)] },
];

describe("pickVariants", () => {
  it("gives every period a trip first, then lengthens the biggest gain", () => {
    expect(pickVariants(slots, { a: 16 })).toEqual({ easter: "easter-short", summer: "summer-3" });
    expect(pickVariants(slots, { a: 30 })).toEqual({ easter: "easter-long", summer: "summer-3" });
    expect(pickVariants(slots, { a: 11 })).toEqual({ easter: "easter-short", summer: "summer-2" });
  });
  it("keeps the cheapest options when the leave is not enough", () => {
    expect(pickVariants(slots, { a: 2 })).toEqual({ easter: "easter-short", summer: "summer-1" });
  });
});

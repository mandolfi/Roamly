import { expect, test } from "vitest";
import { defaultYear } from "./default-year";

test("opens the current year until September, the next one from October", () => {
  expect(defaultYear(new Date(2026, 8, 30))).toBe(2026);
  expect(defaultYear(new Date(2026, 9, 1))).toBe(2027);
});

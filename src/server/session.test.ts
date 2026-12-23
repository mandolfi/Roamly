import { describe, expect, it, vi } from "vitest";
vi.mock("server-only", () => ({}));
vi.mock("next/headers", () => ({ cookies: vi.fn() }));
const { safeNext } = await import("./session");

describe("safeNext", () => {
  it("rejects open redirects", () => {
    expect(safeNext("https://evil.com")).toBe("/year");
    expect(safeNext("//evil.com")).toBe("/year");
    expect(safeNext("/\\evil.com")).toBe("/year");
    expect(safeNext(null)).toBe("/year");
    expect(safeNext("/trips/1")).toBe("/trips/1");
  });
});

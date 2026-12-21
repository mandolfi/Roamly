import { describe, expect, it, vi } from "vitest";
vi.mock("server-only", () => ({}));
vi.mock("next/headers", () => ({ cookies: vi.fn() }));
const { safeNext } = await import("./session");

describe("safeNext", () => {
  it("rejects open redirects", () => {
    expect(safeNext("https://evil.com")).toBe("/anno");
    expect(safeNext("//evil.com")).toBe("/anno");
    expect(safeNext("/\\evil.com")).toBe("/anno");
    expect(safeNext(null)).toBe("/anno");
    expect(safeNext("/viaggi/1")).toBe("/viaggi/1");
  });
});

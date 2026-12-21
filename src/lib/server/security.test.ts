import { describe, expect, it } from "vitest";
import {
  checkRateLimit,
  createRateLimiter,
  isEmail,
  isHttpsUrl,
  isIsoDate,
  parseBoundedString,
  parseNumberInRange,
  safeNextPath,
} from "../security";

describe("safeNextPath", () => {
  it("allows same-origin relative paths", () => {
    expect(safeNextPath("/year")).toBe("/year");
    expect(safeNextPath("/trip?id=abc&tab=stops#map")).toBe("/trip?id=abc&tab=stops#map");
    expect(safeNextPath("/account")).toBe("/account");
  });

  it("blocks open-redirect tricks and falls back to /year", () => {
    for (const bad of [
      "//evil.example",
      "/\\evil.example",
      "\\\\evil.example",
      "https://evil.example",
      "http://evil.example/year",
      "javascript:alert(1)",
      "/%2fevil.example",
      "/%5cevil.example",
      "/year\r\nLocation: https://evil.example",
      "/year\n",
      " /year",
      "/ year",
      "",
      "year",
      null,
      undefined,
      42,
    ]) {
      expect(safeNextPath(bad)).toBe("/year");
    }
  });

  it("honours a safe custom fallback and sanitises an unsafe one", () => {
    expect(safeNextPath("//evil.example", "/account")).toBe("/account");
    expect(safeNextPath(null, "//evil.example")).toBe("/year");
  });
});

describe("validation helpers", () => {
  it("bounds strings and numbers", () => {
    expect(parseBoundedString("  Vienna ", { minLength: 2, maxLength: 10 })).toBe("Vienna");
    expect(parseBoundedString("x", { minLength: 2 })).toBeNull();
    expect(parseBoundedString(7)).toBeNull();
    expect(parseNumberInRange("5", { min: 1, max: 10, integer: true })).toBe(5);
    expect(parseNumberInRange(5.5, { integer: true })).toBeNull();
    expect(parseNumberInRange(99, { max: 10 })).toBeNull();
  });

  it("validates ISO dates, emails and https URLs", () => {
    expect(isIsoDate("2027-08-14")).toBe(true);
    expect(isIsoDate("2027-02-30")).toBe(false);
    expect(isIsoDate("14/08/2027")).toBe(false);
    expect(isEmail("marco@example.com")).toBe(true);
    expect(isEmail("not-an-email")).toBe(false);
    expect(isHttpsUrl("https://example.com/path")).toBe(true);
    expect(isHttpsUrl("http://example.com")).toBe(false);
    expect(isHttpsUrl("https://user:pass@example.com")).toBe(false);
  });
});

describe("rate limiter", () => {
  it("allows up to the limit, then blocks until the window resets", () => {
    let now = 1_000_000;
    const limiter = createRateLimiter({ limit: 2, windowMs: 60_000, now: () => now });
    expect(limiter.check("user-1").allowed).toBe(true);
    const second = limiter.check("user-1");
    expect(second.allowed).toBe(true);
    expect(second.remaining).toBe(0);
    const third = limiter.check("user-1");
    expect(third.allowed).toBe(false);
    expect(third.retryAfterMs).toBeGreaterThan(0);
    // A different key has its own bucket.
    expect(limiter.check("user-2").allowed).toBe(true);
    // After the window, the first key is allowed again.
    now += 60_001;
    expect(limiter.check("user-1").allowed).toBe(true);
  });

  it("checkRateLimit uses shared buckets per namespaced key", () => {
    const key = `test:${Math.random()}`;
    expect(checkRateLimit(key, { limit: 1, windowMs: 60_000 }).allowed).toBe(true);
    expect(checkRateLimit(key, { limit: 1, windowMs: 60_000 }).allowed).toBe(false);
  });
});

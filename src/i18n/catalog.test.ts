import { readdirSync, readFileSync, statSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { CATALOGS, translate } from "./core";
import { DICT } from "./dict";

/** Every English string passed to t("…") or msg("…") anywhere in src. */
export function usedKeys(dir = path.join(__dirname, "..")): Set<string> {
  const keys = new Set<string>();
  const walk = (d: string) => {
    for (const f of readdirSync(d)) {
      const p = path.join(d, f);
      if (statSync(p).isDirectory()) { if (f !== "messages") walk(p); continue; }
      if (!/\.(ts|tsx)$/.test(f) || /\.test\.tsx?$/.test(f)) continue;
      const src = readFileSync(p, "utf8");
      for (const m of src.matchAll(/(?<![\w])(?:t|tr|msg)\(\s*"((?:[^"\\]|\\.)*)"/g)) keys.add(JSON.parse(`"${m[1]}"`));
    }
  };
  walk(dir);
  for (const k of Object.keys(DICT.en)) keys.delete(k);
  return keys;
}

describe("translations", () => {
  const keys = usedKeys();

  it("finds the strings to translate", () => {
    expect(keys.size).toBeGreaterThan(100);
  });

  for (const [locale, cat] of Object.entries(CATALOGS)) {
    it(`has every string in ${locale}`, () => {
      const missing = [...keys].filter((k) => !(k in cat));
      expect(missing, `missing in ${locale}`).toEqual([]);
    });
    it(`keeps the same placeholders in ${locale}`, () => {
      const ph = (s: string) => [...s.matchAll(/\{(\w+)\}/g)].map((m) => m[1]).sort().join(",");
      const wrong = Object.entries(cat).filter(([k, v]) => ph(k) !== ph(v)).map(([k]) => k);
      expect(wrong).toEqual([]);
    });
  }

  it("fills placeholders", () => {
    expect(translate("en", "{n} nights", { n: 3 })).toBe("3 nights");
  });
});

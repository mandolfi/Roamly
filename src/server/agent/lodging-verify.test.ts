import { describe, expect, it, vi } from "vitest";
vi.mock("server-only", () => ({}));
const map = new Map<string, { name: string; lat: number; lng: number } | null>();
vi.mock("@/server/geo/geocode", () => ({ geocode: async (q: string) => map.get(q.split(",")[0]) ?? null }));
const { verifyLodgings } = await import("./tasks");

const item = (name: string, lat = 0, lng = 0) => ({ name, kind: "hotel" as const, url: "", central: true, lat, lng, breakfast: undefined, pool: undefined, parking: undefined, freeCancellation: undefined, seenAt: "2027-01-01" }) as never;
const base = { name: "Barcelona", lat: 41.3874, lng: 2.1686 };

describe("lodging proposals are checked on the map", () => {
  it("keeps only hotels the map finds near the stay, at the map's position", async () => {
    map.set("Hotel Casa Fuster", { name: "Hotel Casa Fuster", lat: 41.4, lng: 2.16 });
    map.set("Hotel Actual", { name: "Hotel Actual", lat: 41.39, lng: 2.17 });
    map.set("Hotel Lejano", { name: "Hotel Lejano", lat: 45.0, lng: 10.0 });
    map.set("Hotel Fantasma", null);
    const out = await verifyLodgings([item("Hotel Casa Fuster", 1, 1), item("Hotel Lejano"), item("Hotel Fantasma"), item("Hotel Example Suite")], base);
    expect(out.map((l) => l.name)).toEqual(["Hotel Casa Fuster"]);
    expect(out[0].lat).toBe(41.4);
    expect(out[0].lng).toBe(2.16);
  });
  it("drops a hit whose name does not match what the agent proposed", async () => {
    map.set("Hotel Mirador", { name: "Restaurant Bar Olympia", lat: 41.39, lng: 2.17 });
    expect(await verifyLodgings([item("Hotel Mirador")], base)).toEqual([]);
  });
});

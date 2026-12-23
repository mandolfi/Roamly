import { randomUUID } from "node:crypto";
import { mkdir, readdir, readFile, rm, writeFile } from "node:fs/promises";
import path from "node:path";
import type { Purchase } from "@/domain/billing";
import type { Household } from "@/domain/household/types";
import type { DestinationSearch } from "@/domain/search";
import type { Trip } from "@/domain/trips/types";
import type { Store } from "./types";

type Db = {
  households: Record<string, Household>;
  members: Array<{ householdId: string; userId: string; role: string }>;
  invites: Record<string, { householdId: string; expiresAt: string; usedAt?: string }>;
  trips: Record<string, Trip>;
  searches: Record<string, DestinationSearch>;
  purchases: Purchase[];
  usage: Record<string, number>;
  cache: Record<string, unknown>;
};

const empty = (): Db => ({ households: {}, members: [], invites: {}, trips: {}, searches: {}, purchases: [], usage: {}, cache: {} });

/** JSON-file store for local development and tests only. */
export class FileStore implements Store {
  readonly kind = "file" as const;
  constructor(private file = path.join(process.cwd(), ".data", "db.json")) {}

  private async read(): Promise<Db> {
    try {
      return { ...empty(), ...JSON.parse(await readFile(this.file, "utf8")) };
    } catch {
      return empty();
    }
  }
  private async write(db: Db) {
    await mkdir(path.dirname(this.file), { recursive: true });
    await writeFile(this.file, JSON.stringify(db, null, 2));
  }
  private async update(fn: (db: Db) => void) {
    const db = await this.read();
    fn(db);
    await this.write(db);
  }

  async householdIdForUser(userId: string) {
    return (await this.read()).members.find((m) => m.userId === userId)?.householdId ?? null;
  }
  async createHousehold(userId: string, h: Omit<Household, "id">) {
    const full = { ...h, id: randomUUID() } as Household;
    await this.update((db) => {
      db.households[full.id] = full;
      db.members.push({ householdId: full.id, userId, role: "owner" });
    });
    return full;
  }
  async getHousehold(id: string) { return (await this.read()).households[id] ?? null; }
  async saveHousehold(h: Household) { await this.update((db) => { db.households[h.id] = h; }); }
  async members(householdId: string) {
    return (await this.read()).members.filter((m) => m.householdId === householdId).map(({ userId, role }) => ({ userId, role }));
  }

  async listTrips(hid: string) {
    return Object.values((await this.read()).trips).filter((t) => t.householdId === hid).sort((a, b) => a.from.localeCompare(b.from));
  }
  async getTrip(hid: string, id: string) {
    const t = (await this.read()).trips[id];
    return t && t.householdId === hid ? t : null;
  }
  async saveTrip(t: Trip) { await this.update((db) => { db.trips[t.id] = t; }); }
  async deleteTrip(hid: string, id: string) {
    await this.update((db) => { if (db.trips[id]?.householdId === hid) delete db.trips[id]; });
  }

  async listSearches(hid: string, year: number) {
    return Object.values((await this.read()).searches).filter((s) => s.householdId === hid && s.year === year);
  }
  async getSearch(hid: string, id: string) {
    const s = (await this.read()).searches[id];
    return s && s.householdId === hid ? s : null;
  }
  async saveSearch(s: DestinationSearch) { await this.update((db) => { db.searches[s.id] = s; }); }

  async listPurchases(hid: string) { return (await this.read()).purchases.filter((p) => p.householdId === hid); }
  async addPurchase(p: Purchase) { await this.update((db) => { db.purchases.push(p); }); }
  async searchesUsed(hid: string, year: number) { return (await this.read()).usage[`${hid}:${year}`] ?? 0; }
  async incrementSearches(hid: string, year: number) {
    await this.update((db) => { db.usage[`${hid}:${year}`] = (db.usage[`${hid}:${year}`] ?? 0) + 1; });
  }

  async cacheGet<T>(key: string) { return ((await this.read()).cache[key] as T) ?? null; }
  async cacheSet(key: string, value: unknown) { await this.update((db) => { db.cache[key] = value; }); }

  async kvGet<T>(key: string) { return this.cacheGet<T>(key); }
  async kvSet(key: string, value: unknown) { await this.cacheSet(key, value); }

  /** Ids and file names come from the server; anything else is refused. */
  private at(...parts: string[]) {
    if (!parts.every((p) => /^[\w-]+(\.\w+)?$/.test(p))) throw new Error("Invalid file path");
    return path.join(path.dirname(this.file), "files", ...parts);
  }
  async putFile(hid: string, p: string, data: Buffer) {
    const to = this.at(hid, ...p.split("/"));
    await mkdir(path.dirname(to), { recursive: true });
    await writeFile(to, data);
  }
  async getFile(hid: string, p: string) {
    try {
      return await readFile(this.at(hid, ...p.split("/")));
    } catch {
      return null;
    }
  }
  async removeFiles(hid: string, tripId?: string) {
    await rm(tripId ? this.at(hid, tripId) : this.at(hid), { recursive: true, force: true });
  }
  async listFiles(hid: string) {
    const root = this.at(hid);
    const trips = await readdir(root).catch(() => [] as string[]);
    return (await Promise.all(trips.map(async (t) => (await readdir(path.join(root, t))).map((n) => `${t}/${n}`)))).flat();
  }

  async createInvite(householdId: string, _userId: string, tokenHash: string, expiresAt: string) {
    await this.update((db) => { db.invites[tokenHash] = { householdId, expiresAt }; });
  }
  async acceptInvite(tokenHash: string, userId: string) {
    let hid: string | null = null;
    await this.update((db) => {
      const inv = db.invites[tokenHash];
      if (!inv || inv.usedAt || inv.expiresAt < new Date().toISOString()) return;
      inv.usedAt = new Date().toISOString();
      if (!db.members.some((m) => m.householdId === inv.householdId && m.userId === userId)) {
        db.members.push({ householdId: inv.householdId, userId, role: "member" });
      }
      hid = inv.householdId;
    });
    return hid;
  }

  async exportAll(hid: string) {
    const db = await this.read();
    return {
      household: db.households[hid],
      trips: Object.values(db.trips).filter((t) => t.householdId === hid),
      searches: Object.values(db.searches).filter((s) => s.householdId === hid),
      purchases: db.purchases.filter((p) => p.householdId === hid),
    };
  }
  async deleteUser(userId: string) {
    const removed: string[] = [];
    await this.update((db) => {
      const mine = db.members.filter((m) => m.userId === userId).map((m) => m.householdId);
      db.members = db.members.filter((m) => m.userId !== userId);
      for (const hid of mine) {
        if (db.members.some((m) => m.householdId === hid)) continue;
        delete db.households[hid];
        removed.push(hid);
        for (const k of Object.keys(db.cache)) if (k.startsWith(`cost:${hid}:`) || k.startsWith(`yearplan:${hid}:`)) delete db.cache[k];
        for (const [k, t] of Object.entries(db.trips)) if (t.householdId === hid) delete db.trips[k];
        for (const [k, s] of Object.entries(db.searches)) if (s.householdId === hid) delete db.searches[k];
        db.purchases = db.purchases.filter((p) => p.householdId !== hid);
      }
    });
    for (const hid of removed) await this.removeFiles(hid);
  }
}

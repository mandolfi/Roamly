import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { Purchase } from "@/domain/billing";
import type { Household } from "@/domain/household/types";
import type { DestinationSearch } from "@/domain/search";
import type { Trip } from "@/domain/trips/types";
import type { Store } from "./types";

/** Private bucket, created on first use. Only the server (service role) reaches it, after checking membership. */
const BUCKET = "confirmations";

function must<T>(r: { data: T; error: { message: string } | null }): T {
  if (r.error) throw new Error(r.error.message);
  return r.data;
}

/** User client for member-scoped data (RLS), admin client for server-only tables. */
export class SupabaseStore implements Store {
  readonly kind = "supabase" as const;
  constructor(private user: SupabaseClient, private admin: () => SupabaseClient) {}

  async householdIdForUser(userId: string) {
    const r = await this.user.from("members").select("household_id").eq("user_id", userId).limit(1);
    return must(r)?.[0]?.household_id ?? null;
  }
  async createHousehold(userId: string, h: Omit<Household, "id">) {
    const admin = this.admin();
    const row = must(await admin.from("households").insert({ data: h }).select("id").single()) as { id: string };
    const full = { ...h, id: row.id } as Household;
    must(await admin.from("households").update({ data: full }).eq("id", row.id));
    must(await admin.from("members").insert({ household_id: row.id, user_id: userId, role: "owner" }));
    return full;
  }
  async getHousehold(id: string) {
    const r = await this.user.from("households").select("data").eq("id", id).maybeSingle();
    return (must(r) as { data: Household } | null)?.data ?? null;
  }
  async saveHousehold(h: Household) {
    must(await this.user.from("households").update({ data: h }).eq("id", h.id));
  }
  async members(hid: string) {
    const rows = must(await this.user.from("members").select("user_id, role").eq("household_id", hid)) as Array<{ user_id: string; role: string }>;
    return rows.map((r) => ({ userId: r.user_id, role: r.role }));
  }

  async listTrips(hid: string) {
    const rows = must(await this.user.from("trips").select("data").eq("household_id", hid)) as Array<{ data: Trip }>;
    return rows.map((r) => r.data).sort((a, b) => a.from.localeCompare(b.from));
  }
  async getTrip(hid: string, id: string) {
    const r = must(await this.user.from("trips").select("data").eq("household_id", hid).eq("id", id).maybeSingle()) as { data: Trip } | null;
    return r?.data ?? null;
  }
  async saveTrip(t: Trip) {
    must(await this.user.from("trips").upsert({ id: t.id, household_id: t.householdId, year: t.year, data: t, updated_at: new Date().toISOString() }));
  }
  async deleteTrip(hid: string, id: string) {
    must(await this.user.from("trips").delete().eq("household_id", hid).eq("id", id));
  }

  async listSearches(hid: string, year: number) {
    const rows = must(await this.user.from("searches").select("data").eq("household_id", hid).eq("year", year)) as Array<{ data: DestinationSearch }>;
    return rows.map((r) => r.data);
  }
  async getSearch(hid: string, id: string) {
    const r = must(await this.user.from("searches").select("data").eq("household_id", hid).eq("id", id).maybeSingle()) as { data: DestinationSearch } | null;
    return r?.data ?? null;
  }
  async saveSearch(s: DestinationSearch) {
    must(await this.user.from("searches").upsert({ id: s.id, household_id: s.householdId, year: s.year, data: s, updated_at: new Date().toISOString() }));
  }

  async listPurchases(hid: string) {
    const rows = must(await this.user.from("purchases").select("data").eq("household_id", hid)) as Array<{ data: Purchase }>;
    return rows.map((r) => r.data);
  }
  async addPurchase(p: Purchase) {
    must(await this.admin().from("purchases").insert({ id: p.id, household_id: p.householdId, data: p }));
  }
  async searchesUsed(hid: string, year: number) {
    const r = must(await this.user.from("usage").select("searches").eq("household_id", hid).eq("year", year).maybeSingle()) as { searches: number } | null;
    return r?.searches ?? 0;
  }
  async incrementSearches(hid: string, year: number) {
    const admin = this.admin();
    const cur = await this.searchesUsed(hid, year);
    must(await admin.from("usage").upsert({ household_id: hid, year, searches: cur + 1 }));
  }

  async cacheGet<T>(key: string) {
    const r = must(await this.admin().from("agent_cache").select("value, created_at").eq("key", key).maybeSingle()) as { value: T; created_at: string } | null;
    if (!r) return null;
    const ageDays = (Date.now() - Date.parse(r.created_at)) / 86_400_000;
    return ageDays > 7 ? null : r.value;
  }
  async cacheSet(key: string, value: unknown) {
    must(await this.admin().from("agent_cache").upsert({ key, value, created_at: new Date().toISOString() }));
  }

  async kvGet<T>(key: string) {
    const r = must(await this.admin().from("agent_cache").select("value").eq("key", key).maybeSingle()) as { value: T } | null;
    return r?.value ?? null;
  }
  async kvSet(key: string, value: unknown) {
    await this.cacheSet(key, value);
  }

  private files() {
    return this.admin().storage.from(BUCKET);
  }
  async putFile(hid: string, path: string, data: Buffer, contentType: string) {
    const put = () => this.files().upload(`${hid}/${path}`, data, { contentType, upsert: true });
    let r = await put();
    if (r.error && /bucket not found/i.test(r.error.message)) {
      const made = await this.admin().storage.createBucket(BUCKET, { public: false });
      if (made.error && !/already exists/i.test(made.error.message)) throw new Error(made.error.message);
      r = await put();
    }
    if (r.error) throw new Error(r.error.message);
  }
  async getFile(hid: string, path: string) {
    const r = await this.files().download(`${hid}/${path}`);
    return r.data ? Buffer.from(await r.data.arrayBuffer()) : null;
  }
  async listFiles(hid: string) {
    const names = async (dir: string) => {
      const r = await this.files().list(dir, { limit: 1000 });
      if (r.error && !/bucket not found/i.test(r.error.message)) throw new Error(r.error.message);
      return r.data ?? [];
    };
    const out: string[] = [];
    for (const folder of await names(hid)) for (const f of await names(`${hid}/${folder.name}`)) out.push(`${folder.name}/${f.name}`);
    return out;
  }
  async removeFiles(hid: string, tripId?: string) {
    const paths = (await this.listFiles(hid)).filter((p) => !tripId || p.startsWith(`${tripId}/`)).map((p) => `${hid}/${p}`);
    if (!paths.length) return;
    const r = await this.files().remove(paths);
    if (r.error) throw new Error(r.error.message);
  }

  async createInvite(hid: string, userId: string, tokenHash: string, expiresAt: string) {
    must(await this.admin().from("invites").insert({ token_hash: tokenHash, household_id: hid, created_by: userId, expires_at: expiresAt }));
  }
  async acceptInvite(tokenHash: string, userId: string) {
    const admin = this.admin();
    const inv = must(await admin.from("invites").select("household_id, expires_at, used_at").eq("token_hash", tokenHash).maybeSingle()) as
      { household_id: string; expires_at: string; used_at: string | null } | null;
    if (!inv || inv.used_at || inv.expires_at < new Date().toISOString()) return null;
    const claimed = must(await admin.from("invites").update({ used_at: new Date().toISOString() }).eq("token_hash", tokenHash).is("used_at", null).select("token_hash")) as unknown[];
    if (!claimed.length) return null; // someone else used it first
    must(await admin.from("members").upsert({ household_id: inv.household_id, user_id: userId, role: "member" }));
    return inv.household_id;
  }

  async exportAll(hid: string) {
    return {
      household: await this.getHousehold(hid),
      trips: await this.listTrips(hid),
      searches: must(await this.user.from("searches").select("data").eq("household_id", hid)),
      purchases: await this.listPurchases(hid),
    };
  }
  async deleteUser(userId: string) {
    const admin = this.admin();
    const mine = must(await admin.from("members").select("household_id").eq("user_id", userId)) as Array<{ household_id: string }>;
    must(await admin.from("members").delete().eq("user_id", userId));
    for (const { household_id } of mine) {
      const left = must(await admin.from("members").select("user_id").eq("household_id", household_id)) as unknown[];
      if (!left.length) {
        await this.removeFiles(household_id);
        for (const prefix of ["cost", "yearplan", "ai"]) must(await admin.from("agent_cache").delete().like("key", `${prefix}:${household_id}:%`));
        must(await admin.from("households").delete().eq("id", household_id));
      }
    }
    const r = await admin.auth.admin.deleteUser(userId);
    if (r.error) throw new Error(r.error.message);
  }
}

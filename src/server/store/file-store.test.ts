import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { household } from "@/domain/household/fixtures";
import { FileStore } from "./file-store";

describe("FileStore", () => {
  it("round-trips a household, membership, invite and deletion", async () => {
    const s = new FileStore(path.join(mkdtempSync(path.join(tmpdir(), "roamly-")), "db.json"));
    const { id: _ignored, ...h } = household();
    const created = await s.createHousehold("u1", h);
    expect(await s.householdIdForUser("u1")).toBe(created.id);
    await s.createInvite(created.id, "u1", "hash", "2999-01-01T00:00:00Z");
    expect(await s.acceptInvite("hash", "u2")).toBe(created.id);
    expect(await s.acceptInvite("hash", "u3")).toBeNull();
    await s.incrementSearches(created.id, 2027);
    expect(await s.searchesUsed(created.id, 2027)).toBe(1);
    await s.deleteUser("u1");
    expect(await s.getHousehold(created.id)).not.toBeNull();
    await s.deleteUser("u2");
    expect(await s.getHousehold(created.id)).toBeNull();
  });
});

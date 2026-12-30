import { mkdtemp } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { describe, expect, it, vi } from "vitest";
import { FileStore } from "@/server/store/file-store";
vi.mock("server-only", () => ({}));
const { BudgetError, meter, metered, monthRuns, ownKey } = await import("./meter");
const { decryptKey, encryptKey, householdForToken, newToken, revokeToken, saveAiSettings } = await import("./settings");

const store = async () => new FileStore(path.join(await mkdtemp(path.join(tmpdir(), "roamly-")), "db.json"));

describe("metered", () => {
  it("records what a run used, even when it fails", async () => {
    const s = await store();
    await expect(metered({ store: s, householdId: "h", task: "pois", tripId: "t" }, async () => {
      meter.getStore()!.input += 1000;
      throw new Error("boom");
    })).rejects.toThrow("boom");
    const [run] = await monthRuns(s, "h");
    expect(run).toMatchObject({ task: "pois", tripId: "t", input: 1000, usd: 0.002 });
  });
  it("refuses once the monthly ceiling is reached", async () => {
    const s = await store();
    vi.stubEnv("ROAMLY_AGENT_CAP_USD", "0");
    const fn = vi.fn(async () => 1);
    await expect(metered({ store: s, householdId: "h", task: "x" }, fn)).rejects.toThrow(BudgetError);
    expect(fn).not.toHaveBeenCalled();
    vi.unstubAllEnvs();
  });
});

describe("how a family uses the AI", () => {
  it("keeps the key unreadable, and only the current token opens the family", async () => {
    const s = await store();
    const blob = encryptKey("sk-ant-secret-value");
    expect(blob).not.toContain("secret");
    expect(decryptKey(blob)).toBe("sk-ant-secret-value");
    const first = await newToken(s, "h1");
    expect(await householdForToken(s, first)).toBe("h1");
    const second = await newToken(s, "h1");
    expect(await householdForToken(s, first)).toBeNull();
    await revokeToken(s, "h1");
    expect(await householdForToken(s, second)).toBeNull();
  });
  it("gives the run the family's key, without our ceiling, and refuses when they use their Claude", async () => {
    const s = await store();
    await saveAiSettings(s, "h", { mode: "own", keyEnc: encryptKey("sk-ant-theirs") });
    expect(await metered({ store: s, householdId: "h", task: "x" }, async () => ownKey.getStore())).toBe("sk-ant-theirs");
    expect((await monthRuns(s, "h"))[0].own).toBe(true);
    await saveAiSettings(s, "h", { mode: "claude" });
    await expect(metered({ store: s, householdId: "h", task: "x" }, async () => 1)).rejects.toThrow();
  });
});

describe("the family's model and limit", () => {
  it("runs with the chosen model and stops at their own limit", async () => {
    const s = await store();
    await saveAiSettings(s, "h", { mode: "own", keyEnc: encryptKey("sk-ant-theirs"), model: "claude-haiku-5-5" });
    expect(await metered({ store: s, householdId: "h", task: "x" }, async () => meter.getStore()?.model)).toBe("claude-haiku-5-5");
    await saveAiSettings(s, "h", { mode: "own", keyEnc: encryptKey("sk-ant-theirs"), limitUsd: 0 });
    await expect(metered({ store: s, householdId: "h", task: "x" }, async () => 1)).rejects.toThrow(BudgetError);
  });
});

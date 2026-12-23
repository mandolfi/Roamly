import { mkdtemp } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { describe, expect, it, vi } from "vitest";
import { FileStore } from "@/server/store/file-store";
vi.mock("server-only", () => ({}));
const { BudgetError, meter, metered, monthRuns } = await import("./meter");

const store = async () => new FileStore(path.join(await mkdtemp(path.join(tmpdir(), "roamly-")), "db.json"));

describe("metered", () => {
  it("records what a run used, even when it fails", async () => {
    const s = await store();
    await expect(metered({ store: s, householdId: "h", task: "pois", tripId: "t" }, async () => {
      meter.getStore()!.input += 1000;
      throw new Error("boom");
    })).rejects.toThrow("boom");
    const [run] = await monthRuns(s, "h");
    expect(run).toMatchObject({ task: "pois", tripId: "t", input: 1000, usd: 0.004 });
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

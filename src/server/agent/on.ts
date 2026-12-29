import "server-only";
import type { Store } from "@/server/store";
import { agentEnabled } from "./core";
import { aiSettings } from "./settings";

/** Whether the agent buttons work for this family. */
export async function agentOn(store: Store, householdId: string): Promise<boolean> {
  const s = await aiSettings(store, householdId);
  return s.mode === "own" ? !!s.keyEnc : s.mode === "included" && agentEnabled();
}

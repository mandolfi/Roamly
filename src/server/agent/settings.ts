import "server-only";
import { createCipheriv, createDecipheriv, createHash, randomBytes } from "node:crypto";
import type { ModelId } from "@/domain/agent-cost";
import { demoMode, devMode, serviceKey } from "@/lib/supabase/env";
import type { Store } from "@/server/store";

/**
 * How a family uses the AI:
 *  - included: our key, with a monthly ceiling
 *  - own:      their Anthropic key, stored encrypted, no ceiling of ours
 *  - claude:   no AI calls from Roamly; their own Claude works through /api/mcp
 */
export type AiMode = "included" | "own" | "claude";
export type AiSettings = { mode: AiMode; model?: ModelId; /** The family’s own monthly ceiling, in USD. */ limitUsd?: number; keyEnc?: string; keyLast4?: string; tokenHash?: string; tokenDate?: string };

// Server-only records (the kv table has no client access).
const settingsKey = (hid: string) => `ai:${hid}:settings`;
const tokenKey = (hash: string) => `mcp:${hash}`;

export const aiSettings = async (store: Store, hid: string): Promise<AiSettings> => (await store.kvGet<AiSettings>(settingsKey(hid))) ?? { mode: "included" };
export const saveAiSettings = (store: Store, hid: string, s: AiSettings) => store.kvSet(settingsKey(hid), s);

function secret() {
  const s = process.env.ROAMLY_KEY_SECRET ?? serviceKey() ?? (devMode() || demoMode() ? "local" : null);
  if (!s) throw new Error("No secret to encrypt keys with");
  return createHash("sha256").update(`roamly:own-key:${s}`).digest();
}

export function encryptKey(plain: string) {
  const iv = randomBytes(12);
  const c = createCipheriv("aes-256-gcm", secret(), iv);
  const enc = Buffer.concat([c.update(plain, "utf8"), c.final()]);
  return [iv, c.getAuthTag(), enc].map((b) => b.toString("base64")).join(".");
}

export function decryptKey(blob: string) {
  const [iv, tag, enc] = blob.split(".").map((p) => Buffer.from(p, "base64"));
  const d = createDecipheriv("aes-256-gcm", secret(), iv);
  d.setAuthTag(tag);
  return Buffer.concat([d.update(enc), d.final()]).toString("utf8");
}

const sha = (s: string) => createHash("sha256").update(s).digest("hex");

/** A new token replaces the earlier one. Only its hash is kept. */
export async function newToken(store: Store, hid: string): Promise<string> {
  const token = `rm_${randomBytes(24).toString("base64url")}`;
  const hash = sha(token);
  await store.kvSet(tokenKey(hash), { householdId: hid });
  await saveAiSettings(store, hid, { ...(await aiSettings(store, hid)), tokenHash: hash, tokenDate: new Date().toISOString().slice(0, 10) });
  return token;
}

export async function revokeToken(store: Store, hid: string) {
  await saveAiSettings(store, hid, { ...(await aiSettings(store, hid)), tokenHash: undefined, tokenDate: undefined });
}

/** The family a token belongs to, if it is still their current one. */
export async function householdForToken(store: Store, token: string): Promise<string | null> {
  if (!token.startsWith("rm_")) return null;
  const hash = sha(token);
  const hid = (await store.kvGet<{ householdId: string }>(tokenKey(hash)))?.householdId;
  return hid && (await aiSettings(store, hid)).tokenHash === hash ? hid : null;
}

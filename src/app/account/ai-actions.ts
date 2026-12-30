"use server";
import Anthropic from "@anthropic-ai/sdk";
import { revalidatePath } from "next/cache";
import { isModel } from "@/domain/agent-cost";
import { getT } from "@/i18n";
import { fakeAgent } from "@/server/agent/core";
import { aiSettings, encryptKey, newToken, revokeToken, saveAiSettings, type AiMode } from "@/server/agent/settings";
import { requireHousehold } from "@/server/session";

export async function setAiModeAction(mode: AiMode) {
  const { store, household } = await requireHousehold("/account");
  if (!["included", "own", "claude"].includes(mode)) return;
  await saveAiSettings(store, household.id, { ...(await aiSettings(store, household.id)), mode });
  revalidatePath("/account");
}

/** Checks the key with Anthropic (a call that costs nothing) before storing it encrypted. */
export async function saveKeyAction(raw: string): Promise<{ error?: string }> {
  const { store, household } = await requireHousehold("/account");
  const { t } = await getT();
  const key = String(raw).trim();
  if (!/^sk-ant-[\w-]{20,300}$/.test(key)) return { error: t("This does not look like an Anthropic key: it starts with sk-ant-.") };
  if (!fakeAgent()) {
    try {
      await new Anthropic({ apiKey: key }).models.list({ limit: 1 });
    } catch (e) {
      console.error("saveKey", (e as { status?: number }).status);
      return { error: t("Anthropic did not accept this key.") };
    }
  }
  await saveAiSettings(store, household.id, { ...(await aiSettings(store, household.id)), mode: "own", keyEnc: encryptKey(key), keyLast4: key.slice(-4) });
  revalidatePath("/account");
  return {};
}

/** Model and monthly ceiling for the agent buttons; an empty limit means none of their own. */
export async function saveModelAction(model: string, limit: string): Promise<{ error?: string }> {
  const { store, household } = await requireHousehold("/account");
  const { t } = await getT();
  const text = String(limit).trim().replace(",", ".");
  const limitUsd = text === "" ? undefined : Number(text);
  if (!isModel(model) || (limitUsd !== undefined && !(limitUsd >= 0 && limitUsd <= 1000))) return { error: t("Enter a limit between 0 and 1000, or leave it empty.") };
  await saveAiSettings(store, household.id, { ...(await aiSettings(store, household.id)), model, limitUsd });
  revalidatePath("/account");
  return {};
}

export async function removeKeyAction() {
  const { store, household } = await requireHousehold("/account");
  await saveAiSettings(store, household.id, { ...(await aiSettings(store, household.id)), keyEnc: undefined, keyLast4: undefined });
  revalidatePath("/account");
}

export async function newTokenAction(): Promise<{ token: string }> {
  const { store, household } = await requireHousehold("/account");
  const token = await newToken(store, household.id);
  revalidatePath("/account");
  return { token };
}

export async function revokeTokenAction() {
  const { store, household } = await requireHousehold("/account");
  await revokeToken(store, household.id);
  revalidatePath("/account");
}

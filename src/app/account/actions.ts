"use server";
import { createHash, randomBytes } from "node:crypto";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { supabaseEnv } from "@/lib/supabase/env";
import { supabaseServer } from "@/lib/supabase/server";
import { DEV_COOKIE, requireHousehold, requireUser } from "@/server/session";
import { getStore } from "@/server/store";

export const hashToken = async (t: string) => createHash("sha256").update(t).digest("hex");

export async function createInviteAction(): Promise<{ url: string }> {
  const { user, household, store } = await requireHousehold("/account");
  const token = randomBytes(24).toString("base64url");
  const expires = new Date(Date.now() + 7 * 864e5).toISOString();
  await store.createInvite(household.id, user.id, await hashToken(token), expires);
  const base = process.env.NEXT_PUBLIC_APP_URL ?? "";
  return { url: `${base}/invite/${token}` };
}

export async function deleteAccountAction(form: FormData) {
  // The confirmation word is shown in the family's language; any of them is accepted.
  if (!["DELETE", "ELIMINA", "LÖSCHEN"].includes(String(form.get("confirm")).trim().toUpperCase())) redirect("/account?errore=conferma");
  const user = await requireUser("/account");
  await (await getStore()).deleteUser(user.id);
  if (supabaseEnv()) await (await supabaseServer()).auth.signOut();
  (await cookies()).delete(DEV_COOKIE);
  redirect("/?eliminato=1");
}

"use server";
import { redirect } from "next/navigation";
import { cookies } from "next/headers";
import { randomBytes, createHash } from "node:crypto";
import { createClient } from "@/lib/supabase/server";
import { hasSupabaseEnv } from "@/lib/supabase/env";
import { parseEmail, parseUuid } from "@/lib/security";

export async function signOut() {
  if (hasSupabaseEnv()) {
    const supabase = await createClient();
    await supabase.auth.signOut();
  }
  redirect("/");
}

export async function createHousehold(formData: FormData) {
  const name = String(formData.get("name") ?? "").trim();
  const city = String(formData.get("city") ?? "").trim().slice(0, 120) || null;
  const countryRaw = String(formData.get("country") ?? "").trim().toUpperCase();
  const country = ["DE", "IT", "AT", "CH", "NL"].includes(countryRaw) ? countryRaw : null;
  const displayName = String(formData.get("displayName") ?? "").trim().slice(0, 120) || "Household owner";
  if (name.length < 2 || name.length > 80) redirect("/account?error=household_name");
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect("/login");
  const { error } = await supabase.rpc("create_household", {
    household_name: name, household_home_city: city, household_home_country: country,
    household_timezone: "Europe/Berlin", member_display_name: displayName,
  });
  if (error) redirect("/account?error=household_create");
  redirect("/account?created=1");
}

export async function createInvitation(formData: FormData) {
  const householdId = parseUuid(String(formData.get("householdId") ?? ""));
  const email = parseEmail(String(formData.get("email") ?? ""));
  const displayName = String(formData.get("displayName") ?? "").trim().slice(0, 120) || "Family member";
  if (!householdId || !email) redirect("/account?error=invite_email");
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect("/login");
  const token = randomBytes(32).toString("base64url");
  const tokenHash = createHash("sha256").update(token).digest("hex");
  const { error } = await supabase.rpc("create_household_invitation", {
    target_household_id: householdId, invite_email: email,
    invite_display_name: displayName, invite_token_hash: tokenHash,
  });
  if (error) redirect("/account?error=invite_create");
  // Token is handed to the browser via a short-lived cookie, never a query string.
  const cookieStore = await cookies();
  cookieStore.set("roamly-invite-token", token, { path: "/account", maxAge: 300, sameSite: "lax", secure: process.env.NODE_ENV === "production" });
  redirect("/account?invited=1");
}

/** GDPR: export all household data visible to the signed-in user as JSON. */
export async function exportMyData(): Promise<{ error: string | null; json: string | null }> {
  if (!hasSupabaseEnv()) return { error: "Supabase is not configured; export your local data from this page instead.", json: null };
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return { error: "Sign in first.", json: null };
  const { data, error } = await supabase.rpc("export_household_data");
  if (error) return { error: error.message, json: null };
  return { error: null, json: JSON.stringify({ exportedAt: new Date().toISOString(), user: { id: user.id, email: user.email }, data }, null, 2) };
}

/** GDPR: delete account data. Requires the literal confirmation phrase. */
export async function deleteMyData(confirmation: string): Promise<{ error: string | null }> {
  if (confirmation !== "DELETE") return { error: "Type DELETE to confirm." };
  if (!hasSupabaseEnv()) return { error: "Supabase is not configured; clear local data from this page instead." };
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return { error: "Sign in first." };
  const { error } = await supabase.rpc("delete_account_data");
  if (error) return { error: error.message };
  await supabase.auth.signOut();
  return { error: null };
}

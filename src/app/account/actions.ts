"use server";

import { redirect } from "next/navigation";
import { randomBytes, createHash } from "node:crypto";
import { createClient } from "@/lib/supabase/server";

export async function signOut() {
  const supabase = await createClient();
  await supabase.auth.signOut();
  redirect("/");
}

export async function createHousehold(formData: FormData) {
  const name = String(formData.get("name") ?? "").trim();
  const city = String(formData.get("city") ?? "").trim() || null;
  const country = String(formData.get("country") ?? "").trim() || null;
  const displayName = String(formData.get("displayName") ?? "").trim() || "Household owner";
  if (name.length < 2 || name.length > 80) redirect("/account?error=household_name");

  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect("/login");

  const { error } = await supabase.rpc("create_household", {
    household_name: name,
    household_home_city: city,
    household_home_country: country,
    household_timezone: "Europe/Berlin",
    member_display_name: displayName,
  });
  if (error) redirect("/account?error=household_create");
  redirect("/account?created=1");
}

export async function createInvitation(formData: FormData) {
  const householdId = String(formData.get("householdId") ?? "");
  const email = String(formData.get("email") ?? "").trim().toLowerCase();
  const displayName = String(formData.get("displayName") ?? "").trim() || "Family member";
  if (!householdId || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) redirect("/account?error=invite_email");

  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect("/login");

  const token = randomBytes(32).toString("base64url");
  const tokenHash = createHash("sha256").update(token).digest("hex");
  const { error } = await supabase.rpc("create_household_invitation", {
    target_household_id: householdId,
    invite_email: email,
    invite_display_name: displayName,
    invite_token_hash: tokenHash,
  });
  if (error) redirect("/account?error=invite_create");
  redirect("/account?invite=" + encodeURIComponent(token));
}

"use server";

import { redirect } from "next/navigation";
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

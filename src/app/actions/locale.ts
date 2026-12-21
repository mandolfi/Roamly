"use server";
import { cookies } from "next/headers";
import { revalidatePath } from "next/cache";
import { LOCALE_COOKIE } from "@/i18n";
import { LOCALES, type Locale } from "@/i18n/dict";

export async function setLocale(form: FormData) {
  const l = String(form.get("locale")) as Locale;
  if (!LOCALES.includes(l)) return;
  (await cookies()).set(LOCALE_COOKIE, l, { path: "/", maxAge: 60 * 60 * 24 * 365, sameSite: "lax" });
  revalidatePath("/", "layout");
}

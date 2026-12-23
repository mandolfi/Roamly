"use server";
import { cookies } from "next/headers";
import { revalidatePath } from "next/cache";
import { LOCALE_COOKIE } from "@/i18n";
import { LOCALES, type Locale } from "@/i18n/core";
import { getUser } from "@/server/session";
import { getStore } from "@/server/store";

/** Switches the language for this browser and, when signed in, saves it on the family's account. */
export async function setLocale(form: FormData) {
  const l = String(form.get("locale")) as Locale;
  if (!LOCALES.includes(l)) return;
  (await cookies()).set(LOCALE_COOKIE, l, { path: "/", maxAge: 60 * 60 * 24 * 365, sameSite: "lax" });
  const user = await getUser();
  if (user) {
    const store = await getStore();
    const hid = await store.householdIdForUser(user.id);
    const h = hid ? await store.getHousehold(hid) : null;
    if (h && h.locale !== l) await store.saveHousehold({ ...h, locale: l });
  }
  revalidatePath("/", "layout");
}

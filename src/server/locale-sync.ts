import "server-only";
import type { NextResponse } from "next/server";
import { LOCALE_COOKIE } from "@/i18n";
import { getStore } from "./store";

/** After sign-in on a new device, use the language saved on the family's account. */
export async function applyAccountLocale(res: NextResponse, userId: string): Promise<NextResponse> {
  try {
    const store = await getStore();
    const hid = await store.householdIdForUser(userId);
    const h = hid ? await store.getHousehold(hid) : null;
    if (h?.locale) res.cookies.set(LOCALE_COOKIE, h.locale, { path: "/", maxAge: 60 * 60 * 24 * 365, sameSite: "lax" });
  } catch (e) {
    console.error("applyAccountLocale", e);
  }
  return res;
}

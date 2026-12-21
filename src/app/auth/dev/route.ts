import { NextResponse, type NextRequest } from "next/server";
import { devMode } from "@/lib/supabase/env";
import { DEV_COOKIE, safeNext } from "@/server/session";

/** Local development only: signs in a fixed local user. Disabled in production and when Supabase is set. */
export async function POST(request: NextRequest) {
  if (!devMode()) return new NextResponse("Non disponibile", { status: 404 });
  const form = await request.formData();
  const res = NextResponse.redirect(new URL(safeNext(String(form.get("next") ?? "")), request.url), 303);
  res.cookies.set(DEV_COOKIE, "dev-user", { httpOnly: true, sameSite: "lax", path: "/" });
  return res;
}

import { NextResponse, type NextRequest } from "next/server";
import { randomUUID } from "node:crypto";
import { demoMode, devMode } from "@/lib/supabase/env";
import { applyAccountLocale } from "@/server/locale-sync";
import { DEV_COOKIE, safeNext } from "@/server/session";

/** Local development only: signs in a fixed local user. Disabled in production and when Supabase is set. */
export async function POST(request: NextRequest) {
  if (!devMode()) return new NextResponse("Not available", { status: 404 });
  const form = await request.formData();
  const res = NextResponse.redirect(new URL(safeNext(String(form.get("next") ?? "")), request.url), 303);
  const existing = request.cookies.get(DEV_COOKIE)?.value;
  const id = demoMode() ? existing ?? `demo-${randomUUID()}` : "dev-user";
  res.cookies.set(DEV_COOKIE, id, { httpOnly: true, sameSite: "lax", path: "/" });
  return applyAccountLocale(res, id);
}

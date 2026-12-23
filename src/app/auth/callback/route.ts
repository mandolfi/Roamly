import { NextResponse, type NextRequest } from "next/server";
import { supabaseServer } from "@/lib/supabase/server";
import { applyAccountLocale } from "@/server/locale-sync";
import { safeNext } from "@/server/session";

export async function GET(request: NextRequest) {
  const code = request.nextUrl.searchParams.get("code");
  const next = safeNext(request.nextUrl.searchParams.get("next"));
  if (code) {
    const sb = await supabaseServer();
    const { data, error } = await sb.auth.exchangeCodeForSession(code);
    if (!error) return applyAccountLocale(NextResponse.redirect(new URL(next, request.url)), data.user.id);
  }
  return NextResponse.redirect(new URL("/login?errore=1", request.url));
}

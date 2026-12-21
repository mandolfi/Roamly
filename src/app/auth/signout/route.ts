import { NextResponse, type NextRequest } from "next/server";
import { supabaseEnv } from "@/lib/supabase/env";
import { supabaseServer } from "@/lib/supabase/server";
import { DEV_COOKIE } from "@/server/session";

export async function POST(request: NextRequest) {
  if (supabaseEnv()) await (await supabaseServer()).auth.signOut();
  const res = NextResponse.redirect(new URL("/", request.url), 303);
  res.cookies.delete(DEV_COOKIE);
  return res;
}

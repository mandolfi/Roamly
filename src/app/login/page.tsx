"use client";

import { useState } from "react";
import Link from "next/link";
import { Compass, Loader2 } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { hasSupabaseEnv } from "@/lib/supabase/env";

export default function LoginPage() {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const configured = hasSupabaseEnv();

  async function signIn() {
    setLoading(true);
    setError("");
    try {
      const supabase = createClient();
      const next = new URLSearchParams(window.location.search).get("next") ?? "/account";
      const safeNext = next.startsWith("/") && !next.startsWith("//") ? next : "/account";
      const { error: authError } = await supabase.auth.signInWithOAuth({
        provider: "google",
        options: { redirectTo: window.location.origin + "/auth/callback?next=" + encodeURIComponent(safeNext) },
      });
      if (authError) throw authError;
    } catch (e) {
      setError(e instanceof Error ? e.message : "Unable to start Google sign-in.");
      setLoading(false);
    }
  }

  return <main className="grid min-h-screen place-items-center bg-sand px-5 py-12 text-ink">
    <section className="w-full max-w-md rounded-[2rem] bg-white p-8 shadow-soft">
      <Link href="/" className="mb-8 flex items-center gap-2 text-xl font-bold"><span className="grid h-9 w-9 place-items-center rounded-xl bg-ink text-white"><Compass size={19}/></span> roamly<span className="-ml-2 text-coral">.</span></Link>
      <h1 className="text-3xl font-semibold tracking-tight">Your trips, together.</h1>
      <p className="mt-3 text-sm leading-6 text-ink/55">Sign in to prepare your household workspace and, once configured, sync plans across your devices.</p>
      {!configured ? <div className="mt-6 rounded-2xl bg-[#FFF3E8] p-4 text-sm leading-6 text-[#89532F]">Google sign-in is not active yet. The app needs a Supabase project URL and publishable anon key in the Vercel environment, plus Google OAuth configuration in Supabase. See <Link className="font-bold underline" href="https://github.com/mandolfi/Roamly/blob/feature/annual-planner-mvp/docs/SUPABASE_SETUP.md">the setup guide</Link>.</div> :
        <button onClick={signIn} disabled={loading} className="mt-7 flex w-full items-center justify-center gap-3 rounded-full bg-ink px-5 py-3.5 text-sm font-bold text-white disabled:opacity-60">{loading?<Loader2 className="animate-spin" size={17}/>:<span className="grid h-5 w-5 place-items-center rounded-full bg-white text-xs font-bold text-ink">G</span>} Continue with Google</button>}
      {error && <p role="alert" className="mt-4 text-sm text-red-600">{error}</p>}
      <Link href="/" className="mt-6 block text-center text-xs font-semibold text-ink/45">Back to Roamly</Link>
    </section>
  </main>;
}

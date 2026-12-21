"use client";
import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Loader2 } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { hasSupabaseEnv } from "@/lib/supabase/env";
import { safeNextPath } from "@/lib/security";
import { DestinationPhoto, inputCls, labelCls, useApp } from "@/components/app-shell";
import { IMAGES } from "@/lib/images";

export default function LoginPage() {
  const { t } = useApp();
  const router = useRouter();
  const [loading, setLoading] = useState("");
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const configured = hasSupabaseEnv();
  const nextPath = () => safeNextPath(new URLSearchParams(window.location.search).get("next"), "/account");

  async function google() {
    setLoading("google"); setError("");
    try {
      const supabase = createClient();
      const { error: authError } = await supabase.auth.signInWithOAuth({
        provider: "google",
        options: { redirectTo: window.location.origin + "/auth/callback?next=" + encodeURIComponent(nextPath()) },
      });
      if (authError) throw authError;
    } catch (e) { setError(e instanceof Error ? e.message : "Unable to start Google sign-in."); setLoading(""); }
  }
  async function emailAuth(mode: "in" | "up") {
    setLoading(mode); setError(""); setNotice("");
    try {
      const supabase = createClient();
      if (mode === "in") {
        const { error: authError } = await supabase.auth.signInWithPassword({ email, password });
        if (authError) throw authError;
        router.push(nextPath());
      } else {
        const { data, error: authError } = await supabase.auth.signUp({
          email, password,
          options: { emailRedirectTo: window.location.origin + "/auth/callback?next=" + encodeURIComponent(nextPath()) },
        });
        if (authError) throw authError;
        if (data.session) router.push(nextPath());
        else setNotice("Account created. Check your email to confirm, then sign in.");
      }
    } catch (e) { setError(e instanceof Error ? e.message : "Authentication failed."); }
    finally { setLoading(""); }
  }
  return (
    <div className="mx-auto max-w-5xl px-4 pb-20 pt-8 sm:px-6">
      <div className="grid overflow-hidden rounded-[2rem] bg-white shadow-soft lg:grid-cols-2">
        <div className="relative min-h-48 lg:min-h-full">
          <div aria-hidden className="absolute inset-0"><DestinationPhoto name="Vienna" src={IMAGES.vienna.src} alt={IMAGES.vienna.alt} className="h-full w-full" /></div>
          <div aria-hidden className="absolute inset-0 bg-gradient-to-t from-ink/70 via-transparent to-transparent" />
          <p className="absolute bottom-5 left-6 right-6 text-xl font-extrabold tracking-tight text-white drop-shadow">{t("tagline")}</p>
        </div>
        <div className="p-7 sm:p-10">
        <h1 className="text-3xl font-extrabold tracking-tight">{t("signIn")}</h1>
        <p className="mt-3 text-sm leading-6 text-ink/55">Google SSO or email/password. Your household data is isolated with row-level security; children never need their own accounts.</p>
        {!configured ? (
          <div className="mt-6 rounded-[1.4rem] bg-amber-50 p-5 text-sm leading-6 text-amber-900">
            {t("notConfigured")} Supabase + Google OAuth setup is documented in <code>docs/SETUP_CHECKLIST.md</code>. The planner works locally in the meantime.
            <Link href="/year" className="mt-3 block font-bold text-ocean">{t("heroCta")} →</Link>
          </div>
        ) : (
          <>
            <button onClick={google} disabled={!!loading} className="mt-7 flex min-h-12 w-full items-center justify-center gap-3 rounded-full bg-ink px-5 py-3.5 text-sm font-bold text-white shadow-sm transition hover:bg-ocean disabled:opacity-60">
              {loading === "google" ? <Loader2 className="animate-spin" size={17} /> : <span className="grid h-5 w-5 place-items-center rounded-full bg-white text-xs font-bold text-ink">G</span>}
              Continue with Google
            </button>
            <div className="my-6 flex items-center gap-3 text-xs font-bold text-ink/40"><span className="h-px flex-1 bg-ink/10" />OR<span className="h-px flex-1 bg-ink/10" /></div>
            <form className="space-y-3" onSubmit={(e) => { e.preventDefault(); emailAuth("in"); }}>
              <label className={labelCls}>Email<input type="email" required autoComplete="email" className={inputCls} value={email} onChange={(e) => setEmail(e.target.value)} /></label>
              <label className={labelCls}>Password<input type="password" required minLength={8} autoComplete="current-password" className={inputCls} value={password} onChange={(e) => setPassword(e.target.value)} /></label>
              <button disabled={!!loading} className="min-h-12 w-full rounded-full bg-coral px-5 py-3.5 text-sm font-bold text-white shadow-sm transition hover:brightness-105 disabled:opacity-60">
                {loading === "in" ? <Loader2 className="mx-auto animate-spin" size={17} /> : t("signIn")}
              </button>
              <button type="button" disabled={!!loading} onClick={() => emailAuth("up")} className="min-h-12 w-full rounded-full border border-ink/15 bg-white px-5 py-3 text-sm font-bold transition hover:border-ocean/40 hover:text-ocean disabled:opacity-60">
                Create account
              </button>
            </form>
          </>
        )}
        {notice && <p className="mt-4 rounded-xl bg-emerald-50 px-4 py-3 text-sm text-emerald-800">{notice}</p>}
        {error && <p role="alert" className="mt-4 rounded-2xl bg-red-50 px-4 py-3 text-sm text-red-700">{error}</p>}
        </div>
      </div>
    </div>
  );
}

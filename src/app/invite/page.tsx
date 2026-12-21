"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Loader2 } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { hasSupabaseEnv } from "@/lib/supabase/env";
import { Card, useApp } from "@/components/app-shell";

/** Invite token lives only in the URL fragment, then sessionStorage.
 * It is never put in a query string or a login `next` parameter. */
export default function InvitePage() {
  const { t } = useApp();
  const router = useRouter();
  const [token, setToken] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  useEffect(() => {
    const fromHash = new URLSearchParams(window.location.hash.slice(1)).get("token") ?? "";
    if (fromHash) {
      sessionStorage.setItem("roamly-invite-token", fromHash);
      window.history.replaceState(null, "", "/invite");
      setToken(fromHash);
    } else {
      setToken(sessionStorage.getItem("roamly-invite-token") ?? "");
    }
  }, []);
  async function accept() {
    setBusy(true); setError("");
    try {
      if (!hasSupabaseEnv()) throw new Error("Supabase is not configured yet.");
      const supabase = createClient();
      const { data: { user }, error: userError } = await supabase.auth.getUser();
      if (userError) throw userError;
      if (!user) { router.push("/login?next=" + encodeURIComponent("/invite")); return; }
      const { error: acceptError } = await supabase.rpc("accept_household_invitation", { invitation_token: token });
      if (acceptError) throw acceptError;
      sessionStorage.removeItem("roamly-invite-token");
      router.push("/account?joined=1");
    } catch (e) { setError(e instanceof Error ? e.message : "Unable to accept invitation."); }
    finally { setBusy(false); }
  }
  return (
    <div className="mx-auto max-w-md px-4 pb-20 pt-12">
      <Card className="!p-8">
        <h1 className="text-3xl font-extrabold tracking-tight">Join your household.</h1>
        <p className="mt-3 text-sm leading-6 text-ink/55">
          {token ? "Invitation ready to accept." : "Invitation link is missing its token."} Sign in with the email address the invitation was sent to.
        </p>
        <button disabled={!token || busy || !hasSupabaseEnv()} onClick={accept}
          className="mt-7 flex w-full items-center justify-center gap-2 rounded-full bg-ink px-5 py-3.5 text-sm font-bold text-white disabled:opacity-40">
          {busy ? <Loader2 size={16} className="animate-spin" /> : "Accept invitation"}
        </button>
        {error && <p role="alert" className="mt-4 rounded-xl bg-red-50 px-4 py-3 text-sm text-red-700">{error}</p>}
        {!hasSupabaseEnv() && <p className="mt-4 text-xs text-ink/45">{t("notConfigured")}</p>}
        <Link href="/login" className="mt-6 block text-center text-xs font-semibold text-ocean">{t("signIn")}</Link>
      </Card>
    </div>
  );
}

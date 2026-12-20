"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Compass, Loader2 } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { hasSupabaseEnv } from "@/lib/supabase/env";

export default function InvitePage() {
  const router = useRouter();
  const [token,setToken] = useState("");
  const [busy,setBusy] = useState(false);
  const [message,setMessage] = useState("Checking invitation…");
  const [error,setError] = useState("");
  useEffect(()=>{const value=new URLSearchParams(window.location.hash.slice(1)).get("token")??"";setToken(value);setMessage(value?"Invitation ready to accept.":"Invitation link is missing its token.");},[]);
  async function accept() {
    setBusy(true);setError("");
    try {
      if(!hasSupabaseEnv()) throw new Error("Supabase is not configured yet.");
      const supabase=createClient();
      const {data:{user},error:userError}=await supabase.auth.getUser();
      if(userError) throw userError;
      if(!user){router.push("/login?next="+encodeURIComponent("/invite#token="+token));return;}
      const {error:acceptError}=await supabase.rpc("accept_household_invitation",{invitation_token:token});
      if(acceptError) throw acceptError;
      router.push("/account?joined=1");
    } catch(e) {setError(e instanceof Error?e.message:"Unable to accept invitation.");}
    finally {setBusy(false);}
  }
  return <main className="grid min-h-screen place-items-center bg-sand p-6 text-ink"><section className="w-full max-w-md rounded-[2rem] bg-white p-8 shadow-soft">
    <Link href="/" className="flex items-center gap-2 text-xl font-bold"><span className="grid h-9 w-9 place-items-center rounded-xl bg-ink text-white"><Compass size={19}/></span> roamly<span className="-ml-2 text-coral">.</span></Link>
    <h1 className="mt-8 text-3xl font-semibold">Join your household.</h1><p className="mt-3 text-sm leading-6 text-ink/55">{message} Sign in with the email address to which the invitation was sent.</p>
    <button disabled={!token||busy||!hasSupabaseEnv()} onClick={accept} className="mt-7 flex w-full items-center justify-center gap-2 rounded-full bg-ink px-5 py-3.5 text-sm font-bold text-white disabled:opacity-40">{busy?<Loader2 size={16} className="animate-spin"/>:"Accept invitation"}</button>
    {error&&<p role="alert" className="mt-4 text-sm text-red-600">{error}</p>}
    {!hasSupabaseEnv()&&<p className="mt-4 text-xs text-ink/45">Supabase configuration is required before invitations can be accepted.</p>}
    <Link href="/login" className="mt-6 block text-center text-xs font-semibold text-ocean">Sign in</Link>
  </section></main>;
}

import Link from "next/link";
import { Compass, LogOut, Users } from "lucide-react";
import { createClient } from "@/lib/supabase/server";
import { hasSupabaseEnv } from "@/lib/supabase/env";
import { signOut } from "./actions";

export default async function AccountPage() {
  if (!hasSupabaseEnv()) return <main className="min-h-screen bg-sand p-8 text-ink"><div className="mx-auto max-w-xl rounded-3xl bg-white p-8"><h1 className="text-2xl font-semibold">Account setup pending</h1><p className="mt-3 text-sm text-ink/60">Configure Supabase environment variables and Google OAuth before using accounts.</p><Link className="mt-5 inline-block font-semibold text-ocean" href="/login">Back to sign in</Link></div></main>;
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return <main className="grid min-h-screen place-items-center bg-sand p-6 text-ink"><div className="rounded-3xl bg-white p-8 text-center"><h1 className="text-2xl font-semibold">Sign in first</h1><Link className="mt-4 inline-block rounded-full bg-ink px-5 py-3 text-sm font-bold text-white" href="/login">Continue with Google</Link></div></main>;
  const { data: memberships } = await supabase.from("household_members").select("household_id, role, display_name, households(name)").eq("user_id", user.id);
  return <main className="min-h-screen bg-sand p-6 text-ink"><div className="mx-auto max-w-3xl">
    <header className="flex items-center justify-between py-4"><Link href="/" className="flex items-center gap-2 text-lg font-bold"><Compass/> roamly<span className="-ml-2 text-coral">.</span></Link><form action={signOut}><button className="flex items-center gap-2 rounded-full border border-ink/10 bg-white px-4 py-2 text-xs font-semibold"><LogOut size={14}/> Sign out</button></form></header>
    <section className="mt-8 rounded-[2rem] bg-white p-7 shadow-soft"><div className="text-xs font-bold tracking-[.16em] text-ocean">YOUR ACCOUNT</div><h1 className="mt-2 text-3xl font-semibold">Welcome to Roamly.</h1><p className="mt-2 text-sm text-ink/55">{user.email}</p>
      <div className="mt-7 border-t border-ink/5 pt-6"><h2 className="flex items-center gap-2 font-semibold"><Users size={17}/> Your households</h2>{memberships?.length ? <ul className="mt-4 space-y-2">{memberships.map((m)=>{const h=m.households as unknown as {name:string}|null;return <li key={m.household_id} className="rounded-xl bg-sand p-4 text-sm"><strong>{h?.name ?? "Household"}</strong><span className="ml-2 text-xs text-ink/45">{m.role} · {m.display_name}</span></li>})}</ul> : <p className="mt-3 text-sm text-ink/50">You are signed in. Household creation and adult invitations are the next account workflow to connect.</p>}</div>
    </section>
  </div></main>;
}

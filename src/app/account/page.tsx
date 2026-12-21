import Link from "next/link";
import { Compass, LogOut, Users } from "lucide-react";
import InviteLinkNotice from "./invite-link-notice";
import GdprActions from "./gdpr-actions";
import { createClient } from "@/lib/supabase/server";
import { hasSupabaseEnv } from "@/lib/supabase/env";
import { createHousehold, createInvitation, signOut } from "./actions";

export default async function AccountPage() {
  if (!hasSupabaseEnv()) return <main className="min-h-screen bg-sand p-8 text-ink"><div className="mx-auto max-w-xl rounded-3xl bg-white p-8"><h1 className="text-2xl font-semibold">Account setup pending</h1><p className="mt-3 text-sm text-ink/60">Configure Supabase environment variables and Google OAuth before using accounts.</p><Link className="mt-5 inline-block font-semibold text-ocean" href="/login">Back to sign in</Link></div><div className="mx-auto max-w-xl"><GdprActions cloudConfigured={false} /></div></main>;
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return <main className="grid min-h-screen place-items-center bg-sand p-6 text-ink"><div className="rounded-3xl bg-white p-8 text-center"><h1 className="text-2xl font-semibold">Sign in first</h1><Link className="mt-4 inline-block rounded-full bg-ink px-5 py-3 text-sm font-bold text-white" href="/login">Continue with Google</Link></div></main>;
  const { data: memberships } = await supabase.from("household_members").select("household_id, role, display_name, households(name)").eq("user_id", user.id);
  return <main className="min-h-screen bg-sand p-6 text-ink"><div className="mx-auto max-w-3xl">
    <header className="flex items-center justify-between py-4"><Link href="/" className="flex items-center gap-2 text-lg font-bold"><Compass/> roamly<span className="-ml-2 text-coral">.</span></Link><form action={signOut}><button className="flex items-center gap-2 rounded-full border border-ink/10 bg-white px-4 py-2 text-xs font-semibold"><LogOut size={14}/> Sign out</button></form></header>
    <section className="mt-8 rounded-[2rem] bg-white p-7 shadow-soft"><div className="text-xs font-bold tracking-[.16em] text-ocean">YOUR ACCOUNT</div><h1 className="mt-2 text-3xl font-semibold">Welcome to Roamly.</h1><p className="mt-2 text-sm text-ink/55">{user.email}</p>
      <div className="mt-7 flex flex-wrap items-center justify-between gap-3 border-t border-ink/5 pt-6"><h2 className="flex items-center gap-2 font-semibold"><Users size={17}/> Your households</h2><div className="flex flex-wrap gap-2"><Link href="/profile" className="rounded-full bg-ocean px-4 py-2 text-xs font-bold text-white">Family profile &amp; leave</Link><Link href="/travel-profile" className="rounded-full bg-coral px-4 py-2 text-xs font-bold text-white">Travel preferences</Link></div></div><div>
      {memberships?.length ? <ul className="mt-4 space-y-2">{memberships.map((m)=>{const h=m.households as unknown as {name:string}|null;return <li key={m.household_id} className="rounded-xl bg-sand p-4 text-sm"><strong>{h?.name ?? "Household"}</strong><span className="ml-2 text-xs text-ink/45">{m.role} · {m.display_name}</span></li>})}</ul> : <p className="mt-3 text-sm text-ink/50">Create the shared space for your family. Your household data is protected by database access policies.</p>}
      {!memberships?.length ? <form action={createHousehold} className="mt-4 grid gap-3 rounded-2xl bg-sand p-4 sm:grid-cols-2">
        <label className="text-xs font-semibold text-ink/55 sm:col-span-2">Household name<input name="name" required minLength={2} maxLength={80} placeholder="The Smith family" className="mt-1 w-full rounded-xl bg-white px-3 py-3 text-sm text-ink outline-none"/></label>
        <label className="text-xs font-semibold text-ink/55">Your name<input name="displayName" placeholder="Your name" className="mt-1 w-full rounded-xl bg-white px-3 py-3 text-sm text-ink outline-none"/></label>
        <label className="text-xs font-semibold text-ink/55">Home city<input name="city" placeholder="Munich" className="mt-1 w-full rounded-xl bg-white px-3 py-3 text-sm text-ink outline-none"/></label>
        <label className="text-xs font-semibold text-ink/55">Country code<input name="country" maxLength={2} placeholder="DE" className="mt-1 w-full rounded-xl bg-white px-3 py-3 text-sm uppercase text-ink outline-none"/></label>
        <div className="flex items-end"><button className="w-full rounded-full bg-coral px-4 py-3 text-sm font-bold text-white">Create household</button></div>
      </form> : null}
      <p className="mt-3 text-[11px] leading-5 text-ink/45">Apply all migrations in supabase/migrations (see docs/SETUP_CHECKLIST.md) before using household features. Invitation links expire after seven days and can be accepted only by the invited email address. Roamly does not send invitation emails yet; copy the generated link and share it yourself.</p>
      {memberships?.filter(m=>m.role==="owner").map((m)=> <form key={m.household_id} action={createInvitation} className="mt-4 grid gap-2 rounded-2xl bg-sand p-4 sm:grid-cols-[1fr_1fr_auto]">
        <input type="hidden" name="householdId" value={m.household_id}/>
        <label className="text-[10px] font-semibold text-ink/50">Adult email<input required type="email" name="email" placeholder="partner@example.com" className="mt-1 w-full rounded-lg bg-white px-3 py-2.5 text-sm text-ink"/></label>
        <label className="text-[10px] font-semibold text-ink/50">Display name<input name="displayName" placeholder="Partner" className="mt-1 w-full rounded-lg bg-white px-3 py-2.5 text-sm text-ink"/></label>
        <button className="self-end rounded-full bg-ocean px-4 py-2.5 text-xs font-bold text-white">Create invite</button>
      </form>)}
      <InviteLinkNotice /></div>
    </section><GdprActions cloudConfigured={true} />
  </div></main>;
}

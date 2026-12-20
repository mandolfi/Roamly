import Link from "next/link";
import { redirect } from "next/navigation";
import { ArrowLeft, Compass } from "lucide-react";
import { createClient } from "@/lib/supabase/server";
import { hasSupabaseEnv } from "@/lib/supabase/env";
import TravelProfileForm from "./travel-profile-form";

export default async function TravelProfilePage({searchParams}:{searchParams:Promise<{saved?:string;error?:string}>}){
  const params=await searchParams;
  if(!hasSupabaseEnv())return <main className="min-h-screen bg-sand p-8 text-ink"><h1 className="text-2xl font-semibold">Supabase setup required</h1><p className="mt-2 text-sm">Configure authentication and database before editing the travel profile.</p></main>;
  const supabase=await createClient();
  const {data:{user}}=await supabase.auth.getUser();
  if(!user)redirect("/login");
  const {data:membership}=await supabase.from("household_members").select("household_id,role").eq("user_id",user.id).order("created_at").limit(1).maybeSingle();
  if(!membership)redirect("/account");
  if(membership.role!=="owner")return <main className="min-h-screen bg-sand p-8 text-ink"><p>Ask your household owner to update the shared travel profile.</p></main>;
  const {data:profile}=await supabase.from("household_travel_profiles").select("*").eq("household_id",membership.household_id).maybeSingle();
  return <main className="min-h-screen bg-sand p-5 text-ink"><div className="mx-auto max-w-3xl">
    <header className="flex items-center justify-between py-4"><Link href="/account" className="flex items-center gap-2 text-sm font-semibold text-ink/55"><ArrowLeft size={16}/> Account</Link><Link href="/" className="flex items-center gap-2 text-lg font-bold"><Compass/> roamly<span className="-ml-2 text-coral">.</span></Link></header>
    <div className="mb-6 mt-7"><p className="text-xs font-bold tracking-[.18em] text-ocean">TRAVEL PROFILE</p><h1 className="mt-2 text-3xl font-semibold">The trips you love.</h1><p className="mt-2 text-sm text-ink/55">Tell Roamly where you have been, what you enjoy and what you hope to do next. This profile is shared by your household.</p></div>
    {params.saved?<p className="mb-4 rounded-xl bg-[#EAF2ED] p-3 text-sm text-leaf">Travel profile saved.</p>:null}
    {params.error?<p className="mb-4 rounded-xl bg-red-50 p-3 text-sm text-red-700">Could not save the travel profile ({params.error}). Check that migration 0006 is applied.</p>:null}
    <TravelProfileForm householdId={membership.household_id} profile={profile}/>
  </div></main>;
}

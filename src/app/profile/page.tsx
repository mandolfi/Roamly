import Link from "next/link";
import { redirect } from "next/navigation";
import { ArrowLeft, Compass } from "lucide-react";
import { createClient } from "@/lib/supabase/server";
import { hasSupabaseEnv } from "@/lib/supabase/env";
import ProfileForm from "./profile-form";

export default async function FamilyProfilePage({searchParams}:{searchParams:Promise<{year?:string;saved?:string;error?:string}>}) {
  const params=await searchParams;
  if(!hasSupabaseEnv())return <main className="min-h-screen bg-sand p-8 text-ink"><h1 className="text-2xl font-semibold">Supabase setup required</h1><p className="mt-2 text-sm">Configure authentication and database before editing the family profile.</p></main>;
  const supabase=await createClient();
  const {data:{user}}=await supabase.auth.getUser();
  if(!user)redirect("/login");
  const {data:membership}=await supabase.from("household_members").select("household_id,role").eq("user_id",user.id).order("created_at").limit(1).maybeSingle();
  if(!membership)redirect("/account");
  if(membership.role!=="owner")return <main className="min-h-screen bg-sand p-8 text-ink"><p>Ask your household owner to update the family profile.</p></main>;
  const householdId=membership.household_id;
  const [{data:household},{data:members},{data:children},{data:leaveSettings}]=await Promise.all([
    supabase.from("households").select("*").eq("id",householdId).single(),
    supabase.from("household_members").select("id,display_name,annual_leave_allowance,working_weekdays").eq("household_id",householdId).order("created_at"),
    supabase.from("children").select("*").eq("household_id",householdId).order("created_at"),
    supabase.from("adult_leave_settings").select("*").eq("household_id",householdId).eq("calendar_year",Number(params.year)||2027),
  ]);
  const year=Number(params.year)||2027;
  const adults=(members??[]).map(m=>{const leave=(leaveSettings??[]).find(x=>x.household_member_id===m.id);return {memberId:m.id,displayName:m.display_name,annualLeaveAllowance:leave?.annual_leave_allowance??m.annual_leave_allowance??30,workingWeekdays:leave?.working_weekdays??m.working_weekdays??[1,2,3,4,5]};});
  const childData=(children??[]).map(c=>({id:c.id,firstName:c.first_name,dateOfBirth:c.date_of_birth??"",schoolSystem:c.school_system??"other",schoolCountry:c.school_country??"DE",schoolRegionCode:c.school_region_code??"",schoolRegionName:c.school_region_name??"",schoolName:c.school_name??""}));
  return <main className="min-h-screen bg-sand p-5 text-ink"><div className="mx-auto max-w-3xl">
    <header className="flex items-center justify-between py-4"><Link href="/account" className="flex items-center gap-2 text-sm font-semibold text-ink/55"><ArrowLeft size={16}/> Account</Link><Link href="/" className="flex items-center gap-2 text-lg font-bold"><Compass/> roamly<span className="-ml-2 text-coral">.</span></Link></header>
    <div className="mb-6 mt-7"><p className="text-xs font-bold tracking-[.18em] text-ocean">HOUSEHOLD SETTINGS</p><h1 className="mt-2 text-3xl font-semibold">Your family profile</h1><p className="mt-2 text-sm text-ink/55">Set up the details Roamly needs to calculate school closures and leave usage.</p></div>
    {params.saved?<p className="mb-4 rounded-xl bg-[#EAF2ED] p-3 text-sm text-leaf">Family profile saved for {year}.</p>:null}
    {params.error?<p className="mb-4 rounded-xl bg-red-50 p-3 text-sm text-red-700">Could not save the profile ({params.error}). Check the fields and database migrations.</p>:null}
    <ProfileForm householdId={householdId} homeCity={household?.home_city??""} homeCountry={household?.home_country??"DE"} homeRegionCode={household?.home_region_code??""} annualBudget={Number(household?.annual_budget_eur??0)} adults={adults} children={childData} year={year}/>
  </div></main>;
}

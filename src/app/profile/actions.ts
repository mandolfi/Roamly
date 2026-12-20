"use server";

import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";

type AdultInput={memberId:string;displayName:string;annualLeaveAllowance:number;workingWeekdays:number[]};
type ChildInput={id?:string;firstName:string;dateOfBirth:string;schoolSystem:string;schoolCountry:string;schoolRegionCode:string;schoolRegionName:string;schoolName:string};

export async function saveFamilyProfile(formData:FormData) {
  const householdId=String(formData.get("householdId")??"");
  const calendarYear=Number(formData.get("calendarYear")??new Date().getFullYear());
  const homeCity=String(formData.get("homeCity")??"").trim();
  const homeCountry=String(formData.get("homeCountry")??"DE").toUpperCase();
  const homeRegionCode=String(formData.get("homeRegionCode")??"").trim();
  const annualBudget=Math.max(0,Number(formData.get("annualBudget")??0));
  let adults:AdultInput[]=[],children:ChildInput[]=[];
  try{adults=JSON.parse(String(formData.get("adults")??"[]"));children=JSON.parse(String(formData.get("children")??"[]"));}catch{redirect("/profile?error=invalid");}
  if(!householdId||!Number.isInteger(calendarYear)||calendarYear<2025||calendarYear>2100||!Number.isFinite(annualBudget))redirect("/profile?error=invalid");
  if(adults.length>10||children.length>20)redirect("/profile?error=limit");
  if(children.some(c=>!c.firstName.trim()||!/^\d{4}-\d{2}-\d{2}$/.test(c.dateOfBirth)||!c.schoolCountry||!c.schoolRegionCode))redirect("/profile?error=child");

  const supabase=await createClient();
  const {data:{user}}=await supabase.auth.getUser();
  if(!user)redirect("/login");
  const {data:membership}=await supabase.from("household_members").select("id,role")
    .eq("household_id",householdId).eq("user_id",user.id).maybeSingle();
  if(!membership)redirect("/profile?error=access");
  if(membership.role!=="owner")redirect("/profile?error=owner");

  const {error:houseError}=await supabase.from("households").update({
    home_city:homeCity||null,home_country:homeCountry,home_region_code:homeRegionCode||null,annual_budget_eur:annualBudget
  }).eq("id",householdId);
  if(houseError)redirect("/profile?error=save");

  for(const adult of adults){
    const {data:member}=await supabase.from("household_members").select("id")
      .eq("id",adult.memberId).eq("household_id",householdId).maybeSingle();
    if(!member)continue;
    const weekdays=[...new Set(adult.workingWeekdays)].filter(d=>Number.isInteger(d)&&d>=0&&d<=6).sort();
    const allowance=Math.max(0,Math.min(60,Math.round(Number(adult.annualLeaveAllowance)||0)));
    const {error}=await supabase.from("adult_leave_settings").upsert({
      household_id:householdId,household_member_id:adult.memberId,calendar_year:calendarYear,
      annual_leave_allowance:allowance,working_weekdays:weekdays,updated_at:new Date().toISOString()
    },{onConflict:"household_member_id,calendar_year"});
    if(error)redirect("/profile?error=leave");
    await supabase.from("household_members").update({display_name:adult.displayName.trim()||"Adult"}).eq("id",adult.memberId);
  }

  const {data:existing}=await supabase.from("children").select("id").eq("household_id",householdId);
  const incomingIds=children.map(c=>c.id).filter(Boolean) as string[];
  const toDelete=(existing??[]).filter(c=>!incomingIds.includes(c.id)).map(c=>c.id);
  if(toDelete.length){const {error}=await supabase.from("children").delete().eq("household_id",householdId).in("id",toDelete);if(error)redirect("/profile?error=children");}
  for(const child of children){
    const record={household_id:householdId,first_name:child.firstName.trim(),date_of_birth:child.dateOfBirth,
      school_system:child.schoolSystem,school_country:child.schoolCountry,school_region_code:child.schoolRegionCode,
      school_region_name:child.schoolRegionName||null,school_name:child.schoolName||null};
    const query=child.id
      ? supabase.from("children").update(record).eq("id",child.id).eq("household_id",householdId)
      : supabase.from("children").insert(record);
    const {error}=await query;
    if(error)redirect("/profile?error=children");
  }
  redirect("/profile?saved=1&year="+calendarYear);
}

import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { hasSupabaseEnv } from "@/lib/supabase/env";
import { datesInSchoolEvents } from "@/domain/planner/calendars/bavaria-school-2027";
import { germanSchoolEventsForRegion2027 } from "@/domain/planner/calendars/germany-school-2027";

export async function GET(request:Request) {
  if(!hasSupabaseEnv())return NextResponse.json({error:"Supabase is not configured."},{status:503});
  const year=Number(new URL(request.url).searchParams.get("year")??2027);
  if(!Number.isInteger(year)||year<2025||year>2100)return NextResponse.json({error:"Invalid calendar year."},{status:400});
  const supabase=await createClient();
  const {data:{user}}=await supabase.auth.getUser();
  if(!user)return NextResponse.json({error:"Sign in required."},{status:401});
  const {data:membership,error:memberError}=await supabase.from("household_members").select("household_id")
    .eq("user_id",user.id).order("created_at").limit(1).maybeSingle();
  if(memberError||!membership)return NextResponse.json({error:memberError?.message??"No household found."},{status:404});
  const householdId=membership.household_id;
  const [{data:household},{data:members},{data:leave},{data:children},{data:travelProfile}] = await Promise.all([
    supabase.from("households").select("home_city,home_country,home_region_code,annual_budget_eur").eq("id",householdId).single(),
    supabase.from("household_members").select("id,display_name,annual_leave_allowance,working_weekdays").eq("household_id",householdId).order("created_at"),
    supabase.from("adult_leave_settings").select("household_member_id,annual_leave_allowance,working_weekdays").eq("household_id",householdId).eq("calendar_year",year),
    supabase.from("children").select("id,first_name,date_of_birth,school_system,school_country,school_region_code,school_region_name").eq("household_id",householdId),
    supabase.from("household_travel_profiles").select("*").eq("household_id",householdId).maybeSingle(),
  ]);
  const adults=(members??[]).map(m=>{const setting=(leave??[]).find(x=>x.household_member_id===m.id);return {
    id:m.id,name:m.display_name,annualLeaveDays:setting?.annual_leave_allowance??m.annual_leave_allowance??30,
    workingWeekdays:setting?.working_weekdays??m.working_weekdays??[1,2,3,4,5]
  };});
  const childRows=children??[];
  const schoolCalendars=childRows.map(child=>{
    const region=child.school_region_code??"";
    const events=year===2027?germanSchoolEventsForRegion2027(region):[];
    const supported=events.length>0;
    return {childId:child.id,childName:child.first_name,closedDates:datesInSchoolEvents(events,year),sourceName:supported?"Kultusministerkonferenz (KMK)":"Not available",sourceUrl:supported?"https://www.kmk.org/fileadmin/Dateien/bilder/KMK/KMK_Kalender2027_WEB.pdf":undefined,verifiedAt:supported?"2026-12-20":undefined};
  });
  const schoolRegions=[...new Set(childRows.map(c=>c.school_region_code).filter((region):region is string=>Boolean(region)))];
  const schoolEvents=year===2027?schoolRegions.flatMap(region=>germanSchoolEventsForRegion2027(region)):[];
  return NextResponse.json({householdId,household,adults,children:childRows,schoolCalendars,schoolEvents,travelProfile});
}

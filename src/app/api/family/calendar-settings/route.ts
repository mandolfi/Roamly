import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { hasSupabaseEnv } from "@/lib/supabase/env";
import { getPublicHolidays, getSchoolHolidays } from "@/domain/planner/calendars";
import { eachDate } from "@/domain/planner/dates";
import { checkRateLimit, isUuid, rateLimitedResponse } from "@/lib/security";

/** Household calendar settings for the signed-in user.
 * School/public holiday data comes from the verified calendar module;
 * unsupported region/year combinations are reported explicitly. */
export async function GET(request: Request) {
  if (!hasSupabaseEnv()) return NextResponse.json({ error: "Supabase is not configured.", code: "supabase_not_configured" }, { status: 503 });
  const params = new URL(request.url).searchParams;
  const year = Number(params.get("year") ?? 2027);
  if (!Number.isInteger(year) || year < 2026 || year > 2028) {
    return NextResponse.json({ error: "Calendar year must be 2026-2028.", code: "invalid_year" }, { status: 400 });
  }
  const requestedHousehold = params.get("householdId");
  if (requestedHousehold && !isUuid(requestedHousehold)) {
    return NextResponse.json({ error: "Invalid householdId.", code: "invalid_household" }, { status: 400 });
  }
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: "Sign in required.", code: "auth_required" }, { status: 401 });
  const limit = checkRateLimit(`calendar-settings:${user.id}`, { limit: 60, windowMs: 60_000 });
  if (!limit.allowed) return rateLimitedResponse(limit);

  let membershipQuery = supabase.from("household_members").select("household_id, role").eq("user_id", user.id);
  if (requestedHousehold) membershipQuery = membershipQuery.eq("household_id", requestedHousehold);
  const { data: membership, error: memberError } = await membershipQuery.order("created_at").limit(1).maybeSingle();
  if (memberError) return NextResponse.json({ error: memberError.message }, { status: 500 });
  if (!membership) return NextResponse.json({ error: "No household found for this user.", code: "no_household" }, { status: 404 });
  const householdId = membership.household_id;

  const [householdQ, membersQ, leaveQ, childrenQ, travelProfileQ] = await Promise.all([
    supabase.from("households").select("name, home_city, home_country, home_region_code, annual_budget_eur").eq("id", householdId).single(),
    supabase.from("household_members").select("id, user_id, display_name, role").eq("household_id", householdId).order("created_at"),
    supabase.from("adult_leave_settings").select("household_member_id, annual_leave_allowance, working_weekdays").eq("household_id", householdId).eq("calendar_year", year),
    supabase.from("children").select("id, first_name, date_of_birth, school_system, school_country, school_region_code, school_region_name").eq("household_id", householdId),
    supabase.from("household_travel_profiles").select("*").eq("household_id", householdId).maybeSingle(),
  ]);
  const failure = [householdQ, membersQ, leaveQ, childrenQ].find((q) => q.error);
  if (failure?.error) return NextResponse.json({ error: failure.error.message }, { status: 500 });

  const household = householdQ.data;
  const adults = (membersQ.data ?? []).map((m) => {
    const setting = (leaveQ.data ?? []).find((x) => x.household_member_id === m.id);
    return {
      id: m.id, name: m.display_name, role: m.role,
      annualLeaveDays: setting?.annual_leave_allowance ?? 30,
      workingWeekdays: setting?.working_weekdays ?? [1, 2, 3, 4, 5],
    };
  });
  const childRows = childrenQ.data ?? [];
  const publicHolidays = getPublicHolidays(household?.home_country ?? "DE", household?.home_region_code, year);
  const schoolByChild = childRows.map((child) => {
    const result = getSchoolHolidays(child.school_country ?? household?.home_country ?? "DE", child.school_region_code, year);
    const closedDates = result.supported
      ? [...new Set(result.events.flatMap((e) => eachDate(e.startDate, e.endDate).filter((d) => d.startsWith(`${year}-`))))].sort()
      : [];
    return {
      childId: child.id, childName: child.first_name, closedDates,
      supported: result.supported, sourceName: result.sourceName, sourceUrl: result.sourceUrl,
      verifiedAt: result.verifiedAt, confidence: result.confidence, note: result.note, events: result.events,
    };
  });
  return NextResponse.json({
    householdId, household, adults, children: childRows,
    publicHolidays, schoolCalendars: schoolByChild,
    schoolEvents: schoolByChild.flatMap((c) => c.events),
    travelProfile: travelProfileQ.data ?? null,
    travelProfileError: travelProfileQ.error?.message ?? null,
  }, { headers: { "Cache-Control": "private, no-store" } });
}

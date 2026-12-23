import { NextResponse, type NextRequest } from "next/server";
import { appointment } from "@/domain/trips/appointment";
import { ics } from "@/domain/trips/calendar-file";
import { getT } from "@/i18n";
import { requireHousehold } from "@/server/session";

/** One appointment as an .ics file. Roamly never touches the calendar: the family saves it. */
export async function GET(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const { household, store } = await requireHousehold(`/trips/${id}`);
  const trip = await store.getTrip(household.id, id);
  const booking = trip?.bookings.find((b) => b.id === req.nextUrl.searchParams.get("booking"));
  const what = req.nextUrl.searchParams.get("what") === "cancel" ? "cancel" : "event";
  const { t } = await getT();
  const a = trip && booking ? appointment(booking, trip, what, t) : null;
  if (!a) return new NextResponse("Not found", { status: 404 });
  return new NextResponse(ics(a), {
    headers: { "content-type": "text/calendar; charset=utf-8", "content-disposition": `attachment; filename="roamly-${what}.ics"`, "cache-control": "no-store" },
  });
}

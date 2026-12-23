"use client";
import { appointment, type What } from "@/domain/trips/appointment";
import { googleCalendarUrl } from "@/domain/trips/calendar-file";
import type { Booking, Trip } from "@/domain/trips/types";
import { useT } from "@/i18n/client";

/** After booking: save the event, and the last day to cancel for free. */
export function CalendarButtons({ trip, booking }: { trip: Trip; booking: Booking }) {
  const { t, f } = useT();
  const rows = (["event", "cancel"] as What[]).map((what) => ({ what, a: appointment(booking, trip, what, t) })).filter((r) => r.a);
  if (!rows.length) return null;
  const link = "rounded-sm border border-line bg-white px-2 py-0.5 font-semibold text-blue2 hover:border-blue2";
  return (
    <div className="space-y-1 text-xs">
      {rows.map(({ what, a }) => (
        <p key={what} className="flex flex-wrap items-center gap-1.5">
          <span>{what === "event" ? t("Save the event") : t("Save the cancellation deadline")} ({f.date(a!.from)})</span>
          <a className={link} href={`/trips/${trip.id}/calendar?booking=${encodeURIComponent(booking.id)}&what=${what}`}>{t("Calendar file")}</a>
          <a className={link} href={googleCalendarUrl(a!)} target="_blank" rel="noreferrer">Google</a>
        </p>
      ))}
    </div>
  );
}

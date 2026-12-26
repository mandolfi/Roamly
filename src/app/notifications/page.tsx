import Link from "next/link";
import { Shell } from "@/components/shell";
import { Button, Card } from "@/components/ui";
import { getT } from "@/i18n";
import { pendingNotices } from "@/server/notifications";
import { loadTrips, requireHousehold } from "@/server/session";
import { dismissAction } from "./actions";

export default async function NotificationsPage() {
  const { household } = await requireHousehold("/notifications");
  const notices = pendingNotices(household, await loadTrips(household.id));
  const { t, f } = await getT();
  return (
    <Shell>
      <div className="mx-auto max-w-3xl space-y-3 px-4 py-6">
        <h1 className="text-2xl font-extrabold">{t("Notifications")}</h1>
        {!notices.length && <Card className="p-4 text-[13px] text-muted">{t("Nothing to do right now.")}</Card>}
        {notices.map((n) => (
          <Card key={n.id} className="flex flex-wrap items-center gap-3 p-4 text-[13px]">
            <div className="min-w-0 flex-1">
              <p className="font-bold">
                {n.kind === "sale" ? t("Tickets are on sale: {title}", { title: n.title ?? "" })
                  : n.kind === "cancel" ? t("Free cancellation of {title} ends on {date}", { title: n.title ?? "", date: f.date(n.date) })
                  : t("Trip starts on {date}: {n} still to book", { date: f.date(n.date), n: n.open ?? 0 })}
              </p>
              <Link className="text-blue2 underline" href={`/trips/${n.tripId}?tab=bookings`}>{n.tripTitle}</Link>
            </div>
            <form action={dismissAction.bind(null, n.id)}><Button>{t("Dismiss")}</Button></form>
          </Card>
        ))}
      </div>
    </Shell>
  );
}
